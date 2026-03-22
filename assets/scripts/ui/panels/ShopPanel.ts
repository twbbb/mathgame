/**
 * ShopPanel - 商店面板
 * 🌈 暖色彩虹风格 - 温暖的卡片式商店
 */

import { Node, Label, Sprite, Color, UITransform, ScrollView, Mask } from 'cc';
import { UIFactory } from '../UIFactory';
import { ShopItem } from '../../data/GameData';
import { GameState } from '../../data/GameState';

export class ShopPanel {
    public node!: Node;
    private goldLabel!: Label;
    private itemContainer!: Node;
    private greetingLabel!: Label;
    private scrollViewNode!: Node;
    private refreshBtn!: Node;
    private refreshCostLabel!: Label;

    private onBuy: ((itemIdx: number) => void) | null = null;
    private onBargain: ((itemIdx: number) => void) | null = null;
    private onLeave: (() => void) | null = null;
    private onRefresh: (() => void) | null = null;

    private items: ShopItem[] = [];
    private discounts: number[] = [];
    private clickWrapper: ((node: Node, cb: () => void) => void) | null = null;

    private static readonly GREETINGS = [
        '"欢迎光临，勇者！"',
        '"来看看我的好货！"',
        '"今天有特价哦~"',
        '"需要什么尽管挑！"',
        '"走过路过不要错过！"',
    ];

    // 🌈 暖色彩虹风格颜色
    private static readonly CARD_BG = new Color(255, 245, 230, 255);
    private static readonly CARD_BORDER = new Color(255, 200, 150, 255);
    private static readonly GOLD_COLOR = new Color(220, 150, 30);
    private static readonly DESC_COLOR = new Color(140, 110, 80);
    private static readonly DISCOUNT_COLOR = new Color(80, 180, 100);
    private static readonly PANEL_W = 640;
    private static readonly PANEL_H = 900;
    private static readonly CARD_W = 590;
    private static readonly CARD_H = 130;
    private static readonly CARD_GAP = 10;

    public build(parent: Node): void {
        // 全屏遮罩背景（暖色半透明）
        this.node = UIFactory.mkNode('ShopPanel', parent, UIFactory.DESIGN_WIDTH, UIFactory.DESIGN_HEIGHT);
        this.node.setPosition(0, 0, 0);
        const bgSp = this.node.addComponent(Sprite);
        bgSp.type = Sprite.Type.SIMPLE;
        bgSp.sizeMode = Sprite.SizeMode.CUSTOM;
        bgSp.spriteFrame = UIFactory.whiteSF;
        bgSp.color = new Color(60, 40, 20, 180);

        // 主面板（暖米色）
        const panel = UIFactory.mkSpriteBg('ShopMain', this.node,
            ShopPanel.PANEL_W, ShopPanel.PANEL_H, new Color(255, 248, 235, 255));
        panel.setPosition(0, 0, 0);

        // 顶部彩虹装饰线
        const rainbowColors = [
            new Color(255, 100, 100), new Color(255, 160, 60), new Color(255, 210, 60),
            new Color(120, 210, 120), new Color(80, 200, 200), new Color(100, 160, 255),
            new Color(180, 130, 255),
        ];
        const rainbowBarW = ShopPanel.PANEL_W / rainbowColors.length;
        rainbowColors.forEach((c, i) => {
            const seg = UIFactory.mkSpriteBg(`ShopTopBar${i}`, panel, rainbowBarW + 1, 5, c);
            seg.setPosition(-ShopPanel.PANEL_W / 2 + rainbowBarW * i + rainbowBarW / 2, ShopPanel.PANEL_H / 2 - 2.5, 0);
        });

        // ====== Header ======
        const headerY = ShopPanel.PANEL_H / 2 - 30;

        // 商人图标
        const keeperLabel = UIFactory.mkLabel('ShopKeeper', panel, 56, '🧙‍♂️', Color.WHITE, 70, 70);
        keeperLabel.node.setPosition(0, headerY, 0);

        // 标题（暖棕色）
        const titleLabel = UIFactory.mkLabel('ShopTitle', panel, 28, '洞窟商人',
            new Color(180, 100, 40), 240, 40);
        titleLabel.node.setPosition(0, headerY - 55, 0);

        // 欢迎语
        this.greetingLabel = UIFactory.mkLabel('ShopGreeting', panel, 20, '',
            ShopPanel.DESC_COLOR, 400, 30);
        this.greetingLabel.node.setPosition(0, headerY - 85, 0);

        // 刷新按钮（暖蓝色）
        this.refreshBtn = UIFactory.mkButton('ShopRefreshBtn', panel,
            '🔄 刷新', 120, 42, new Color(100, 170, 220), 20);
        this.refreshBtn.setPosition(ShopPanel.PANEL_W / 2 - 70, headerY - 10, 0);
        
        // 刷新花费标签
        this.refreshCostLabel = UIFactory.mkLabel('RefreshCost', this.refreshBtn, 14, '',
            ShopPanel.GOLD_COLOR, 120, 18);
        this.refreshCostLabel.node.setPosition(0, -26, 0);

        // ====== 商品列表区域 ======
        const listAreaW = ShopPanel.CARD_W + 20;
        const listAreaH = ShopPanel.PANEL_H - 250;
        const listAreaY = headerY - 115 - listAreaH / 2;

        this.scrollViewNode = UIFactory.mkNode('ShopScrollView', panel, listAreaW, listAreaH);
        this.scrollViewNode.setPosition(0, listAreaY, 0);

        const mask = this.scrollViewNode.addComponent(Mask);
        mask.type = Mask.Type.GRAPHICS_RECT;

        this.itemContainer = UIFactory.mkNode('ShopContent', this.scrollViewNode, listAreaW, listAreaH);
        const containerUT = this.itemContainer.getComponent(UITransform)!;
        containerUT.anchorY = 1;
        this.itemContainer.setPosition(0, listAreaH / 2, 0);

        const sv = this.scrollViewNode.addComponent(ScrollView);
        sv.content = this.itemContainer;
        sv.vertical = true;
        sv.horizontal = false;
        sv.inertia = true;
        sv.elastic = true;
        sv.bounceDuration = 0.3;

        // ====== Footer ======
        const footerY = -ShopPanel.PANEL_H / 2 + 40;

        // 金币显示
        this.goldLabel = UIFactory.mkLabel('ShopGold', panel, 24, '',
            ShopPanel.GOLD_COLOR, 240, 36);
        this.goldLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
        this.goldLabel.node.setPosition(-ShopPanel.PANEL_W / 2 + 140, footerY, 0);

        // 离开按钮（暖橙色）
        const leaveBtn = UIFactory.mkButton('ShopLeaveBtn', panel,
            '离开商店', 170, 48, new Color(255, 130, 110), 22);
        leaveBtn.setPosition(ShopPanel.PANEL_W / 2 - 105, footerY, 0);

        // 底部彩虹装饰线
        const bottomColors = [...rainbowColors].reverse();
        bottomColors.forEach((c, i) => {
            const seg = UIFactory.mkSpriteBg(`ShopBottomBar${i}`, panel, rainbowBarW + 1, 5, c);
            seg.setPosition(-ShopPanel.PANEL_W / 2 + rainbowBarW * i + rainbowBarW / 2, -ShopPanel.PANEL_H / 2 + 2.5, 0);
        });

        this.node.active = false;
    }

