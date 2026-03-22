/**
 * HUD - 顶部状态栏组件
 * 包含：HP/ATK/DEF/层数/等级/金币/钥匙 + 小地图 + 设置按钮
 */

import { Node, Label, Sprite, Color, Button, UITransform } from 'cc';
import { UIFactory } from '../UIFactory';
import { COLORS } from '../Colors';
import { GameState } from '../../data/GameState';
import { LevelExpTable } from '../../data/GameData';
import { EventManager, GameEvents } from '../../core/EventManager';
import { SoundManager } from '../../systems/SoundManager';

export class HUD {
    // 状态标签 — 上行
    public floorLabel!: Label;
    public levelLabel!: Label;
    public hpLabel!: Label;
    public atkLabel!: Label;
    public defLabel!: Label;
    public visionLabel!: Label;
    // 状态标签 — 下行
    public goldLabel!: Label;
    public keyLabel!: Label;
    public diamondLabel!: Label;
    public eyeLabel!: Label;
    public shieldLabel!: Label;

    // 小地图
    public minimapNode!: Node;
    public settingsBtn!: Node;

    // 设置面板
    public settingsPanel!: Node;

    /** 小地图展开浮层 */
    public minimapExpandedNode!: Node;
    public minimapExpandedContent!: Node;

    private readonly MINIMAP_SMALL_SIZE: number = 80;
    private readonly MINIMAP_EXPANDED_SIZE: number = 400;

    public get minimapSmallSize(): number { return this.MINIMAP_SMALL_SIZE; }
    public get minimapExpandedSize(): number { return this.MINIMAP_EXPANDED_SIZE; }

