/**
 * UIFactory - UI 工厂
 * 提供动态创建 UI 节点的通用方法（mkNode / mkPanel / mkLabel / mkButton）
 * 所有面板组件共享使用
 */

import {
    Node, Label, Sprite, Color, SpriteFrame, UITransform, Button,
} from 'cc';

export class UIFactory {
    /** 设计分辨率 */
    public static readonly DESIGN_WIDTH = 720;
    public static readonly DESIGN_HEIGHT = 1280;

    /** 白色 SpriteFrame（由 ResourceManager 初始化） */
    private static _whiteSF: SpriteFrame | null = null;
    public static get whiteSF(): SpriteFrame {
        if (!this._whiteSF) throw new Error('UIFactory.whiteSF not initialized! Call UIFactory.init() first.');
        return this._whiteSF;
    }
    public static set whiteSF(sf: SpriteFrame) {
        this._whiteSF = sf;
    }

    /** 创建一个带 UITransform 的节点 */
    public static mkNode(name: string, parent: Node | null, w?: number, h?: number): Node {
        const n = new Node(name);
        if (parent) parent.addChild(n);
        const ut = n.addComponent(UITransform);
        if (w !== undefined && h !== undefined) ut.setContentSize(w, h);
        return n;
    }

    /** 创建全屏面板（Sprite 背景 + UITransform 全屏） */
    public static mkPanel(name: string, parent: Node, color: Color): Node {
        const n = UIFactory.mkNode(name, parent, UIFactory.DESIGN_WIDTH, UIFactory.DESIGN_HEIGHT);
        const sp = n.addComponent(Sprite);
        sp.type = Sprite.Type.SIMPLE;
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        sp.spriteFrame = UIFactory.whiteSF;
        sp.color = color;
        return n;
    }

    /** 创建 Label 节点 */
    public static mkLabel(
        name: string, parent: Node, fontSize: number, text: string = '',
        color: Color = Color.WHITE, w?: number, h?: number
    ): Label {
        const n = UIFactory.mkNode(name, parent, w ?? 600, h ?? (fontSize + 16));
        const label = n.addComponent(Label);
        label.string = text;
        label.fontSize = fontSize;
        label.lineHeight = fontSize + 8;
        label.color = color;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.overflow = Label.Overflow.NONE;
        return label;
    }

    /** 创建按钮节点（带 Sprite 背景 + Button 组件，Label 放在子节点上） */
    public static mkButton(
        name: string, parent: Node, text: string,
        w: number, h: number, bgColor: Color, fontSize: number = 28
    ): Node {
        const n = UIFactory.mkNode(name, parent, w, h);
        const sp = n.addComponent(Sprite);
        sp.type = Sprite.Type.SIMPLE;
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        sp.spriteFrame = UIFactory.whiteSF;
        sp.color = bgColor;
        n.addComponent(Button);
        // Label 必须放子节点，因为 Sprite 和 Label 都继承 UIRenderer，不能共存
        const labelNode = UIFactory.mkNode(name + 'Label', n, w, h);
        const label = labelNode.addComponent(Label);
        label.string = text;
        label.fontSize = fontSize;
        label.lineHeight = fontSize + 6;
        label.color = Color.WHITE;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.overflow = Label.Overflow.CLAMP;
        return n;
    }

    /** 创建一个 Sprite 背景节点 */
    public static mkSpriteBg(name: string, parent: Node, w: number, h: number, color: Color): Node {
        const n = UIFactory.mkNode(name, parent, w, h);
        const sp = n.addComponent(Sprite);
        sp.type = Sprite.Type.SIMPLE;
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        sp.spriteFrame = UIFactory.whiteSF;
        sp.color = color;
        return n;
    }

    /** 给节点注册按钮点击（自动探测 Button 组件） */
    public static addBtnClick(node: Node, cb: () => void, target?: any): void {
        const btn = node.getComponent(Button);
        if (btn) {
            node.on(Button.EventType.CLICK, cb, target);
        } else {
            node.on(Node.EventType.TOUCH_END, cb, target);
        }
    }

    /** 按路径查找子节点 */
    public static findChild(root: Node, path: string): Node | null {
        const parts = path.split('/');
        let node: Node | null = root;
        for (const part of parts) {
            node = node?.getChildByName(part) ?? null;
        }
        return node;
    }
}
