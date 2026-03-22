/**
 * DifficultyPanel - 难度选择界面
 * 🌈 暖色彩虹风格
 */

import { Node, Color, UIOpacity, tween, Vec3 } from 'cc';
import { UIFactory } from '../UIFactory';
import { COLORS } from '../Colors';

export class DifficultyPanel {
    public node!: Node;
    public easyBtn!: Node;
    public mediumBtn!: Node;
    public hardBtn!: Node;

    public build(parent: Node): void {
        this.node = UIFactory.mkPanel('DifficultyPanel', parent, COLORS.BG);

        // 顶部彩虹装饰条
        const rainbowColors = [
            new Color(255, 100, 100), new Color(255, 160, 60), new Color(255, 210, 60),
            new Color(120, 210, 120), new Color(80, 200, 200), new Color(100, 160, 255),
            new Color(180, 130, 255),
        ];
        const barW = 720 / rainbowColors.length;
        rainbowColors.forEach((c, i) => {
            const seg = UIFactory.mkSpriteBg(`TopBar${i}`, this.node, barW + 1, 6, c);
            seg.setPosition(-360 + barW * i + barW / 2, 637, 0);
        });

        // 装饰图标
        const decoLabel = UIFactory.mkLabel('DiffDeco', this.node, 60, '🎯', Color.WHITE, 80, 80);
        decoLabel.node.setPosition(0, 340, 0);
        decoLabel.overflow = 0; // NONE
        tween(decoLabel.node)
            .to(2.5, { position: new Vec3(0, 350, 0) }, { easing: 'sineInOut' })
            .to(2.5, { position: new Vec3(0, 330, 0) }, { easing: 'sineInOut' })
            .union().repeatForever().start();

        // 标题
        UIFactory.mkLabel('DiffTitle', this.node, 40, '选择难度', new Color(200, 80, 50), 600, 60)
            .node.setPosition(0, 260, 0);

        // 副标题
        const subLabel = UIFactory.mkLabel('DiffSub', this.node, 20, '✨ 选择适合你的挑战等级 ✨', new Color(220, 160, 80), 600, 32);
        subLabel.node.setPosition(0, 210, 0);
        const subOp = subLabel.node.addComponent(UIOpacity);
        subOp.opacity = 200;
        tween(subOp)
            .to(2.0, { opacity: 255 }, { easing: 'sineInOut' })
            .to(2.0, { opacity: 160 }, { easing: 'sineInOut' })
            .union().repeatForever().start();

        // 简单 - 暖绿色
        this.easyBtn = UIFactory.mkButton('EasyBtn', this.node, '🌱 简单\n加减法', 300, 85, new Color(120, 200, 130), 26);
        this.easyBtn.setPosition(0, 100, 0);

        // 普通 - 暖橙色
        this.mediumBtn = UIFactory.mkButton('MediumBtn', this.node, '⚔️ 普通\n加乘除', 300, 85, new Color(255, 160, 60), 26);
        this.mediumBtn.setPosition(0, -10, 0);

        // 困难 - 暖红色
        this.hardBtn = UIFactory.mkButton('HardBtn', this.node, '🔥 困难\n混合运算', 300, 85, new Color(255, 100, 100), 26);
        this.hardBtn.setPosition(0, -120, 0);

        // 底部彩虹装饰条
        const bottomColors = [...rainbowColors].reverse();
        bottomColors.forEach((c, i) => {
            const seg = UIFactory.mkSpriteBg(`BottomBar${i}`, this.node, barW + 1, 6, c);
            seg.setPosition(-360 + barW * i + barW / 2, -637, 0);
        });
    }
}