    public registerButtons(clickWrapper: (node: Node, cb: () => void) => void): void {
        this.clickWrapper = clickWrapper;

        const shopMain = this.node.getChildByName('ShopMain');
        
        const refreshBtn = shopMain?.getChildByName('ShopRefreshBtn');
        if (refreshBtn) {
            clickWrapper(refreshBtn, () => {
                if (this.onRefresh) this.onRefresh();
            });
        }

        const leaveBtn = shopMain?.getChildByName('ShopLeaveBtn');
        if (leaveBtn) {
            clickWrapper(leaveBtn, () => {
                this.node.active = false;
                if (this.onLeave) this.onLeave();
            });
        }
    }

    public show(
        items: ShopItem[],
        discounts: number[],
        callbacks: {
            onBuy: (itemIdx: number) => void;
            onBargain: (itemIdx: number) => void;
            onLeave: () => void;
            onRefresh: () => void;
        }
    ): void {
        this.items = items;
        this.discounts = discounts;
        this.onBuy = callbacks.onBuy;
        this.onBargain = callbacks.onBargain;
        this.onLeave = callbacks.onLeave;
        this.onRefresh = callbacks.onRefresh;

        const greetIdx = Math.floor(Math.random() * ShopPanel.GREETINGS.length);
        this.greetingLabel.string = ShopPanel.GREETINGS[greetIdx];

        this.refresh();
        this.updateRefreshButton();
        this.node.active = true;
    }

    public refresh(): void {
        this.goldLabel.string = `💰 金币：${GameState.player.gold}`;
        this.rebuildCards();
    }

    private rebuildCards(): void {
        this.itemContainer.removeAllChildren();

        const containerUT = this.itemContainer.getComponent(UITransform)!;
        const totalH = this.items.length * (ShopPanel.CARD_H + ShopPanel.CARD_GAP) + ShopPanel.CARD_GAP;
        containerUT.setContentSize(ShopPanel.CARD_W + 20, totalH);

        let curY = -ShopPanel.CARD_GAP - ShopPanel.CARD_H / 2;

        for (let i = 0; i < this.items.length; i++) {
            const card = this.buildItemCard(i);
            this.itemContainer.addChild(card);
            card.setPosition(0, curY, 0);
            curY -= ShopPanel.CARD_H + ShopPanel.CARD_GAP;
        }

        this.itemContainer.setPosition(0, this.scrollViewNode.getComponent(UITransform)!.height / 2, 0);
    }

