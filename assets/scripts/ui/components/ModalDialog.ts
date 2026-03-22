/**
 * ModalDialog - 模态弹窗组件
 * 🌈 暖色彩虹风格
 */

import { Node, Label, Sprite, Color } from 'cc';
import { UIFactory } from '../UIFactory';
import { COLORS } from '../Colors';

export class ModalDialog {
    public node!: Node;
    private titleLabel!: Label;
    private contentLabel!: Label;
    private buttonsNode!: Node;
    private modalCallback: ((choice: number) => void) | null = null;
    private _countdownTimer: any = null;

    public build(parent: Node): void {
        this.node = UIFactory.mkNode('Modal', parent, 600, 460);
        this.node.setPosition(0, 0, 0);
        const sp = this.node.addComponent(Sprite);
        sp.type = Sprite.Type.SIMPLE;
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        sp.spriteFrame = UIFactory.whiteSF;
        sp.color = COLORS.PANEL_BG;

        // 顶部彩虹装饰线
        const rainbowColors = [
            new Color(255, 100, 100), new Color(255, 160, 60), new Color(255, 210, 60),
            new Color(120, 210, 120), new Color(80, 200, 200), new Color(100, 160, 255),
            new Color(180, 130, 255),
        ];
        const barW = 580 / rainbowColors.length;
        rainbowColors.forEach((c, i) => {
            const seg = UIFactory.mkSpriteBg(`ModalTopBar${i}`, this.node, barW + 1, 4, c);
            seg.setPosition(-290 + barW * i + barW / 2, 226, 0);
        });

        // 标题 - 暖橙棕色
        this.titleLabel = UIFactory.mkLabel('ModalTitle', this.node, 30, '', new Color(200, 100, 50), 540, 44);
        this.titleLabel.node.setPosition(0, 170, 0);

        // 内容 - 暖棕色（比白色更适合暖色背景）
        this.contentLabel = UIFactory.mkLabel('ModalContent', this.node, 22, '', new Color(120, 80, 50), 540, 200);
        this.contentLabel.node.setPosition(0, 40, 0);
        this.contentLabel.overflow = Label.Overflow.SHRINK;
        this.contentLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
        this.contentLabel.verticalAlign = Label.VerticalAlign.TOP;

        this.buttonsNode = UIFactory.mkNode('ModalButtons', this.node, 540, 200);
        this.buttonsNode.setPosition(0, -140, 0);
        for (let i = 0; i < 3; i++) {
            const btn = UIFactory.mkButton(`MBtn${i}`, this.buttonsNode, '', 480, 50, COLORS.BTN, 24);
            btn.setPosition(0, 60 - i * 60, 0);
        }
    }

    public registerButtons(clickWrapper: (node: Node, cb: () => void) => void): void {
        for (let i = 0; i < 3; i++) {
            const btnNode = this.buttonsNode.children[i];
            if (btnNode) {
                const idx = i;
                clickWrapper(btnNode, () => this.onButtonClick(idx));
            }
        }
    }

    public show(title: string, content: string, buttons: string[], callback: (choice: number) => void, contentFontSize?: number): void {
        this.modalCallback = callback;
        this.node.active = true;
        this.titleLabel.string = title;
        this.contentLabel.string = content;
        // 支持自定义内容字号，默认 22
        this.contentLabel.fontSize = contentFontSize ?? 22;
        this.contentLabel.lineHeight = (contentFontSize ?? 22) + 8;
        if (contentFontSize) {
            this.contentLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            this.contentLabel.verticalAlign = Label.VerticalAlign.CENTER;
        } else {
            this.contentLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
            this.contentLabel.verticalAlign = Label.VerticalAlign.TOP;
        }

        const children = this.buttonsNode.children;
        for (let i = 0; i < children.length; i++) {
            if (i < buttons.length && buttons[i] !== '') {
                children[i].active = true;
                const label = children[i].getComponentInChildren(Label);
                if (label) label.string = buttons[i];
            } else {
                children[i].active = false;
            }
        }
    }

    private onButtonClick(index: number): void {
        this.clearCountdown();
        this.node.active = false;
        if (this.modalCallback) {
            const cb = this.modalCallback;
            this.modalCallback = null;
            cb(index);
        }
    }

    /**
     * 启动倒计时自动点击
     * @param buttonIndex 倒计时结束后自动点击的按钮索引
     * @param seconds 倒计时秒数
     * @param labelTemplate 按钮文字模板，用 {s} 表示剩余秒数，例如 "直接领取 ({s}s)"
     */
    public startCountdown(buttonIndex: number, seconds: number, labelTemplate: string): void {
        this.clearCountdown();
        let remaining = seconds;
        const btnNode = this.buttonsNode.children[buttonIndex];
        if (!btnNode) return;
        const label = btnNode.getComponentInChildren(Label);

        // 立刻显示初始倒计时
        if (label) label.string = labelTemplate.replace('{s}', String(remaining));

        this._countdownTimer = setInterval(() => {
            remaining--;
            if (remaining <= 0) {
                this.clearCountdown();
                // 自动触发按钮点击
                this.onButtonClick(buttonIndex);
            } else {
                if (label) label.string = labelTemplate.replace('{s}', String(remaining));
            }
        }, 1000);
    }

    /** 清除倒计时 */
    private clearCountdown(): void {
        if (this._countdownTimer !== null) {
            clearInterval(this._countdownTimer);
            this._countdownTimer = null;
        }
    }
}
