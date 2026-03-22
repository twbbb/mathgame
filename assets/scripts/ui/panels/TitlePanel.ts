/**
 * TitlePanel - 数学迷宫 标题界面
 * 🌈 暖色彩虹风格 - 明亮、温暖、充满活力
 */

import { Node, Color, Label, UIOpacity, tween, Vec3 } from 'cc';
import { UIFactory } from '../UIFactory';

/** 🌈 暖色彩虹配色 */
const RAINBOW = {
    /** 温暖奶油背景 */
    bg: new Color(255, 248, 235),
    /** 彩虹红 - 热情活力 */
    red: new Color(255, 100, 100),
    /** 彩虹橙 - 温暖阳光 */
    orange: new Color(255, 160, 60),
    /** 彩虹黄 - 明亮欢快 */
    yellow: new Color(255, 210, 60),
    /** 彩虹绿 - 生机盎然 */
    green: new Color(120, 210, 120),
    /** 彩虹青 - 清新自然 */
    cyan: new Color(80, 200, 200),
    /** 彩虹蓝 - 天空蔚蓝 */
    blue: new Color(100, 160, 255),
    /** 彩虹紫 - 梦幻神秘 */
    purple: new Color(180, 130, 255),
    /** 暖粉 - 甜蜜可爱 */
    pink: new Color(255, 150, 180),
    /** 暖金 - 高光点缀 */
    gold: new Color(255, 200, 50),
    /** 珊瑚色 - 温柔活泼 */
    coral: new Color(255, 130, 110),
    /** 薄荷绿 */
    mint: new Color(150, 230, 180),
    /** 蜜桃色 */
    peach: new Color(255, 190, 150),
};

export class TitlePanel {
    public node!: Node;
    public startBtn!: Node;
    public continueBtn!: Node;

    public build(parent: Node): void {
        this.node = UIFactory.mkPanel('TitlePanel', parent, RAINBOW.bg);

        // ========== 装饰背景 ==========
        this.buildDecoBackground();

        // ========== 顶部彩虹区域 ==========
        this.buildCastleArea();

        // ========== 标题文字 ==========
        this.buildTitleArea();

        // ========== 按钮区域 ==========
        this.buildButtons();

        // ========== 底部装饰 ==========
        this.buildFooter();
    }

    // ======================== 装饰背景 ========================

    private buildDecoBackground(): void {
        // 四角暖色柔和色块（彩虹暖色调）
        const corners: { x: number; y: number; w: number; h: number; color: Color; opacity: number }[] = [
            { x: -220, y: 480, w: 400, h: 400, color: RAINBOW.peach, opacity: 55 },
            { x: 220, y: 480, w: 400, h: 400, color: RAINBOW.yellow, opacity: 45 },
            { x: -220, y: -400, w: 400, h: 400, color: RAINBOW.mint, opacity: 45 },
            { x: 220, y: -400, w: 400, h: 400, color: RAINBOW.pink, opacity: 50 },
        ];

        corners.forEach((c, i) => {
            const bg = UIFactory.mkSpriteBg(`CornerBg${i}`, this.node, c.w, c.h, c.color);
            bg.setPosition(c.x, c.y, 0);
            const op = bg.addComponent(UIOpacity);
            op.opacity = c.opacity;
            tween(op)
                .to(3.5 + i * 0.6, { opacity: c.opacity + 25 }, { easing: 'sineInOut' })
                .to(3.5 + i * 0.6, { opacity: c.opacity - 10 }, { easing: 'sineInOut' })
                .union()
                .repeatForever()
                .start();
        });

        // 散布彩虹主题装饰符号（🌟 ⭐ 🌈 ☀ 🎈 等温暖元素）
        const decorItems: { text: string; x: number; y: number; size: number; color: Color; opacity: number }[] = [
            { text: '🌟', x: -280, y: 530, size: 30, color: RAINBOW.gold, opacity: 70 },
            { text: '⭐', x: 260, y: 550, size: 28, color: RAINBOW.yellow, opacity: 65 },
            { text: '🌈', x: 300, y: 480, size: 26, color: RAINBOW.orange, opacity: 60 },
            { text: '☀', x: -300, y: 440, size: 28, color: RAINBOW.gold, opacity: 60 },
            { text: '🎈', x: -250, y: -430, size: 24, color: RAINBOW.red, opacity: 55 },
            { text: '💫', x: 280, y: -400, size: 26, color: RAINBOW.yellow, opacity: 55 },
            { text: '🎀', x: -290, y: -370, size: 22, color: RAINBOW.pink, opacity: 50 },
            { text: '🦋', x: 310, y: -450, size: 22, color: RAINBOW.purple, opacity: 50 },
            { text: '🍀', x: -260, y: -490, size: 24, color: RAINBOW.green, opacity: 55 },
            { text: '🌸', x: 240, y: -480, size: 24, color: RAINBOW.coral, opacity: 50 },
            { text: '✨', x: -180, y: 560, size: 20, color: RAINBOW.gold, opacity: 60 },
            { text: '🎵', x: 180, y: -360, size: 20, color: RAINBOW.orange, opacity: 50 },
        ];

        decorItems.forEach((item, i) => {
            const label = UIFactory.mkLabel(`Decor${i}`, this.node, item.size, item.text, item.color, 50, 50);
            label.node.setPosition(item.x, item.y, 0);
            const op = label.node.addComponent(UIOpacity);
            op.opacity = item.opacity;
            const floatY = 6 + (i % 3) * 3;
            const duration = 3.0 + (i % 4) * 0.8;
            tween(label.node)
                .to(duration, { position: new Vec3(item.x, item.y + floatY, 0) }, { easing: 'sineInOut' })
                .to(duration, { position: new Vec3(item.x, item.y - floatY, 0) }, { easing: 'sineInOut' })
                .union()
                .repeatForever()
                .start();
        });
    }