    private buildItemCard(index: number): Node {
        const item = this.items[index];
        const bargainCount = this.discounts[index];
        const discountRate = bargainCount > 0 ? (10 - bargainCount) / 10 : 1;
        const price = Math.floor(item.price * discountRate);
        const canAfford = GameState.player.gold >= price;
        const hasBargained = bargainCount > 0;
        const canBargainMore = bargainCount < 4;

        // 卡片边框（暖色）
        const card = UIFactory.mkNode(`Card_${index}`, null,
            ShopPanel.CARD_W, ShopPanel.CARD_H);
        const borderSp = card.addComponent(Sprite);
        borderSp.type = Sprite.Type.SIMPLE;
        borderSp.sizeMode = Sprite.SizeMode.CUSTOM;
        borderSp.spriteFrame = UIFactory.whiteSF;
        borderSp.color = ShopPanel.CARD_BORDER;

        // 卡片内部背景（暖米色）
        const inner = UIFactory.mkNode(`CardInner_${index}`, card,
            ShopPanel.CARD_W - 4, ShopPanel.CARD_H - 4);
        const innerSp = inner.addComponent(Sprite);
        innerSp.type = Sprite.Type.SIMPLE;
        innerSp.sizeMode = Sprite.SizeMode.CUSTOM;
        innerSp.spriteFrame = UIFactory.whiteSF;
        innerSp.color = ShopPanel.CARD_BG;

        // ── 左侧：物品图标 ──
        const iconLabel = UIFactory.mkLabel(`Icon_${index}`, card, 50, item.emoji,
            Color.WHITE, 65, 65);
        iconLabel.node.setPosition(-ShopPanel.CARD_W / 2 + 42, 0, 0);

        // ── 左侧：名称 + 描述 ──
        const infoX = -ShopPanel.CARD_W / 2 + 110;

        const nameLabel = UIFactory.mkLabel(`Name_${index}`, card, 24, item.name,
            new Color(100, 65, 35), 160, 34);
        nameLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
        nameLabel.overflow = Label.Overflow.CLAMP;
        nameLabel.node.setPosition(infoX + 80, 12, 0);

        const descLabel = UIFactory.mkLabel(`Desc_${index}`, card, 20, item.desc,
            ShopPanel.DESC_COLOR, 160, 30);
        descLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
        descLabel.overflow = Label.Overflow.CLAMP;
        descLabel.node.setPosition(infoX + 80, -14, 0);

        // ── 中间：当前价格 ──
        const priceX = infoX + 180;

        const priceStr = `${price}💰`;
        const priceColor = hasBargained ? ShopPanel.DISCOUNT_COLOR : ShopPanel.GOLD_COLOR;
        
        if (hasBargained) {
            const priceLabel = UIFactory.mkLabel(`Price_${index}`, card, 22, priceStr,
                priceColor, 100, 30);
            priceLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
            priceLabel.node.setPosition(priceX, 12, 0);
            
            const discount = 10 - bargainCount;
            const discountText = `原价${item.price}💰，${discount}折`;
            const origLabel = UIFactory.mkLabel(`Orig_${index}`, card, 18,
                discountText, new Color(180, 150, 120), 140, 26);
            origLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
            origLabel.node.setPosition(priceX, -14, 0);
        } else {
            const priceLabel = UIFactory.mkLabel(`Price_${index}`, card, 26, priceStr,
                priceColor, 120, 35);
            priceLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            priceLabel.node.setPosition(priceX, 0, 0);
        }

        // ── 右侧：操作按钮 ──
        const btnAreaX = ShopPanel.CARD_W / 2 - 100;

        // 砍价按钮（暖黄色）
        if (canBargainMore) {
            const bargainBtn = UIFactory.mkButton(`Bargain_${index}`, card,
                '砍价', 80, 40, new Color(220, 170, 50), 20);
            bargainBtn.setPosition(btnAreaX - 45, 0, 0);

            if (this.clickWrapper) {
                const idx = index;
                this.clickWrapper(bargainBtn, () => {
                    if (this.onBargain) this.onBargain(idx);
                });
            }
        }

        // 购买按钮（暖绿色 / 灰色）
        const buyBtnColor = canAfford ? new Color(120, 200, 130) : new Color(180, 170, 160);
        const buyBtn = UIFactory.mkButton(`Buy_${index}`, card,
            '购买', 80, 40, buyBtnColor, 20);
        buyBtn.setPosition(btnAreaX + 45, 0, 0);

        if (this.clickWrapper) {
            const idx = index;
            this.clickWrapper(buyBtn, () => {
                if (this.onBuy) this.onBuy(idx);
            });
        }

        return card;
    }

    public static getRefreshCost(refreshCount: number): number {
        if (refreshCount === 0) return 5;
        if (refreshCount === 1) return 10;
        return 20;
    }

    public updateRefreshButton(): void {
        const refreshCount = GameState.player.shopRefreshCount;
        const cost = ShopPanel.getRefreshCost(refreshCount);
        const canAfford = GameState.player.gold >= cost;

        this.refreshCostLabel.string = `花费${cost}💰`;

        const btnSprite = this.refreshBtn.getComponent(Sprite);
        if (btnSprite) {
            btnSprite.color = canAfford ? new Color(100, 170, 220) : new Color(180, 170, 160);
        }
    }
}
