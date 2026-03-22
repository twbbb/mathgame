/**
 * HeroAnimator - 英雄动画控制器
 * 
 * 为地图上的英雄角色提供动画效果：
 * - 待机呼吸动画（上下浮动 + 轻微缩放）
 * - 移动弹跳动画
 * - 受击闪烁动画
 * - 方向翻转（面朝移动方向）
 */

import {
    _decorator, Component, Node, tween, Tween, Vec3, Color, Sprite,
    UIOpacity,
} from 'cc';
const { ccclass } = _decorator;

/** 动画状态枚举 */
enum HeroAnimState {
    IDLE = 'idle',
    MOVE = 'move',
    HIT = 'hit',
    ATTACK = 'attack',
    DIE = 'die',
}

@ccclass('HeroAnimator')
export class HeroAnimator extends Component {

    // ========== 配置参数 ==========
    /** 待机浮动幅度 (像素) */
    private readonly idleFloatRange: number = 2.0;
    /** 待机浮动周期 (秒) */
    private readonly idleFloatDuration: number = 0.8;
    /** 待机缩放幅度 */
    private readonly idleScaleRange: number = 0.06;
    /** 移动弹跳高度 (像素) */
    private readonly moveBounceHeight: number = 4.0;
    /** 移动弹跳时长 (秒) */
    private readonly moveBounceDuration: number = 0.12;
    /** 受击闪烁次数 */
    private readonly hitFlashCount: number = 3;
    /** 受击闪烁间隔 (秒) */
    private readonly hitFlashInterval: number = 0.08;

    // ========== 内部状态 ==========
    private currentState: HeroAnimState = HeroAnimState.IDLE;
    private basePosition: Vec3 = new Vec3();
    private baseScale: Vec3 = new Vec3(1, 1, 1);
    private sprite: Sprite | null = null;
    private uiOpacity: UIOpacity | null = null;
    private originalColor: Color = Color.WHITE.clone();
    /** 当前朝向：1 = 右，-1 = 左 */
    private facingDir: number = 1;
    private isAnimating: boolean = false;

    // ========== 生命周期 ==========

    /** 是否已初始化过基准位置 */
    private baseInited: boolean = false;

    protected onLoad(): void {
        this.sprite = this.node.getComponent(Sprite);
        this.uiOpacity = this.node.getComponent(UIOpacity);
        if (!this.uiOpacity) {
            this.uiOpacity = this.node.addComponent(UIOpacity);
        }
        this.baseScale = this.node.scale.clone();
    }

    protected onEnable(): void {
        // 不在这里自动播放，由外部 setBasePosition + playIdle 控制
    }

    protected onDisable(): void {
        this.stopAll();
        // 恢复到基准位置和缩放，防止残留偏移
        if (this.baseInited) {
            this.node.setPosition(this.basePosition);
            this.node.setScale(this.baseScale);
        }
        if (this.uiOpacity) this.uiOpacity.opacity = 255;
    }

    protected onDestroy(): void {
        this.stopAll();
    }

    // ========== 公开方法 ==========

    /** 记录基准位置（格子中心），每次地图刷新时调用 */
    public setBasePosition(pos: Vec3): void {
        this.basePosition = pos.clone();
        this.baseInited = true;
    }

    /** 播放待机（呼吸）动画 */
    public playIdle(): void {
        this.stopAll();
        this.currentState = HeroAnimState.IDLE;
        this.isAnimating = true;

        // 上下浮动 + 缩放呼吸
        const floatUp = this.idleFloatRange;
        const dur = this.idleFloatDuration;
        const scaleAmplitude = this.idleScaleRange;
        const baseScaleX = Math.abs(this.baseScale.x) * this.facingDir;
        const baseScaleY = this.baseScale.y;

        tween(this.node)
            .parallel(
                // 上下浮动
                tween()
                    .to(dur, { position: new Vec3(this.basePosition.x, this.basePosition.y + floatUp, 0) }, { easing: 'sineInOut' })
                    .to(dur, { position: new Vec3(this.basePosition.x, this.basePosition.y - floatUp * 0.3, 0) }, { easing: 'sineInOut' })
                    .union()
                    .repeatForever(),
                // 呼吸缩放
                tween()
                    .to(dur * 1.2, {
                        scale: new Vec3(
                            baseScaleX * (1 + scaleAmplitude),
                            baseScaleY * (1 - scaleAmplitude * 0.5),
                            1
                        )
                    }, { easing: 'sineInOut' })
                    .to(dur * 1.2, {
                        scale: new Vec3(
                            baseScaleX * (1 - scaleAmplitude * 0.5),
                            baseScaleY * (1 + scaleAmplitude),
                            1
                        )
                    }, { easing: 'sineInOut' })
                    .union()
                    .repeatForever(),
            )
            .start();
    }

