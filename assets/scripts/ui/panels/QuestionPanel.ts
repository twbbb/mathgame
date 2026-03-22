/**
 * QuestionPanel - 答题弹窗
 * 🌈 暖色彩虹风格
 * 所有答题统一使用：计时条 + 进度圆点 + 高亮反馈 + 结算面板
 */

import { Node, Label, Color, UITransform, Sprite, UIOpacity, Component, tween, Tween, Vec3 } from 'cc';
import { UIFactory } from '../UIFactory';
import { COLORS } from '../Colors';
import { MathQuestion } from '../../data/MathEngine';
import { SoundManager } from '../../systems/SoundManager';

/** 答题选项暖色彩虹按钮颜色 */
const OPT_COLORS = [
    new Color(255, 130, 110),   // 珊瑚红
    new Color(255, 170, 60),    // 暖橙
    new Color(120, 200, 130),   // 暖绿
    new Color(100, 170, 255),   // 天蓝
];

/** 答题选项正确/错误高亮色 */
const OPT_CORRECT_COLOR = new Color(80, 200, 80);    // 亮绿
const OPT_WRONG_COLOR = new Color(220, 60, 50);      // 亮红
const OPT_DISABLED_COLOR = new Color(160, 150, 140);  // 灰色

/** 每题默认限时（秒） */
const DEFAULT_TIME_LIMIT = 15;
/** 最大支持的进度圆点数量 */
const MAX_DOTS = 10;

/**
 * 答题配置
 */
export interface QuizConfig {
    /** 标题文字（状态栏左侧显示） */
    title: string;
    /** 总题数 */
    totalQuestions: number;
    /** 每题限时（秒），默认15秒 */
    timeLimit?: number;
    /** 题目生成器，每次调用返回一道题 */
    questionGenerator: () => MathQuestion;
    /**
     * 每道题答完后的回调（可选）
     * @param index 当前题序号（从0开始）
     * @param correct 本题是否答对
     */
    onEachAnswer?: (index: number, correct: boolean) => void;
    /**
     * 全部答完后的回调
     * @param correctCount 答对题数
     * @param totalQuestions 总题数
     * @param results 每题结果
     */
    onComplete: (correctCount: number, totalQuestions: number, results: QuizResult[]) => void;
    /**
     * 结算面板配置（可选）
     * 如不提供则答完直接关闭并回调，不显示结算面板
     */
    settlement?: {
        /** 根据答对数返回 emoji + 消息 + 详情 */
        getSettlement: (correctCount: number, total: number) => {
            emoji: string;
            message: string;
            detail: string;
        };
    };
}

export type QuizResult = 'correct' | 'wrong' | 'timeout';

export class QuestionPanel {
    public node!: Node;
    public optionButtons!: Node;

    private questionText!: Label;
    private currentQuestion: MathQuestion | null = null;
    public showToast: (msg: string) => void = () => {};

    // === 答题状态 ===
    private _config: QuizConfig | null = null;
    private _currentIndex: number = 0;      // 当前第几题（1-based）
    private _correctCount: number = 0;
    private _results: QuizResult[] = [];
    private _isAnswering: boolean = false;   // 防止重复点击

    // 计时器
    private _timerInterval: any = null;
    private _timerRemaining: number = 0;
    private _timerTotal: number = 0;

    // UI节点 - 状态栏
    private _statusBarNode!: Node;
    private _titleLabel!: Label;
    private _progressLabel!: Label;
    private _dotsNode!: Node;
    private _dots: Node[] = [];

    // UI节点 - 计时条
    private _timerBarBg!: Node;
    private _timerBarFill!: Node;
    private _timerLabel!: Label;
    private _timerBorder!: Node;

    // UI节点 - 结算区
    private _questionArea!: Node;
    private _resultArea!: Node;
    private _resultEmoji!: Label;
    private _resultMsg!: Label;
    private _resultDetail!: Label;
    private _resultContinueBtn!: Node;

    // owner Component（用于 scheduleOnce）
    private _owner: Component | null = null;

    public setOwner(owner: Component): void {
        this._owner = owner;
    }

