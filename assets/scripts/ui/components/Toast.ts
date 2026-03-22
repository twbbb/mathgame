/**
 * Toast - 浮动提示组件
 * 🌈 暖色彩虹风格
 */

import { Node, Label, Sprite, Color, UIOpacity, Tween, tween } from 'cc';
import { UIFactory } from '../UIFactory';

export class Toast {
    public node!: Node;
    private label!: Label;

    public build(parent: Node): void {
        this.node = UIFactory.mkNode('Toast', parent, 500, 50);
        this.node.setPosition(0, -400, 0);
        const sp = this.node.addComponent(Sprite);
        sp.type = Sprite.Type.SIMPLE;
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        sp.spriteFrame = UIFactory.whiteSF;
        sp.color = new Color(255, 245, 225, 230);  // 暖奶油色背景

        this.label = UIFactory.mkLabel('ToastLabel', this.node, 22, '', new Color(140, 80, 40), 480, 44);  // 暖棕色文字
        this.label.node.setPosition(0, 0, 0);
    }

    public show(message: string): void {
        if (!this.node || !this.label) return;

        this.label.string = message;
        this.node.active = true;

        let opacity = this.node.getComponent(UIOpacity);
        if (!opacity) {
            opacity = this.node.addComponent(UIOpacity);
        }
        opacity.opacity = 255;

        Tween.stopAllByTarget(opacity);
        tween(opacity)
            .delay(2.0)
            .to(0.3, { opacity: 0 })
            .call(() => { if (this.node) this.node.active = false; })
            .start();
    }
}
