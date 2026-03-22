/**
 * GameOverPanel - 游戏结束/通关面板
 * 🌈 暖色彩虹风格
 */

import { Node, Label, Color, UIOpacity, tween, Vec3 } from 'cc';
import { UIFactory } from '../UIFactory';
import { COLORS } from '../Colors';
import { GameState } from '../../data/GameState';
import { SoundManager } from '../../systems/SoundManager';

export class GameOverPanel {
    public node!: Node;
    public restartBtn!: Node;
    public homeBtn!: Node;

    private titleLabel!: Label;
    private statsLabel!: Label;

    public build(parent: Node): void {
        this.node = UIFactory.mkPanel('GameOverPanel', parent, COLORS.BG);

        // 顶部彩虹装饰条
        const rainbowColors = [
            new Color(255, 100, 100), new Color(255, 160, 60), new Color(255, 210, 60),
            new Color(120, 210, 120), new Color(80, 200, 200), new Color(100, 160, 255),
            new Color(180, 130, 255),
        ];
        const barW = 720 / rainbowColors.length;
        rainbowColors.forEach((c, i) => {
            const seg = UIFactory.mkSpriteBg(`TopBar${i}`, this.node, barW + 1, 8, c);
            seg.setPosition(-360 + barW * i + barW / 2, 637, 0);
        });

        // 装饰图标
        const decoLabel = UIFactory.mkLabel('OverDeco', this.node, 70, '🏆', Color.WHITE, 100, 100);
        decoLabel.node.setPosition(0, 400, 0);
        decoLabel.overflow = 0;
        tween(decoLabel.node)
            .to(2.0, { position: new Vec3(0, 410, 0) }, { easing: 'sineInOut' })
            .to(2.0, { position: new Vec3(0, 390, 0) }, { easing: 'sineInOut' })
            .union().repeatForever().start();

        this.titleLabel = UIFactory.mkLabel('GameOverTitle', this.node, 44, '', new Color(200, 80, 50), 600, 60);
        this.titleLabel.node.setPosition(0, 310, 0);

        // 统计面板背景（暖米色半透明）
        const statsBg = UIFactory.mkSpriteBg('StatsBg', this.node, 580, 380, new Color(255, 240, 220));
        statsBg.setPosition(0, 40, 0);
        const statsBgOp = statsBg.addComponent(UIOpacity);
        statsBgOp.opacity = 180;

        this.statsLabel = UIFactory.mkLabel('GameOverStats', this.node, 24, '', new Color(120, 80, 50), 540, 340);
        this.statsLabel.node.setPosition(0, 40, 0);
        this.statsLabel.overflow = Label.Overflow.SHRINK;
        this.statsLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
        this.statsLabel.verticalAlign = Label.VerticalAlign.TOP;

        // 珊瑚色主按钮
        this.restartBtn = UIFactory.mkButton('RestartBtn', this.node, '🔄 再来一次', 300, 65, new Color(255, 130, 110), 28);
        this.restartBtn.setPosition(0, -200, 0);

        // 暖橙色次按钮
        this.homeBtn = UIFactory.mkButton('HomeBtn', this.node, '🏠 返回标题', 300, 65, new Color(255, 160, 60), 28);
        this.homeBtn.setPosition(0, -285, 0);

        // 底部彩虹装饰条
        const bottomColors = [...rainbowColors].reverse();
        bottomColors.forEach((c, i) => {
            const seg = UIFactory.mkSpriteBg(`BottomBar${i}`, this.node, barW + 1, 8, c);
            seg.setPosition(-360 + barW * i + barW / 2, -637, 0);
        });
    }

    public show(won: boolean): void {
        SoundManager.stopBgm();
        if (won) SoundManager.playGameComplete();
        else SoundManager.playGameOver();

        this.titleLabel.string = won ? '🌟 恭喜通关！' : '💀 游戏结束';
        this.titleLabel.color = won ? new Color(255, 160, 60) : new Color(200, 80, 50);

        const s = GameState.stats;
        this.statsLabel.string = [
            `🏰 到达第 ${GameState.player.floor} 层`,
            `⭐ 等级: Lv.${GameState.player.level}`,
            `👹 击败怪物: ${s.monstersKilled}`,
            `👑 击败Boss: ${s.bossesKilled}`,
            `📝 答题: ${s.questionsAnswered} 题 (正确率 ${GameState.getAccuracy()}%)`,
            `🧰 开宝箱: ${s.chestsOpened}`,
            `💰 总金币: ${s.goldEarned}`,
        ].join('\n');

        GameState.deleteSave();
        GameState.isGameActive = false;
    }
}