    public build(parent: Node): void {
        // 暖米色半透明弹窗
        this.node = UIFactory.mkPanel('QuestionPanel', parent, new Color(255, 245, 230, 240));
        this.node.getComponent(UITransform)!.setContentSize(640, 620);
        this.node.setPosition(0, 0, 0);

        // ===== 题目区域（做题时显示）=====
        this._questionArea = UIFactory.mkNode('QuestionArea', this.node, 640, 620);
        this._questionArea.setPosition(0, 0, 0);

        // --- 状态栏（标题 + 进度圆点 + 剩余题数） ---
        this._statusBarNode = UIFactory.mkNode('StatusBar', this._questionArea, 580, 80);
        this._statusBarNode.setPosition(0, 270, 0);

        // 标题标签（左侧）
        this._titleLabel = UIFactory.mkLabel('Title', this._statusBarNode, 22, '',
            new Color(200, 120, 60), 200, 28);
        this._titleLabel.node.setPosition(-180, 20, 0);
        this._titleLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
        this._titleLabel.enableBold = true;

        // 进度文字（右侧）
        this._progressLabel = UIFactory.mkLabel('Progress', this._statusBarNode, 20, '',
            new Color(160, 130, 100), 200, 28);
        this._progressLabel.node.setPosition(180, 20, 0);
        this._progressLabel.horizontalAlign = Label.HorizontalAlign.RIGHT;

        // 进度圆点容器
        this._dotsNode = UIFactory.mkNode('Dots', this._statusBarNode, 400, 30);
        this._dotsNode.setPosition(0, -15, 0);
        this._dots = [];
        for (let i = 0; i < MAX_DOTS; i++) {
            const dot = UIFactory.mkSpriteBg(`Dot${i}`, this._dotsNode, 18, 18,
                new Color(200, 190, 175));  // 默认灰色
            this._dots.push(dot);
            dot.active = false;
        }

        // --- 题目装饰图标 ---
        UIFactory.mkLabel('QIcon', this._questionArea, 36, '🧮', Color.WHITE, 50, 50)
            .node.setPosition(0, 200, 0);

        // --- 题目文字（暖棕色）---
        this.questionText = UIFactory.mkLabel('QuestionText', this._questionArea, 32, '',
            new Color(120, 70, 40), 580, 80);
        this.questionText.node.setPosition(0, 145, 0);
        this.questionText.overflow = Label.Overflow.SHRINK;

        // --- 计时条（题目下方，醒目大号） ---
        this._timerBorder = UIFactory.mkSpriteBg('TimerBorder', this._questionArea, 524, 28,
            new Color(120, 90, 60, 100));
        this._timerBorder.setPosition(0, 100, 0);

        this._timerBarBg = UIFactory.mkSpriteBg('TimerBarBg', this._questionArea, 520, 24,
            new Color(60, 50, 40, 160));
        this._timerBarBg.setPosition(0, 100, 0);

        // 倒计时秒数标签（在计时条右侧）
        this._timerLabel = UIFactory.mkLabel('TimerLabel', this._questionArea, 20, '⏱ 15s',
            new Color(200, 130, 60), 80, 28);
        this._timerLabel.node.setPosition(290, 100, 0);
        this._timerLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
        this._timerLabel.enableBold = true;

        this._timerBarFill = UIFactory.mkNode('TimerBarFill', this._timerBarBg, 520, 24);
        this._timerBarFill.getComponent(UITransform)!.setAnchorPoint(0, 0.5);
        this._timerBarFill.setPosition(-260, 0, 0);
        const timerFillSp = this._timerBarFill.addComponent(Sprite);
        timerFillSp.type = Sprite.Type.SIMPLE;
        timerFillSp.sizeMode = Sprite.SizeMode.CUSTOM;
        timerFillSp.spriteFrame = UIFactory.whiteSF;
        timerFillSp.color = new Color(100, 210, 130); // 绿色计时条

        // --- 彩虹分割线（计时条下方） ---
        const divColors = [
            new Color(255, 100, 100), new Color(255, 160, 60), new Color(255, 210, 60),
            new Color(120, 210, 120), new Color(100, 160, 255), new Color(180, 130, 255),
        ];
        const segW = 520 / divColors.length;
        divColors.forEach((c, i) => {
            const seg = UIFactory.mkSpriteBg(`QDiv${i}`, this._questionArea, segW + 1, 3, c);
            seg.setPosition(-260 + segW * i + segW / 2, 76, 0);
        });

        // --- 选项按钮区域（彩虹线下方） ---
        this.optionButtons = UIFactory.mkNode('Options', this._questionArea, 580, 320);
        this.optionButtons.setPosition(0, -60, 0);
        for (let i = 0; i < 4; i++) {
            const optBtn = UIFactory.mkButton(`Opt${i}`, this.optionButtons, '', 520, 60,
                OPT_COLORS[i], 28);
            optBtn.setPosition(0, 100 - i * 80, 0);
        }

        // ===== 结算区域（答题完成后显示）=====
        this._resultArea = UIFactory.mkNode('ResultArea', this.node, 640, 620);
        this._resultArea.setPosition(0, 0, 0);
        this._resultArea.active = false;

        // 结算 emoji（大号）
        this._resultEmoji = UIFactory.mkLabel('ResultEmoji', this._resultArea, 72, '🎉',
            Color.WHITE, 120, 90);
        this._resultEmoji.node.setPosition(0, 160, 0);

        // 结算消息
        this._resultMsg = UIFactory.mkLabel('ResultMsg', this._resultArea, 32, '',
            new Color(200, 120, 50), 540, 48);
        this._resultMsg.node.setPosition(0, 80, 0);
        this._resultMsg.enableBold = true;

        // 结算详情
        this._resultDetail = UIFactory.mkLabel('ResultDetail', this._resultArea, 24, '',
            new Color(140, 100, 70), 540, 60);
        this._resultDetail.node.setPosition(0, 20, 0);

        // 结算按钮 — 继续探索
        this._resultContinueBtn = UIFactory.mkButton('ResultContinue', this._resultArea,
            '继续探索 →', 400, 60, new Color(255, 130, 110), 26);
        this._resultContinueBtn.setPosition(0, -80, 0);
    }