    // ======================== 城堡区域 ========================

    private buildCastleArea(): void {
        // 顶部彩虹装饰条（七色彩虹 🌈）
        const topBarColors = [
            RAINBOW.red,
            RAINBOW.orange,
            RAINBOW.yellow,
            RAINBOW.green,
            RAINBOW.cyan,
            RAINBOW.blue,
            RAINBOW.purple,
        ];
        const barW = 720 / topBarColors.length;
        topBarColors.forEach((c, i) => {
            const seg = UIFactory.mkSpriteBg(`TopBar${i}`, this.node, barW + 1, 8, c);
            seg.setPosition(-360 + barW * i + barW / 2, 637, 0);
        });

        // 城堡 Emoji 大图标
        const castleLabel = UIFactory.mkLabel('Castle', this.node, 90, '🏰', Color.WHITE, 140, 140);
        castleLabel.node.setPosition(0, 380, 0);
        castleLabel.overflow = Label.Overflow.NONE;

        // 城堡浮动动画
        tween(castleLabel.node)
            .to(2.5, { position: new Vec3(0, 392, 0) }, { easing: 'sineInOut' })
            .to(2.5, { position: new Vec3(0, 368, 0) }, { easing: 'sineInOut' })
            .union()
            .repeatForever()
            .start();

        // 城堡下方光晕（暖金色半透明）
        const glow = UIFactory.mkSpriteBg('CastleGlow', this.node, 220, 30, RAINBOW.gold);
        glow.setPosition(0, 305, 0);
        const glowOp = glow.addComponent(UIOpacity);
        glowOp.opacity = 50;
        tween(glowOp)
            .to(2.0, { opacity: 80 }, { easing: 'sineInOut' })
            .to(2.0, { opacity: 35 }, { easing: 'sineInOut' })
            .union()
            .repeatForever()
            .start();

        // 城堡两侧彩虹小星星
        const starPositions = [
            { x: -80, y: 340, size: 18, color: RAINBOW.red },
            { x: 80, y: 340, size: 18, color: RAINBOW.orange },
            { x: -120, y: 370, size: 14, color: RAINBOW.yellow },
            { x: 120, y: 370, size: 14, color: RAINBOW.green },
            { x: -60, y: 410, size: 12, color: RAINBOW.pink },
            { x: 60, y: 410, size: 12, color: RAINBOW.purple },
        ];
        starPositions.forEach((s, i) => {
            const star = UIFactory.mkLabel(`CastleStar${i}`, this.node, s.size, '✦', s.color, 30, 30);
            star.node.setPosition(s.x, s.y, 0);
            const starOp = star.node.addComponent(UIOpacity);
            starOp.opacity = 120;
            tween(starOp)
                .delay(i * 0.3)
                .to(1.5, { opacity: 220 }, { easing: 'sineInOut' })
                .to(1.5, { opacity: 80 }, { easing: 'sineInOut' })
                .union()
                .repeatForever()
                .start();
        });
    }

    // ======================== 标题文字 ========================