    /** 构建顶栏 UI，返回包含摇杆的面板 */
    public build(mapPanel: Node): void {
        const W = UIFactory.DESIGN_WIDTH;
        const H = UIFactory.DESIGN_HEIGHT;
        const topBarHeight = 90;
        const whiteSF = UIFactory.whiteSF;

        // === 上层 Tab 区域 === 贴紧画布最顶部
        const topBar = UIFactory.mkNode('TopBar', mapPanel, W, topBarHeight);
        topBar.setPosition(0, H / 2 - topBarHeight / 2, 0);
        const topBarSp = topBar.addComponent(Sprite);
        topBarSp.type = Sprite.Type.SIMPLE;
        topBarSp.sizeMode = Sprite.SizeMode.CUSTOM;
        topBarSp.spriteFrame = whiteSF;
        topBarSp.color = new Color(255, 245, 225, 240);  // 暖奶油色半透明背景

        // 顶部彩虹装饰条（七色）
        const rainbowBarColors = [
            new Color(255, 100, 100), new Color(255, 160, 60), new Color(255, 210, 60),
            new Color(120, 210, 120), new Color(80, 200, 200), new Color(100, 160, 255),
            new Color(180, 130, 255),
        ];
        const rbBarW = W / rainbowBarColors.length;
        rainbowBarColors.forEach((c, i) => {
            const seg = UIFactory.mkSpriteBg(`HudTopBar${i}`, topBar, rbBarW + 1, 3, c);
            seg.setPosition(-W / 2 + rbBarW * i + rbBarW / 2, topBarHeight / 2 - 1.5, 0);
        });

        // 底线装饰（暖蜜桃色）
        const topBarLine = UIFactory.mkNode('TopBarLine', topBar, W, 2);
        topBarLine.setPosition(0, -topBarHeight / 2 + 1, 0);
        const topBarLineSp = topBarLine.addComponent(Sprite);
        topBarLineSp.type = Sprite.Type.SIMPLE;
        topBarLineSp.sizeMode = Sprite.SizeMode.CUSTOM;
        topBarLineSp.spriteFrame = whiteSF;
        topBarLineSp.color = new Color(255, 200, 150, 150);  // 暖蜜桃色底线

        // ========== 状态栏新布局 ==========
        // 布局(从左到右)：楼层 | 小地图 | 上行(等级/血量/攻击/防御/视野) 设置 | 下行(金钱/钥匙/钻石/真实之眼/护盾)

        // --- 最左侧：楼层（跨两行居中） ---
        const floorLbl = UIFactory.mkLabel('FloorLabel', topBar, 24, '', new Color(180, 100, 50), 80, topBarHeight);
        floorLbl.node.setPosition(-W / 2 + 45, 0, 0);
        floorLbl.horizontalAlign = Label.HorizontalAlign.CENTER;
        floorLbl.verticalAlign = Label.VerticalAlign.CENTER;
        floorLbl.overflow = Label.Overflow.SHRINK;

        // --- 小地图（跨两行居中） ---
        const mmSize = this.MINIMAP_SMALL_SIZE;
        this.minimapNode = UIFactory.mkNode('Minimap', topBar, mmSize, mmSize);
        this.minimapNode.setPosition(-W / 2 + 130, 0, 0);
        const mmBgSp = this.minimapNode.addComponent(Sprite);
        mmBgSp.type = Sprite.Type.SIMPLE;
        mmBgSp.sizeMode = Sprite.SizeMode.CUSTOM;
        mmBgSp.spriteFrame = whiteSF;
        mmBgSp.color = new Color(140, 100, 75, 200);  // 暖棕色小地图背景

        // --- 状态标签区域（小地图右边到设置按钮左边） ---
        const statusLeft = -W / 2 + 180;   // 小地图右边起始
        const statusRight = W / 2 - 50;    // 设置按钮左边
        const rowY = 20;   // 上行 Y
        const row2Y = -20; // 下行 Y

        // === 上行：等级、血量、攻击、防御、视野 ===
        const topLabels: { name: string; xOff: number; w: number }[] = [
            { name: 'LevelLabel', xOff: 0,   w: 100 },
            { name: 'HpLabel',    xOff: 100, w: 120 },
            { name: 'AtkLabel',   xOff: 220, w: 90 },
            { name: 'DefLabel',   xOff: 310, w: 90 },
            { name: 'VisionLabel',xOff: 400, w: 90 },
        ];
        for (const tl of topLabels) {
            const l = UIFactory.mkLabel(tl.name, topBar, 20, '', new Color(140, 90, 50), tl.w, 32);
            l.node.setPosition(statusLeft + tl.xOff + tl.w / 2, rowY, 0);
            l.horizontalAlign = Label.HorizontalAlign.LEFT;
        }

        // === 下行：金钱、钥匙、传送石 固定显示 + 真实之眼、护盾 有了才显示 ===
        const botLabels: { name: string; xOff: number; w: number }[] = [
            { name: 'GoldLabel',   xOff: 0,   w: 90 },
            { name: 'KeyLabel',    xOff: 90,  w: 80 },
            { name: 'DiamondLabel',xOff: 170, w: 80 },
            { name: 'EyeLabel',    xOff: 250, w: 90 },
            { name: 'ShieldLabel', xOff: 340, w: 80 },
        ];
        for (const bl of botLabels) {
            const l = UIFactory.mkLabel(bl.name, topBar, 20, '', new Color(140, 90, 50), bl.w, 32);
            l.node.setPosition(statusLeft + bl.xOff + bl.w / 2, row2Y, 0);
            l.horizontalAlign = Label.HorizontalAlign.LEFT;
        }
        // 真实之眼和护盾默认隐藏
        topBar.getChildByName('EyeLabel')!.active = false;
        topBar.getChildByName('ShieldLabel')!.active = false;

        // --- 最右侧：设置按钮（跨两行居中） ---
        this.settingsBtn = UIFactory.mkNode('SettingsBtn', topBar, 36, 36);
        this.settingsBtn.setPosition(W / 2 - 28, 0, 0);
        const settBtnSp = this.settingsBtn.addComponent(Sprite);
        settBtnSp.type = Sprite.Type.SIMPLE;
        settBtnSp.sizeMode = Sprite.SizeMode.CUSTOM;
        settBtnSp.spriteFrame = whiteSF;
        settBtnSp.color = new Color(255, 180, 140, 200);  // 暖蜜桃色设置按钮
        this.settingsBtn.addComponent(Button);
        const settIconLabel = UIFactory.mkLabel('SettIcon', this.settingsBtn, 22, '⚙️', new Color(140, 80, 40), 36, 36);
        settIconLabel.overflow = Label.Overflow.SHRINK;
        settIconLabel.node.setPosition(0, 0, 0);

        // --- 获取标签引用 ---
        this.floorLabel   = topBar.getChildByName('FloorLabel')!.getComponent(Label)!;
        this.levelLabel   = topBar.getChildByName('LevelLabel')!.getComponent(Label)!;
        this.hpLabel      = topBar.getChildByName('HpLabel')!.getComponent(Label)!;
        this.atkLabel     = topBar.getChildByName('AtkLabel')!.getComponent(Label)!;
        this.defLabel     = topBar.getChildByName('DefLabel')!.getComponent(Label)!;
        this.visionLabel  = topBar.getChildByName('VisionLabel')!.getComponent(Label)!;
        this.goldLabel    = topBar.getChildByName('GoldLabel')!.getComponent(Label)!;
        this.keyLabel     = topBar.getChildByName('KeyLabel')!.getComponent(Label)!;
        this.diamondLabel = topBar.getChildByName('DiamondLabel')!.getComponent(Label)!;
        this.eyeLabel     = topBar.getChildByName('EyeLabel')!.getComponent(Label)!;
        this.shieldLabel  = topBar.getChildByName('ShieldLabel')!.getComponent(Label)!;

        // --- 状态标签点击描述 ---
        this.initHudClicks();

        // === 展开的大地图浮层 ===
        this.minimapExpandedNode = UIFactory.mkNode('MinimapExpanded', mapPanel, W, H);
        this.minimapExpandedNode.setPosition(0, 0, 0);
        const expandBgSp = this.minimapExpandedNode.addComponent(Sprite);
        expandBgSp.type = Sprite.Type.SIMPLE;
        expandBgSp.sizeMode = Sprite.SizeMode.CUSTOM;
        expandBgSp.spriteFrame = whiteSF;
        expandBgSp.color = new Color(80, 55, 35, 180);  // 暖深棕色半透明遮罩

        const expandSize = this.MINIMAP_EXPANDED_SIZE;
        this.minimapExpandedContent = UIFactory.mkNode('MinimapExpandedContent', this.minimapExpandedNode, expandSize, expandSize);
        this.minimapExpandedContent.setPosition(0, 40, 0);
        const expandContentSp = this.minimapExpandedContent.addComponent(Sprite);
        expandContentSp.type = Sprite.Type.SIMPLE;
        expandContentSp.sizeMode = Sprite.SizeMode.CUSTOM;
        expandContentSp.spriteFrame = whiteSF;
        expandContentSp.color = new Color(100, 72, 52, 240);  // 暖深棕色地图背景

        UIFactory.mkLabel('ExpandTitle', this.minimapExpandedNode, 28, '🗺️ 迷宫地图', new Color(255, 210, 60), 400, 40)
            .node.setPosition(0, expandSize / 2 + 70, 0);
        UIFactory.mkLabel('ExpandHint', this.minimapExpandedNode, 20, '点击任意位置关闭', new Color(255, 200, 150), 300, 30)
            .node.setPosition(0, -(expandSize / 2 + 10), 0);

        this.minimapExpandedNode.active = false;

        // === 设置面板 ===
        this.settingsPanel = UIFactory.mkNode('SettingsPanel', mapPanel, 360, 320);
        this.settingsPanel.setPosition(0, 60, 0);
        const settPanelSp = this.settingsPanel.addComponent(Sprite);
        settPanelSp.type = Sprite.Type.SIMPLE;
        settPanelSp.sizeMode = Sprite.SizeMode.CUSTOM;
        settPanelSp.spriteFrame = whiteSF;
        settPanelSp.color = new Color(255, 245, 225, 245);  // 暖奶油色设置面板
        UIFactory.mkLabel('SettTitle', this.settingsPanel, 28, '⚙️ 设置', new Color(200, 100, 50), 300, 40)
            .node.setPosition(0, 120, 0);
        UIFactory.mkButton('BgmToggle', this.settingsPanel, '🎵 背景音乐 开/关', 280, 50, COLORS.BTN, 22)
            .setPosition(0, 50, 0);
        UIFactory.mkButton('SfxToggle', this.settingsPanel, '🔊 音效 开/关', 280, 50, COLORS.BTN, 22)
            .setPosition(0, -10, 0);
        UIFactory.mkButton('SaveGameBtn', this.settingsPanel, '💾 保存进度', 280, 50, new Color(120, 200, 130), 22)
            .setPosition(0, -70, 0);
        UIFactory.mkButton('CloseSettBtn', this.settingsPanel, '关闭', 280, 50, new Color(255, 180, 140), 22)
            .setPosition(0, -130, 0);
        this.settingsPanel.active = false;
    }