    public registerButtons(clickWrapper: (node: Node, cb: () => void) => void): void {
        for (let i = 0; i < 4; i++) {
            const optNode = this.optionButtons.children[i];
            if (optNode) {
                const idx = i;
                clickWrapper(optNode, () => this.onOptionClick(idx));
            }
        }
        // 结算继续按钮
        clickWrapper(this._resultContinueBtn, () => this.onResultContinue());
    }

    // ========== 统一答题入口 ==========

    /**
     * 启动答题挑战（所有场景统一入口）
     */
    public startQuiz(config: QuizConfig): void {
        this._config = config;
        this._currentIndex = 0;
        this._correctCount = 0;
        this._results = [];
        this._isAnswering = false;

        this.node.active = true;
        this._questionArea.active = true;
        this._resultArea.active = false;
        this._statusBarNode.active = true;
        this._timerBarBg.active = true;
        this._timerLabel.node.active = true;
        this._timerBorder.active = true;

        // 初始化标题
        this._titleLabel.string = config.title;

        // 初始化进度圆点（根据题数动态显示）
        this._layoutDots(config.totalQuestions);
        this._updateStatusBar();

        // 出第一题
        this._nextQuestion();
    }

    // ========== 内部流程 ==========

    /** 动态布局进度圆点 */
    private _layoutDots(count: number): void {
        const n = Math.min(count, MAX_DOTS);
        const spacing = 24;
        const totalWidth = (n - 1) * spacing;
        const startX = -totalWidth / 2;
        for (let i = 0; i < MAX_DOTS; i++) {
            if (i < n) {
                this._dots[i].active = true;
                this._dots[i].setPosition(startX + i * spacing, 0, 0);
                const sp = this._dots[i].getComponent(Sprite);
                if (sp) sp.color = new Color(200, 190, 175); // 灰色
            } else {
                this._dots[i].active = false;
            }
        }
    }

    /** 出下一道题 */
    private _nextQuestion(): void {
        if (!this._config) return;
        this._currentIndex++;
        this._isAnswering = false;

        const q = this._config.questionGenerator();
        this.currentQuestion = q;
        this.questionText.string = q.text;

        this._updateStatusBar();
        this._resetOptionStyles();

        const buttons = this.optionButtons.children;
        for (let i = 0; i < 4 && i < buttons.length; i++) {
            const label = buttons[i].getComponentInChildren(Label);
            if (label) label.string = String(q.options[i]);
            buttons[i].active = true;
        }

        // 启动计时
        const timeLimit = this._config.timeLimit ?? DEFAULT_TIME_LIMIT;
        this._startTimer(timeLimit);
    }