    /** 播放移动弹跳动画 */
    public playMove(dx: number, _dy: number, callback?: () => void): void {
        this.stopAll();
        this.currentState = HeroAnimState.MOVE;
        this.isAnimating = true;

        // 更新朝向
        if (dx !== 0) {
            this.facingDir = dx > 0 ? 1 : -1;
        }

        const bounceH = this.moveBounceHeight;
        const dur = this.moveBounceDuration;
        const baseScaleX = Math.abs(this.baseScale.x) * this.facingDir;
        const baseScaleY = this.baseScale.y;

        tween(this.node)
            .parallel(
                // 弹跳（向上再落下）
                tween()
                    .to(dur * 0.4, { position: new Vec3(this.basePosition.x, this.basePosition.y + bounceH, 0) }, { easing: 'sineOut' })
                    .to(dur * 0.6, { position: new Vec3(this.basePosition.x, this.basePosition.y, 0) }, { easing: 'bounceOut' }),
                // 挤压拉伸
                tween()
                    .to(dur * 0.3, { scale: new Vec3(baseScaleX * 0.85, baseScaleY * 1.15, 1) }, { easing: 'sineOut' })
                    .to(dur * 0.3, { scale: new Vec3(baseScaleX * 1.1, baseScaleY * 0.9, 1) }, { easing: 'sineOut' })
                    .to(dur * 0.4, { scale: new Vec3(baseScaleX, baseScaleY, 1) }, { easing: 'sineInOut' }),
            )
            .call(() => {
                this.isAnimating = false;
                callback?.();
                // 移动完成后恢复待机
                this.playIdle();
            })
            .start();
    }

    /** 播放受击闪烁动画 */
    public playHit(callback?: () => void): void {
        this.stopAll();
        this.currentState = HeroAnimState.HIT;
        this.isAnimating = true;

        if (!this.uiOpacity) {
            callback?.();
            this.playIdle();
            return;
        }

        const flashCount = this.hitFlashCount;
        const interval = this.hitFlashInterval;

        // 闪烁 + 抖动
        const shakeTween = tween(this.node);
        for (let i = 0; i < flashCount; i++) {
            shakeTween
                .parallel(
                    tween()
                        .to(interval * 0.5, { position: new Vec3(this.basePosition.x + 2, this.basePosition.y, 0) })
                        .to(interval * 0.5, { position: new Vec3(this.basePosition.x - 2, this.basePosition.y, 0) }),
                )
        }
        shakeTween
            .to(interval * 0.5, { position: new Vec3(this.basePosition.x, this.basePosition.y, 0) })
            .start();

        // 闪烁透明度
        const opacityTween = tween(this.uiOpacity);
        for (let i = 0; i < flashCount; i++) {
            opacityTween
                .to(interval * 0.5, { opacity: 80 })
                .to(interval * 0.5, { opacity: 255 });
        }
        opacityTween
            .call(() => {
                this.uiOpacity!.opacity = 255;
                this.isAnimating = false;
                callback?.();
                this.playIdle();
            })
            .start();

        // 颜色变红闪白
        if (this.sprite) {
            const sp = this.sprite;
            const colorTween = tween({ r: 255, g: 255, b: 255 });
            for (let i = 0; i < flashCount; i++) {
                colorTween
                    .to(interval * 0.5, { r: 255, g: 100, b: 100 }, {
                        onUpdate(target: any) {
                            sp.color = new Color(target.r, target.g, target.b, 255);
                        }
                    })
                    .to(interval * 0.5, { r: 255, g: 255, b: 255 }, {
                        onUpdate(target: any) {
                            sp.color = new Color(target.r, target.g, target.b, 255);
                        }
                    });
            }
            colorTween.start();
        }
    }

