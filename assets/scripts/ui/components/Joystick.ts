/**
 * Joystick - 虚拟摇杆控制组件
 * 参考 mrtgd 项目的 GameCtrl 摇杆风格：
 * - 全屏触摸区域：点哪摇杆出现在哪
 * - 圆形约束拖拽
 * - 松手后摇杆回到默认位置
 */

import { Node, Sprite, Color, UITransform, Vec3, EventTouch, UIOpacity } from 'cc';
import { UIFactory } from '../UIFactory';

export class Joystick {
    /** 全屏触摸区域节点 */
    public touchArea!: Node;
    /** 摇杆整体容器（bg + knob），触摸时跟随手指位置 */
    public joystickNode!: Node;
    /** 背景圆盘 */
    public bgNode!: Node;
    /** 可拖动小圆圈 */
    public knobNode!: Node;

    private active: boolean = false;
    private moveInterval: ReturnType<typeof setInterval> | null = null;

    /** 摇杆默认位置（松手后回归） */
    private originPosition: Vec3 = new Vec3();

    /** 可拖动的半径范围 */
    private radius: number = 70;

    /** 外部回调：方向移动 */
    public onMove: ((dx: number, dy: number) => void) | null = null;

    public build(parent: Node): void {
        const W = UIFactory.DESIGN_WIDTH;
        const H = UIFactory.DESIGN_HEIGHT;
        const whiteSF = UIFactory.whiteSF;

        // 1. 全屏触摸区域（透明，覆盖屏幕下半部分）
        this.touchArea = UIFactory.mkNode('JoystickTouchArea', parent, W, H * 0.5);
        this.touchArea.setPosition(0, -(H / 4), 0);
        // 添加透明 Sprite 使其可接收触摸
        const areaSp = this.touchArea.addComponent(Sprite);
        areaSp.type = Sprite.Type.SIMPLE;
        areaSp.sizeMode = Sprite.SizeMode.CUSTOM;
        areaSp.spriteFrame = whiteSF;
        areaSp.color = new Color(255, 255, 255, 1); // 几乎全透明

        // 2. 摇杆容器节点（bg + knob 的父节点）
        this.joystickNode = UIFactory.mkNode('JoystickContainer', this.touchArea, 0, 0);
        // 默认位置：屏幕左下区域
        this.originPosition = new Vec3(-W / 4, -H * 0.1, 0);
        this.joystickNode.setPosition(this.originPosition);

        // 3. 背景圆盘
        this.bgNode = UIFactory.mkNode('JoystickBg', this.joystickNode, 140, 140);
        this.bgNode.setPosition(0, 0, 0);
        const bgSp = this.bgNode.addComponent(Sprite);
        bgSp.type = Sprite.Type.SIMPLE;
        bgSp.sizeMode = Sprite.SizeMode.CUSTOM;
        bgSp.spriteFrame = whiteSF;
        bgSp.color = new Color(255, 220, 180, 60);  // 暖蜜桃色半透明底盘

        // 方向箭头提示
        const arrows = [
            { emoji: '▲', x: 0, y: 52 },
            { emoji: '▼', x: 0, y: -52 },
            { emoji: '◀', x: -52, y: 0 },
            { emoji: '▶', x: 52, y: 0 },
        ];
        for (const a of arrows) {
            const arrowLabel = UIFactory.mkLabel('arrow', this.bgNode, 14, a.emoji, new Color(200, 140, 80, 80), 24, 24);
            arrowLabel.node.setPosition(a.x, a.y, 0);
        }

        // 4. 可拖动旋钮
        this.knobNode = UIFactory.mkNode('JoystickKnob', this.joystickNode, 56, 56);
        this.knobNode.setPosition(0, 0, 0);
        const knobSp = this.knobNode.addComponent(Sprite);
        knobSp.type = Sprite.Type.SIMPLE;
        knobSp.sizeMode = Sprite.SizeMode.CUSTOM;
        knobSp.spriteFrame = whiteSF;
        knobSp.color = new Color(255, 160, 100, 180);  // 暖橙色半透明旋钮

        // 5. 初始半透明（未触摸时略微可见）
        let opacity = this.joystickNode.getComponent(UIOpacity);
        if (!opacity) opacity = this.joystickNode.addComponent(UIOpacity);
        opacity.opacity = 120;

        // 6. 注册触摸事件到全屏触摸区域
        this.touchArea.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.touchArea.on(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
        this.touchArea.on(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        this.touchArea.on(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    }

    public stopMove(): void {
        if (this.moveInterval !== null) {
            clearInterval(this.moveInterval);
            this.moveInterval = null;
        }
    }

    public destroy(): void {
        this.stopMove();
    }

    /** 触摸开始：摇杆跳到触摸点 */
    private onTouchStart(event: EventTouch): void {
        event.propagationStopped = true;
        this.active = true;

        // 将触摸位置转换到 touchArea 的本地坐标
        const touchAreaUT = this.touchArea.getComponent(UITransform)!;
        const location = event.getUILocation();
        const localPos = touchAreaUT.convertToNodeSpaceAR(new Vec3(location.x, location.y, 0));

        // 摇杆容器移动到触摸位置
        this.joystickNode.setPosition(localPos);
        this.knobNode.setPosition(0, 0, 0);

        // 变为不透明
        const opacity = this.joystickNode.getComponent(UIOpacity);
        if (opacity) opacity.opacity = 255;
    }

    /** 触摸移动：拖拽旋钮，限制在圆形范围内 */
    private onTouchMove(event: EventTouch): void {
        if (!this.active) return;
        event.propagationStopped = true;

        // 将触摸位置转换到 joystickNode（摇杆中心）的本地坐标
        const joystickUT = this.joystickNode.getComponent(UITransform);
        if (!joystickUT) {
            // joystickNode 没有 UITransform，手动计算相对偏移
            const touchAreaUT = this.touchArea.getComponent(UITransform)!;
            const location = event.getUILocation();
            const localInArea = touchAreaUT.convertToNodeSpaceAR(new Vec3(location.x, location.y, 0));
            const joyPos = this.joystickNode.getPosition();
            const offset = new Vec3(localInArea.x - joyPos.x, localInArea.y - joyPos.y, 0);
            this.applyKnobMove(offset);
        } else {
            const location = event.getUILocation();
            const localPos = joystickUT.convertToNodeSpaceAR(new Vec3(location.x, location.y, 0));
            this.applyKnobMove(localPos);
        }
    }

    /** 应用旋钮偏移量，处理圆形约束和方向判定 */
    private applyKnobMove(offset: Vec3): void {
        const dist = Math.sqrt(offset.x * offset.x + offset.y * offset.y);

        // 圆形约束
        if (dist > this.radius) {
            offset.x = (offset.x / dist) * this.radius;
            offset.y = (offset.y / dist) * this.radius;
        }

        this.knobNode.setPosition(offset.x, offset.y, 0);

        // 死区判定
        const deadZone = 20;
        if (dist > deadZone) {
            // 计算四方向
            let dx = 0, dy = 0;
            if (Math.abs(offset.x) > Math.abs(offset.y)) {
                dx = offset.x > 0 ? 1 : -1;
            } else {
                dy = offset.y > 0 ? -1 : 1;
            }

            if (this.moveInterval === null) {
                this.onMove?.(dx, dy);
                this.moveInterval = setInterval(() => {
                    if (!this.active) return;
                    const pos = this.knobNode.position;
                    let ndx = 0, ndy = 0;
                    if (Math.abs(pos.x) > Math.abs(pos.y)) {
                        ndx = pos.x > 0 ? 1 : -1;
                    } else {
                        ndy = pos.y > 0 ? -1 : 1;
                    }
                    this.onMove?.(ndx, ndy);
                }, 200);
            }
        } else {
            this.stopMove();
        }
    }

    /** 触摸结束：摇杆回到默认位置 */
    private onTouchEnd(): void {
        this.active = false;
        this.knobNode.setPosition(0, 0, 0);
        this.joystickNode.setPosition(this.originPosition);
        this.stopMove();

        // 恢复半透明
        const opacity = this.joystickNode.getComponent(UIOpacity);
        if (opacity) opacity.opacity = 120;
    }
}