    /** 初始化 HUD 状态标签点击描述 */
    private initHudClicks(): void {
        const clickDescMap: { label: Label; descFn: () => string }[] = [
            {
                label: this.floorLabel,
                descFn: () => `🏰 当前第 ${GameState.player.floor} 层（共8层）`,
            },
            {
                label: this.levelLabel,
                descFn: () => {
                    const p = GameState.player;
                    const expNeeded = GameState.getExpToNextLevel();
                    return `⭐ 等级 Lv.${p.level}　经验：${p.exp} / ${expNeeded}`;
                },
            },
            {
                label: this.hpLabel,
                descFn: () => {
                    const p = GameState.player;
                    return `❤️ 生命值：${p.hp} / ${p.maxHp}　HP归零则游戏结束`;
                },
            },
            {
                label: this.atkLabel,
                descFn: () => {
                    const atk = GameState.getAtk();
                    return `⚔️ 攻击力：${atk}　战斗中每回合对怪物造成的伤害`;
                },
            },
            {
                label: this.defLabel,
                descFn: () => {
                    const def = GameState.getDef();
                    return `🛡️ 防御力：${def}　减少怪物对你的伤害`;
                },
            },
            {
                label: this.visionLabel,
                descFn: () => `🔭 视野范围：${GameState.player.visionRange} 格　可视的迷宫范围`,
            },
            {
                label: this.goldLabel,
                descFn: () => `💰 金币：${GameState.player.gold}　在商店购买装备和道具`,
            },
            {
                label: this.keyLabel,
                descFn: () => `🔑 钥匙：${GameState.player.redKeys} 把　用于打开宝箱`,
            },
            {
                label: this.diamondLabel,
                descFn: () => `🔮 传送石：${GameState.player.yellowKeys} 个　用于激活传送门`,
            },
            {
                label: this.eyeLabel,
                descFn: () => GameState.player.hasEyeOfTruth
                    ? `👁️ 真实之眼：已激活　点击怪物可查看属性`
                    : `👁️ 真实之眼：未激活`,
            },
            {
                label: this.shieldLabel,
                descFn: () => GameState.player.shieldCount > 0
                    ? `🔰 护盾：${GameState.player.shieldCount} 层　每层减免50%伤害`
                    : `🔰 护盾：无　可通过道具获得`,
            },
        ];

        for (const item of clickDescMap) {
            item.label.node.on(Node.EventType.TOUCH_END, () => {
                SoundManager.playClick();
                EventManager.emit(GameEvents.SHOW_TOAST, item.descFn());
            });
        }
    }