    /** 播放攻击动画（向前突刺再回来） */
    public playAttack(dx: number, dy: number, callback?: () => void): void {
        this.stopAll();
        this.currentState = HeroAnimState.ATTACK;
        this.isAnimating = true;

        // 更新朝向
        if (dx !== 0) {
            this.facingDir = dx > 0 ? 1 : -1;
        }

        const thrustDist = 5;
        const thrustX = this.basePosition.x + dx * thrustDist;
        const thrustY = this.basePosition.y - dy * thrustDist; // Y轴反转（cocos坐标系）
        const baseScaleX = Math.abs(this.baseScale.x) * this.facingDir;
        const baseScaleY = this.baseScale.y;

        tween(this.node)
            .parallel(
                // 突刺
                tween()
                    .to(0.08, { position: new Vec3(thrustX, thrustY, 0) }, { easing: 'sineOut' })
                    .to(0.1, { position: new Vec3(this.basePosition.x, this.basePosition.y, 0) }, { easing: 'backOut' }),
                // 挤压
                tween()
                    .to(0.08, { scale: new Vec3(baseScaleX * 1.2, baseScaleY * 0.85, 1) })
                    .to(0.1, { scale: new Vec3(baseScaleX, baseScaleY, 1) }, { easing: 'sineInOut' }),
            )
            .call(() => {
                this.isAnimating = false;
                callback?.();
                this.playIdle();
            })
            .start();
    }

    /** 播放死亡动画（倒下 + 淡出） */
    public playDie(callback?: () => void): void {
        this.stopAll();
        this.currentState = HeroAnimState.DIE;
        this.isAnimating = true;

        if (!this.uiOpacity) {
            callback?.();
            return;
        }

        tween(this.node)
            .parallel(
                // 倒下（旋转 + 缩小）
                tween()
                    .to(0.3, {
                        scale: new Vec3(this.baseScale.x * 0.6, this.baseScale.y * 0.6, 1),
                    }, { easing: 'sineIn' }),
                // 下沉
                tween()
                    .to(0.1, { position: new Vec3(this.basePosition.x, this.basePosition.y + 3, 0) }, { easing: 'sineOut' })
                    .to(0.2, { position: new Vec3(this.basePosition.x, this.basePosition.y - 4, 0) }, { easing: 'sineIn' }),
            )
            .start();

        tween(this.uiOpacity)
            .delay(0.15)
            .to(0.25, { opacity: 0 })
            .call(() => {
                this.isAnimating = false;
                callback?.();
            })
            .start();
    }

    /** 复活动画 */
    public playRevive(callback?: () => void): void {
        this.stopAll();
        this.isAnimating = true;

        if (this.uiOpacity) this.uiOpacity.opacity = 0;

        const baseScaleX = Math.abs(this.baseScale.x) * this.facingDir;
        const baseScaleY = this.baseScale.y;

        // 先设置在底部
        this.node.setPosition(this.basePosition.x, this.basePosition.y - 6, 0);
        this.node.setScale(new Vec3(baseScaleX * 0.5, baseScaleY * 0.5, 1));

        if (this.uiOpacity) {
            tween(this.uiOpacity)
                .to(0.2, { opacity: 255 })
                .start();
        }

        tween(this.node)
            .parallel(
                tween()
                    .to(0.3, { position: new Vec3(this.basePosition.x, this.basePosition.y + 4, 0) }, { easing: 'backOut' })
                    .to(0.15, { position: new Vec3(this.basePosition.x, this.basePosition.y, 0) }, { easing: 'sineIn' }),
                tween()
                    .to(0.35, { scale: new Vec3(baseScaleX, baseScaleY, 1) }, { easing: 'backOut' }),
            )
            .call(() => {
                this.isAnimating = false;
                callback?.();
                this.playIdle();
            })
            .start();
    }

    /** 获取当前动画状态 */
    public getState(): string {
        return this.currentState;
    }

    /** 是否正在播放非待机动画 */
    public isBusy(): boolean {
        return this.isAnimating && this.currentState !== HeroAnimState.IDLE;
    }

    // ========== 内部方法 ==========

    /** 停止所有动画并恢复初始状态 */
    private stopAll(): void {
        Tween.stopAllByTarget(this.node);
        if (this.uiOpacity) {
            Tween.stopAllByTarget(this.uiOpacity);
            this.uiOpacity.opacity = 255;
        }
        // 恢复到基准位置和缩放
        if (this.baseInited) {
            this.node.setPosition(this.basePosition);
            const sx = Math.abs(this.baseScale.x) * this.facingDir;
            this.node.setScale(new Vec3(sx, this.baseScale.y, 1));
        }
        this.isAnimating = false;
    }
}
