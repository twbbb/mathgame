/**
 * EntityAnimator - 实体动画控制器（怪物/NPC等）
 * 
 * 为地图上的实体提供简单的动画效果：
 * - 待机摇摆动画
 * - 受击闪烁
 */

import {
    _decorator, Component, tween, Tween, Vec3,
} from 'cc';
const { ccclass } = _decorator;

@ccclass('EntityAnimator')
export class EntityAnimator extends Component {

    /** 摇摆幅度 (像素) */
    private readonly swayRange: number = 1.5;
    /** 摇摆周期 (秒) */
    private readonly swayDuration: number = 0.6;

    private basePosition: Vec3 = new Vec3();
    private baseInited: boolean = false;

    protected onEnable(): void {
        // 不在这里自动播放，由外部 setBasePosition + playIdle 控制
    }

    protected onDisable(): void {
        Tween.stopAllByTarget(this.node);
        // 恢复到基准位置，防止残留偏移
        if (this.baseInited) {
            this.node.setPosition(this.basePosition);
        }
    }

    protected onDestroy(): void {
        Tween.stopAllByTarget(this.node);
    }

    /** 记录基准位置 */
    public setBasePosition(pos: Vec3): void {
        this.basePosition = pos.clone();
        this.baseInited = true;
    }

    /** 播放待机摇摆动画 */
    public playIdle(): void {
        Tween.stopAllByTarget(this.node);

        // 随机偏移起始相位，避免所有怪物同步
        const randomDelay = Math.random() * this.swayDuration;
        const sway = this.swayRange;
        const dur = this.swayDuration + Math.random() * 0.3; // 每个怪物频率略不同

        tween(this.node)
            .delay(randomDelay)
            .then(
                tween(this.node)
                    .to(dur * 0.5, { position: new Vec3(this.basePosition.x, this.basePosition.y + sway, 0) }, { easing: 'sineInOut' })
                    .to(dur * 0.5, { position: new Vec3(this.basePosition.x, this.basePosition.y - sway * 0.3, 0) }, { easing: 'sineInOut' })
                    .union()
                    .repeatForever()
            )
            .start();
    }
}