    public update(): void {
        const p = GameState.player;
        // 左侧楼层（跨行居中）
        if (this.floorLabel)   this.floorLabel.string = `🏰\n${p.floor}层`;
        // 上行
        if (this.levelLabel)   this.levelLabel.string = `⭐Lv.${p.level}`;
        if (this.hpLabel)      this.hpLabel.string = `❤️${p.hp}/${p.maxHp}`;
        if (this.atkLabel)     this.atkLabel.string = `⚔️${GameState.getAtk()}`;
        if (this.defLabel)     this.defLabel.string = `🛡️${GameState.getDef()}`;
        if (this.visionLabel)  this.visionLabel.string = `🔭${p.visionRange}`;
        // 下行 — 金钱/钥匙/传送石固定
        if (this.goldLabel)    this.goldLabel.string = `💰${p.gold}`;
        if (this.keyLabel)     this.keyLabel.string = `🔑${p.redKeys}`;
        if (this.diamondLabel) this.diamondLabel.string = `🔮${p.yellowKeys}`;
        // 真实之眼：有了才显示
        if (this.eyeLabel) {
            this.eyeLabel.node.active = p.hasEyeOfTruth;
            if (p.hasEyeOfTruth) this.eyeLabel.string = '👁️已开';
        }
        // 护盾：有了才显示
        if (this.shieldLabel) {
            this.shieldLabel.node.active = p.shieldCount > 0;
            if (p.shieldCount > 0) this.shieldLabel.string = `🔰${p.shieldCount}`;
        }
    }
}