    /** 重置选项按钮颜色 */
    private _resetOptionStyles(): void {
        const buttons = this.optionButtons.children;
        for (let i = 0; i < 4 && i < buttons.length; i++) {
            const sp = buttons[i].getComponent(Sprite);
            if (sp) sp.color = OPT_COLORS[i].clone();
        }
    }

    /** 高亮正确/错误答案 */
    private _highlightAnswers(selectedIndex: number, isCorrect: boolean): void {
        if (!this.currentQuestion) return;
        const buttons = this.optionButtons.children;
        for (let i = 0; i < 4 && i < buttons.length; i++) {
            const sp = buttons[i].getComponent(Sprite);
            if (!sp) continue;

            if (this.currentQuestion.options[i] === this.currentQuestion.answer) {
                sp.color = OPT_CORRECT_COLOR.clone();
            } else if (i === selectedIndex && !isCorrect) {
                sp.color = OPT_WRONG_COLOR.clone();
            } else {
                sp.color = OPT_DISABLED_COLOR.clone();
            }
        }
    }

    /** 超时高亮（只标出正确答案） */
    private _highlightTimeout(): void {
        if (!this.currentQuestion) return;
        const buttons = this.optionButtons.children;
        for (let i = 0; i < 4 && i < buttons.length; i++) {
            const sp = buttons[i].getComponent(Sprite);
            if (!sp) continue;
            if (this.currentQuestion.options[i] === this.currentQuestion.answer) {
                sp.color = OPT_CORRECT_COLOR.clone();
            } else {
                sp.color = OPT_DISABLED_COLOR.clone();
            }
        }
    }

    // ========== 计时器 ==========

    private _startTimer(seconds: number): void {
        this._clearTimer();
        this._timerTotal = seconds;
        this._timerRemaining = seconds;

        const fillUt = this._timerBarFill.getComponent(UITransform);
        if (fillUt) fillUt.setContentSize(520, 24);
        const fillSp = this._timerBarFill.getComponent(Sprite);
        if (fillSp) fillSp.color = new Color(100, 210, 130); // 绿色

        // 显示秒数标签
        this._timerLabel.string = `⏱ ${seconds}s`;
        this._timerLabel.color = new Color(200, 130, 60);

        // 停止之前可能残留的闪烁动画
        Tween.stopAllByTarget(this._timerBarBg);
        const bgOp = this._timerBarBg.getComponent(UIOpacity) || this._timerBarBg.addComponent(UIOpacity);
        bgOp.opacity = 255;

        const interval = 100; // 100ms 更新一次
        this._timerInterval = setInterval(() => {
            this._timerRemaining -= interval / 1000;
            const pct = Math.max(0, this._timerRemaining / this._timerTotal);
            const secs = Math.ceil(this._timerRemaining);

            if (fillUt) fillUt.setContentSize(520 * pct, 24);

            // 更新秒数标签
            this._timerLabel.string = `⏱ ${Math.max(0, secs)}s`;

            // 颜色渐变：绿色 → 黄色 → 红色
            if (this._timerRemaining < 3) {
                if (fillSp) fillSp.color = new Color(255, 70, 50);
                this._timerLabel.color = new Color(255, 70, 50);
            } else if (this._timerRemaining < 7) {
                if (fillSp) fillSp.color = new Color(255, 200, 60);
                this._timerLabel.color = new Color(240, 180, 40);
            }

            // 最后3秒闪烁
            if (this._timerRemaining <= 3 && this._timerRemaining > 2.9) {
                tween(this._timerBarBg)
                    .repeatForever(
                        tween()
                            .to(0.25, {}, { onUpdate: () => { bgOp.opacity = 140; } })
                            .to(0.25, {}, { onUpdate: () => { bgOp.opacity = 255; } }),
                    )
                    .start();
            }

            if (this._timerRemaining <= 0) {
                this._clearTimer();
                Tween.stopAllByTarget(this._timerBarBg);
                bgOp.opacity = 255;
                this._timerLabel.string = '⏱ 0s';
                this._onTimeout();
            }
        }, interval);
    }