    private buildTitleArea(): void {
        // 主标题 - 暖色深橙棕
        const titleLabel = UIFactory.mkLabel('GameTitle', this.node, 52, '数学迷宫', new Color(200, 80, 50), 600, 76);
        titleLabel.node.setPosition(0, 260, 0);
        titleLabel.overflow = Label.Overflow.NONE;

        // 副标题 - 暖色调
        const subLabel = UIFactory.mkLabel('SubTitle', this.node, 24, '用数学智慧穿越迷宫，击败魔王！', new Color(180, 120, 80), 600, 40);
        subLabel.node.setPosition(0, 205, 0);

        // 核心描述 - 让数学变成一场精彩冒险！
        const descLabel = UIFactory.mkLabel('CoreDesc', this.node, 22, '让数学变成一场精彩冒险！', new Color(220, 100, 60), 600, 36);
        descLabel.node.setPosition(0, 165, 0);
        descLabel.overflow = Label.Overflow.NONE;

        // 描述标语 - ✨ 边玩边学 · 快乐成长 · 挑战无限 ✨
        const sloganLabel = UIFactory.mkLabel('Slogan', this.node, 18, '✨ 边玩边学 · 快乐成长 · 挑战无限 ✨', new Color(240, 160, 60), 600, 30);
        sloganLabel.node.setPosition(0, 130, 0);
        sloganLabel.overflow = Label.Overflow.NONE;
        // 标语闪烁动画
        const sloganOp = sloganLabel.node.addComponent(UIOpacity);
        sloganOp.opacity = 200;
        tween(sloganOp)
            .to(2.0, { opacity: 255 }, { easing: 'sineInOut' })
            .to(2.0, { opacity: 160 }, { easing: 'sineInOut' })
            .union()
            .repeatForever()
            .start();

        // 彩虹装饰分割线（七色渐变段）
        const dividerColors = [RAINBOW.red, RAINBOW.orange, RAINBOW.yellow, RAINBOW.green, RAINBOW.blue, RAINBOW.purple];
        const segW = 320 / dividerColors.length;
        dividerColors.forEach((c, i) => {
            const seg = UIFactory.mkSpriteBg(`DivSeg${i}`, this.node, segW + 1, 4, c);
            seg.setPosition(-160 + segW * i + segW / 2, 100, 0);
            const segOp = seg.addComponent(UIOpacity);
            segOp.opacity = 160;
            tween(segOp)
                .delay(i * 0.2)
                .to(2.0, { opacity: 255 }, { easing: 'sineInOut' })
                .to(2.0, { opacity: 120 }, { easing: 'sineInOut' })
                .union()
                .repeatForever()
                .start();
        });

        // 氛围提示文字 - 暖色
        const hintLabel = UIFactory.mkLabel('AdventureHint', this.node, 20, '🗡️ 准备好了吗？冒险即将开始...', new Color(200, 150, 100), 600, 32);
        hintLabel.node.setPosition(0, 60, 0);
        const hintOp = hintLabel.node.addComponent(UIOpacity);
        hintOp.opacity = 200;
        tween(hintOp)
            .to(2.0, { opacity: 255 }, { easing: 'sineInOut' })
            .to(2.0, { opacity: 140 }, { easing: 'sineInOut' })
            .union()
            .repeatForever()
            .start();
    }

    // ======================== 按钮区域 ========================

    private buildButtons(): void {
        // 开始冒险按钮 - 暖橙红色主按钮
        this.startBtn = UIFactory.mkButton('StartBtn', this.node, '⚔️ 开始冒险', 340, 70, RAINBOW.coral, 32);
        this.startBtn.setPosition(0, 10, 0);

        // 按钮呼吸动画
        tween(this.startBtn)
            .to(1.5, { scale: new Vec3(1.03, 1.03, 1) }, { easing: 'sineInOut' })
            .to(1.5, { scale: new Vec3(1.0, 1.0, 1) }, { easing: 'sineInOut' })
            .union()
            .repeatForever()
            .start();

        // 继续冒险按钮 - 暖橙色次级按钮
        this.continueBtn = UIFactory.mkButton('ContinueBtn', this.node, '📖 继续冒险', 340, 70, RAINBOW.orange, 32);
        this.continueBtn.setPosition(0, -80, 0);
    }

    // ======================== 底部装饰 ========================

    private buildFooter(): void {
        // 底部彩虹装饰条（与顶部呼应，反序排列）
        const bottomBarColors = [
            RAINBOW.purple,
            RAINBOW.blue,
            RAINBOW.cyan,
            RAINBOW.green,
            RAINBOW.yellow,
            RAINBOW.orange,
            RAINBOW.red,
        ];
        const barW = 720 / bottomBarColors.length;
        bottomBarColors.forEach((c, i) => {
            const seg = UIFactory.mkSpriteBg(`BottomBar${i}`, this.node, barW + 1, 8, c);
            seg.setPosition(-360 + barW * i + barW / 2, -637, 0);
        });

        // 底部暖色小装饰（小花朵、小心心）
        const footerDecos: { text: string; x: number; y: number; size: number; color: Color }[] = [
            { text: '🌻', x: -280, y: -580, size: 18, color: RAINBOW.yellow },
            { text: '❤', x: -180, y: -600, size: 16, color: RAINBOW.red },
            { text: '🌷', x: -80, y: -585, size: 18, color: RAINBOW.pink },
            { text: '💛', x: 20, y: -600, size: 16, color: RAINBOW.yellow },
            { text: '🌼', x: 120, y: -580, size: 18, color: RAINBOW.orange },
            { text: '💜', x: 220, y: -600, size: 16, color: RAINBOW.purple },
            { text: '🌺', x: 300, y: -585, size: 18, color: RAINBOW.coral },
        ];
        footerDecos.forEach((d, i) => {
            const label = UIFactory.mkLabel(`FooterDeco${i}`, this.node, d.size, d.text, d.color, 30, 30);
            label.node.setPosition(d.x, d.y, 0);
            const op = label.node.addComponent(UIOpacity);
            op.opacity = 120;
            tween(op)
                .delay(i * 0.25)
                .to(2.5, { opacity: 200 }, { easing: 'sineInOut' })
                .to(2.5, { opacity: 90 }, { easing: 'sineInOut' })
                .union()
                .repeatForever()
                .start();
        });
    }
}