    private _clearTimer(): void {
        if (this._timerInterval !== null) {
            clearInterval(this._timerInterval);
            this._timerInterval = null;
        }
        if (this._timerBarBg) {
            Tween.stopAllByTarget(this._timerBarBg);
            const bgOp = this._timerBarBg.getComponent(UIOpacity);
            if (bgOp) bgOp.opacity = 255;
        }
    }

    /** 超时处理 */
    private _onTimeout(): void {
        this._isAnswering = true;

        this._results.push('timeout');
        this._highlightTimeout();
        this.showToast('⏰ 时间到！');

        // 通知每题回调
        if (this._config?.onEachAnswer) {
            this._config.onEachAnswer(this._currentIndex - 1, false);
        }

        this._updateStatusBar();
        this._delayedNext();
    }

    // ========== 答题点击处理 ==========

    private onOptionClick(index: number): void {
        if (this._isAnswering) return;
        if (!this.currentQuestion) return;

        const correct = this.currentQuestion.options[index] === this.currentQuestion.answer;
        this._isAnswering = true;
        this._clearTimer();

        // 高亮正确/错误答案
        this._highlightAnswers(index, correct);

        if (correct) {
            this._correctCount++;
            this._results.push('correct');
            SoundManager.playCorrect();
        } else {
            this._results.push('wrong');
            SoundManager.playWrong();
        }

        // 通知每题回调
        if (this._config?.onEachAnswer) {
            this._config.onEachAnswer(this._currentIndex - 1, correct);
        }

        this._updateStatusBar();
        this._delayedNext();
    }

    /** 800ms 延迟后进入下一题或结算 */
    private _delayedNext(): void {
        if (this._owner) {
            this._owner.scheduleOnce(() => { this._afterAnswer(); }, 0.8);
        } else {
            setTimeout(() => { this._afterAnswer(); }, 800);
        }
    }

    /** 一道题完成后的处理 */
    private _afterAnswer(): void {
        if (!this._config) return;
        if (this._currentIndex >= this._config.totalQuestions) {
            this._settle();
        } else {
            this._nextQuestion();
        }
    }

    // ========== 状态栏更新 ==========

    private _updateStatusBar(): void {
        if (!this._config) return;
        const total = this._config.totalQuestions;

        // 进度文字
        this._progressLabel.string = `${this._currentIndex} / ${total}`;

        // 进度圆点
        const n = Math.min(total, MAX_DOTS);
        for (let i = 0; i < n; i++) {
            const dotSp = this._dots[i].getComponent(Sprite);
            if (!dotSp) continue;

            if (i < this._results.length) {
                const result = this._results[i];
                if (result === 'correct') {
                    dotSp.color = new Color(80, 200, 80);    // 绿色
                } else {
                    dotSp.color = new Color(220, 60, 50);    // 红色
                }
            } else if (i === this._currentIndex - 1) {
                dotSp.color = new Color(255, 200, 60);       // 黄色（当前）
            } else {
                dotSp.color = new Color(200, 190, 175);      // 灰色
            }
        }
    }

    // ========== 结算 ==========

    private _settle(): void {
        this._clearTimer();
        if (!this._config) return;

        const correct = this._correctCount;
        const total = this._config.totalQuestions;

        if (this._config.settlement) {
            // 有结算面板配置 → 显示结算
            const s = this._config.settlement.getSettlement(correct, total);

            this._questionArea.active = false;
            this._resultArea.active = true;

            this._resultEmoji.string = s.emoji;
            this._resultMsg.string = s.message;
            this._resultDetail.string = s.detail;
        } else {
            // 无结算面板 → 直接关闭并回调
            this._closeAndCallback();
        }
    }

    /** 结算继续按钮 */
    private onResultContinue(): void {
        this._closeAndCallback();
    }

    /** 关闭面板并触发 onComplete 回调 */
    private _closeAndCallback(): void {
        this._clearTimer();
        this.node.active = false;
        this._questionArea.active = true;
        this._resultArea.active = false;

        // 重置圆点
        for (const dot of this._dots) {
            const sp = dot.getComponent(Sprite);
            if (sp) sp.color = new Color(200, 190, 175);
        }

        if (this._config?.onComplete) {
            const cb = this._config.onComplete;
            const count = this._correctCount;
            const total = this._config.totalQuestions;
            const results = [...this._results];
            this._config = null;
            cb(count, total, results);
        }
    }
}
