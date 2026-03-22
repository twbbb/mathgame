/**
 * BattlePanel - 战斗界面
 * 🌈 暖色彩虹风格 - 精美卡片式战斗 UI
 */

import {
    Node, Label, Sprite, Color, UITransform, Vec3, tween, Tween, UIOpacity, Component,
} from 'cc';
import { UIFactory } from '../UIFactory';
import { COLORS } from '../Colors';
import { GameState } from '../../data/GameState';
import { BattleSystem, BattleResult, BattleRound } from '../../systems/BattleSystem';
import { Monsters, Bosses, randInt } from '../../data/GameData';
import { ResourceManager } from '../../core/ResourceManager';
import { SoundManager } from '../../systems/SoundManager';
import { MapEntity } from '../../map/MapGenerator';

export class BattlePanel {
    public node!: Node;

    // 怪物区域
    private monsterName!: Label;
    private monsterImgNode!: Node;
    private monsterImgSprite!: Sprite;
    private monsterAtk!: Label;
    private monsterDef!: Label;
    private monsterHp!: Label;
    private monsterHpBar!: Node;
    private monsterHpFill!: Node;
    // 英雄区域
    private heroImgNode!: Node;
    private heroImgSprite!: Sprite;
    private heroName!: Label;
    private heroAtk!: Label;
    private heroDef!: Label;
    private playerHp!: Label;
    private playerHpBar!: Node;
    private playerHpFill!: Node;
    // 中间区域
    private roundLabel!: Label;
    private speedLabel!: Label;
    private statusLabel!: Label;

    // 战斗状态
    private battleResult: BattleResult | null = null;
    private battleRoundIndex: number = 0;
    private battleEntity: MapEntity | null = null;

    /** 所属 Component（用于 scheduleOnce） */
    private owner: Component | null = null;
    /** 战斗结束回调 */
    public onBattleEnd: ((result: BattleResult, entity: MapEntity | null) => void) | null = null;

    public build(parent: Node): void {
        this.node = UIFactory.mkPanel('BattlePanel', parent, new Color(45, 30, 60));

        const W = 720;
        const whiteSF = UIFactory.whiteSF;

        // ═══════════ 背景渐变层 ═══════════
        // 顶部暖紫渐变
        const topGrad = UIFactory.mkSpriteBg('BgTopGrad', this.node, W, 500, new Color(70, 40, 90, 120));
        topGrad.setPosition(0, 390, 0);
        // 中间战斗区暖红光晕
        const midGlow = UIFactory.mkSpriteBg('BgMidGlow', this.node, W, 300, new Color(120, 50, 40, 60));
        midGlow.setPosition(0, 80, 0);
        // 底部暖蓝渐变
        const botGrad = UIFactory.mkSpriteBg('BgBotGrad', this.node, W, 500, new Color(30, 50, 80, 120));
        botGrad.setPosition(0, -390, 0);

        // ═══════════ 顶部彩虹装饰条 ═══════════
        const rainbowColors = [
            new Color(255, 100, 100), new Color(255, 160, 60), new Color(255, 210, 60),
            new Color(120, 210, 120), new Color(80, 200, 200), new Color(100, 160, 255),
            new Color(180, 130, 255),
        ];
        const barW = W / rainbowColors.length;
        rainbowColors.forEach((c, i) => {
            const seg = UIFactory.mkSpriteBg(`BattleTopBar${i}`, this.node, barW + 1, 8, c);
            seg.setPosition(-360 + barW * i + barW / 2, 637, 0);
        });

        // ═══════════ 散落装饰粒子（星星、火花）═══════════
        const particles = [
            { emoji: '✨', x: -280, y: 550, size: 16, alpha: 80 },
            { emoji: '⭐', x: 260, y: 520, size: 14, alpha: 60 },
            { emoji: '💫', x: -300, y: 100, size: 12, alpha: 50 },
            { emoji: '✨', x: 310, y: 60, size: 14, alpha: 70 },
            { emoji: '🌟', x: -250, y: -350, size: 16, alpha: 60 },
            { emoji: '⭐', x: 280, y: -400, size: 12, alpha: 50 },
            { emoji: '✨', x: -320, y: -150, size: 10, alpha: 40 },
            { emoji: '💫', x: 330, y: 300, size: 12, alpha: 50 },
        ];
        for (const p of particles) {
            const lbl = UIFactory.mkLabel(`BgParticle`, this.node, p.size, p.emoji,
                new Color(255, 255, 255, p.alpha), 30, 30);
            lbl.node.setPosition(p.x, p.y, 0);
        }

        this.buildMonsterArea();
        this.buildMiddleArea();
        this.buildHeroArea();

        // ═══════════ 底部彩虹装饰条 ═══════════
        const bottomColors = [...rainbowColors].reverse();
        bottomColors.forEach((c, i) => {
            const seg = UIFactory.mkSpriteBg(`BattleBottomBar${i}`, this.node, barW + 1, 8, c);
            seg.setPosition(-360 + barW * i + barW / 2, -637, 0);
        });
    }

    public setOwner(owner: Component): void {
        this.owner = owner;
    }

    private buildMonsterArea(): void {
        const whiteSF = UIFactory.whiteSF;

        // ═══════════ 怪物卡片背景 ═══════════
        const cardW = 460, cardH = 380;
        // 卡片外框（暗红色发光边框）
        const cardGlow = UIFactory.mkSpriteBg('MonsterCardGlow', this.node, cardW + 6, cardH + 6,
            new Color(200, 80, 60, 60));
        cardGlow.setPosition(0, 330, 0);
        // 卡片主体（深暖棕半透明）
        const card = UIFactory.mkSpriteBg('MonsterCard', this.node, cardW, cardH,
            new Color(60, 35, 30, 200));
        card.setPosition(0, 330, 0);
        // 卡片内衬（顶部亮色）
        const cardInner = UIFactory.mkSpriteBg('MonsterCardInner', this.node, cardW - 8, 4,
            new Color(255, 130, 100, 100));
        cardInner.setPosition(0, 330 + cardH / 2 - 6, 0);

        // 怪物图片
        this.monsterImgNode = UIFactory.mkNode('MonsterImg', this.node, 160, 160);
        this.monsterImgNode.setPosition(0, 410, 0);
        this.monsterImgSprite = this.monsterImgNode.addComponent(Sprite);
        this.monsterImgSprite.type = Sprite.Type.SIMPLE;
        this.monsterImgSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        this.monsterImgSprite.spriteFrame = whiteSF;
        this.monsterImgSprite.color = new Color(0, 0, 0, 0);

        // 怪物名（亮珊瑚色，加大字号）
        this.monsterName = UIFactory.mkLabel('MonsterName', this.node, 36, '', new Color(255, 140, 110), 440, 48);
        this.monsterName.node.setPosition(0, 315, 0);
        this.monsterName.enableBold = true;

        // 属性行容器
        // 攻击力（暖橙色 + 粗体）
        this.monsterAtk = UIFactory.mkLabel('MonsterAtk', this.node, 28, '', new Color(255, 170, 100), 210, 38);
        this.monsterAtk.node.setPosition(-110, 270, 0);
        this.monsterAtk.horizontalAlign = Label.HorizontalAlign.CENTER;
        this.monsterAtk.enableBold = true;
        // 防御力（暖天蓝 + 粗体）
        this.monsterDef = UIFactory.mkLabel('MonsterDef', this.node, 28, '', new Color(130, 190, 255), 210, 38);
        this.monsterDef.node.setPosition(110, 270, 0);
        this.monsterDef.horizontalAlign = Label.HorizontalAlign.CENTER;
        this.monsterDef.enableBold = true;

        // HP 文字（暖粉色）
        this.monsterHp = UIFactory.mkLabel('MonsterHpText', this.node, 22, '', new Color(255, 180, 170), 420, 30);
        this.monsterHp.node.setPosition(0, 232, 0);

        // HP 血条 — 加粗到 26px 高度
        this.monsterHpBar = UIFactory.mkNode('MonsterHpBar', this.node, 420, 26);
        this.monsterHpBar.setPosition(0, 205, 0);
        // 血条外框
        const mBarFrame = UIFactory.mkSpriteBg('MBarFrame', this.monsterHpBar, 424, 30,
            new Color(200, 100, 80, 80));
        mBarFrame.setPosition(0, 0, 0);
        // 血条背景
        const mBg = this.monsterHpBar.addComponent(Sprite);
        mBg.type = Sprite.Type.SIMPLE; mBg.sizeMode = Sprite.SizeMode.CUSTOM;
        mBg.spriteFrame = whiteSF; mBg.color = new Color(40, 25, 20);
        // HP 填充
        this.monsterHpFill = UIFactory.mkNode('Fill', this.monsterHpBar, 420, 26);
        this.monsterHpFill.getComponent(UITransform)!.setAnchorPoint(0, 0.5);
        this.monsterHpFill.setPosition(-210, 0, 0);
        const mFill = this.monsterHpFill.addComponent(Sprite);
        mFill.type = Sprite.Type.SIMPLE; mFill.sizeMode = Sprite.SizeMode.CUSTOM;
        mFill.spriteFrame = whiteSF; mFill.color = new Color(255, 100, 80);
        // 血条高光
        const mShine = UIFactory.mkSpriteBg('MBarShine', this.monsterHpFill, 420, 8,
            new Color(255, 255, 255, 40));
        mShine.setPosition(210, 5, 0);
    }

    private buildMiddleArea(): void {
        const whiteSF = UIFactory.whiteSF;

        // ═══════════ 中间分隔带 ═══════════
        // 左右渐变线
        const lineL = UIFactory.mkSpriteBg('VsDivL', this.node, 240, 3, new Color(255, 180, 100, 80));
        lineL.setPosition(-150, 140, 0);
        const lineR = UIFactory.mkSpriteBg('VsDivR', this.node, 240, 3, new Color(255, 180, 100, 80));
        lineR.setPosition(150, 140, 0);

        // VS 圆形背景
        const vsBg = UIFactory.mkSpriteBg('VsBg', this.node, 86, 86, new Color(200, 80, 50, 160));
        vsBg.setPosition(0, 140, 0);
        const vsGlow = UIFactory.mkSpriteBg('VsGlow', this.node, 96, 96, new Color(255, 120, 60, 50));
        vsGlow.setPosition(0, 140, 0);

        // ⚔️ VS 文字
        const vsLabel = UIFactory.mkLabel('VsLabel', this.node, 50, '⚔️', Color.WHITE, 86, 86);
        vsLabel.node.setPosition(0, 140, 0);

        // 回合数（暖金色 + 粗体 + 更大）
        this.roundLabel = UIFactory.mkLabel('RoundLabel', this.node, 32, '', new Color(255, 210, 100), 500, 44);
        this.roundLabel.node.setPosition(0, 95, 0);
        this.roundLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        this.roundLabel.enableBold = true;

        // 速度标签（亮橙色）
        this.speedLabel = UIFactory.mkLabel('SpeedLabel', this.node, 24, '', new Color(255, 190, 80), 500, 34);
        this.speedLabel.node.setPosition(0, 62, 0);
        this.speedLabel.horizontalAlign = Label.HorizontalAlign.CENTER;

        // 状态文字（暖金黄 + 粗体 + 更大）
        this.statusLabel = UIFactory.mkLabel('StatusLabel', this.node, 34, '', new Color(255, 220, 100), 600, 50);
        this.statusLabel.node.setPosition(0, 25, 0);
        this.statusLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        this.statusLabel.enableBold = true;
    }

    private buildHeroArea(): void {
        const whiteSF = UIFactory.whiteSF;

        // ═══════════ 英雄卡片背景 ═══════════
        const cardW = 460, cardH = 350;
        // 卡片外框（暖蓝色发光边框）
        const cardGlow = UIFactory.mkSpriteBg('HeroCardGlow', this.node, cardW + 6, cardH + 6,
            new Color(60, 120, 200, 60));
        cardGlow.setPosition(0, -170, 0);
        // 卡片主体（深暖蓝半透明）
        const card = UIFactory.mkSpriteBg('HeroCard', this.node, cardW, cardH,
            new Color(25, 40, 65, 200));
        card.setPosition(0, -170, 0);
        // 卡片内衬（底部亮色）
        const cardInner = UIFactory.mkSpriteBg('HeroCardInner', this.node, cardW - 8, 4,
            new Color(100, 180, 255, 100));
        cardInner.setPosition(0, -170 - cardH / 2 + 6, 0);

        // 英雄 HP 血条 — 加粗到 26px
        this.playerHpBar = UIFactory.mkNode('PlayerHpBar', this.node, 420, 26);
        this.playerHpBar.setPosition(0, -50, 0);
        // 血条外框
        const pBarFrame = UIFactory.mkSpriteBg('PBarFrame', this.playerHpBar, 424, 30,
            new Color(60, 150, 100, 80));
        pBarFrame.setPosition(0, 0, 0);
        // 血条背景
        const pBg = this.playerHpBar.addComponent(Sprite);
        pBg.type = Sprite.Type.SIMPLE; pBg.sizeMode = Sprite.SizeMode.CUSTOM;
        pBg.spriteFrame = whiteSF; pBg.color = new Color(20, 35, 25);
        // 英雄 HP 填充
        this.playerHpFill = UIFactory.mkNode('Fill', this.playerHpBar, 420, 26);
        this.playerHpFill.getComponent(UITransform)!.setAnchorPoint(0, 0.5);
        this.playerHpFill.setPosition(-210, 0, 0);
        const pFill = this.playerHpFill.addComponent(Sprite);
        pFill.type = Sprite.Type.SIMPLE; pFill.sizeMode = Sprite.SizeMode.CUSTOM;
        pFill.spriteFrame = whiteSF; pFill.color = new Color(120, 200, 80);
        // 血条高光
        const pShine = UIFactory.mkSpriteBg('PBarShine', this.playerHpFill, 420, 8,
            new Color(255, 255, 255, 40));
        pShine.setPosition(210, 5, 0);

        // HP 文字（亮天蓝）
        this.playerHp = UIFactory.mkLabel('PlayerHpText', this.node, 22, '', new Color(140, 210, 255), 420, 30);
        this.playerHp.node.setPosition(0, -32, 0);

        // 攻击力（暖金色 + 粗体）
        this.heroAtk = UIFactory.mkLabel('HeroAtk', this.node, 28, '', new Color(255, 210, 90), 210, 38);
        this.heroAtk.node.setPosition(-110, -78, 0);
        this.heroAtk.horizontalAlign = Label.HorizontalAlign.CENTER;
        this.heroAtk.enableBold = true;
        // 防御力（暖天蓝 + 粗体）
        this.heroDef = UIFactory.mkLabel('HeroDef', this.node, 28, '', new Color(130, 200, 255), 210, 38);
        this.heroDef.node.setPosition(110, -78, 0);
        this.heroDef.horizontalAlign = Label.HorizontalAlign.CENTER;
        this.heroDef.enableBold = true;

        // 英雄名（亮天蓝 + 粗体）
        this.heroName = UIFactory.mkLabel('HeroName', this.node, 36, '勇者', new Color(100, 210, 255), 480, 48);
        this.heroName.node.setPosition(0, -115, 0);
        this.heroName.enableBold = true;

        // 英雄图片（更大）
        this.heroImgNode = UIFactory.mkNode('HeroImg', this.node, 160, 160);
        this.heroImgNode.setPosition(0, -220, 0);
        this.heroImgSprite = this.heroImgNode.addComponent(Sprite);
        this.heroImgSprite.type = Sprite.Type.SIMPLE;
        this.heroImgSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        this.heroImgSprite.spriteFrame = whiteSF;
        this.heroImgSprite.color = new Color(0, 0, 0, 0);
    }

    public startBattle(monsterId: string, isBoss: boolean, entity: MapEntity | null): void {
        this.battleResult = BattleSystem.simulate(monsterId, isBoss);
        this.battleRoundIndex = 0;
        this.battleEntity = entity;

        SoundManager.playBattleStart();
        if (isBoss) SoundManager.startBossBgm();
        else SoundManager.startBattleBgm();

        const md = this.battleResult.monsterData;

        // 怪物
        this.monsterName.string = md.name;
        const monsterImgKey = md.img ? `monsters/${md.img}` : null;
        const monsterSF = monsterImgKey ? ResourceManager.getImage(monsterImgKey) : null;
        if (monsterSF) {
            this.monsterImgSprite.spriteFrame = monsterSF;
            this.monsterImgSprite.color = Color.WHITE;
        }
        this.monsterImgNode.active = true;
        const imgUT = this.monsterImgNode.getComponent(UITransform);
        if (imgUT) imgUT.setContentSize(isBoss ? 180 : 160, isBoss ? 180 : 160);
        this.monsterAtk.string = `⚔️ ATK ${md.atk}`;
        this.monsterDef.string = `🛡️ DEF ${md.def}`;
        this.monsterHp.string = `HP ${md.hp} / ${md.hp}`;
        this.updateHpBar(this.monsterHpFill, 1.0, true);

        // 英雄
        this.heroName.string = '勇者';
        const heroSF = ResourceManager.getImage('monsters/hero/imperial_myrmidon');
        if (heroSF) { this.heroImgSprite.spriteFrame = heroSF; this.heroImgSprite.color = Color.WHITE; }
        this.heroAtk.string = `⚔️ ATK ${GameState.getAtk()}`;
        this.heroDef.string = `🛡️ DEF ${GameState.getDef()}`;
        this.playerHp.string = `HP ${GameState.player.hp} / ${GameState.player.maxHp}`;
        this.updateHpBar(this.playerHpFill, GameState.player.hp / GameState.player.maxHp, false);

        // 中间
        this.roundLabel.string = '';
        this.speedLabel.string = '';
        this.statusLabel.string = isBoss ? '💀 Boss战！' : '⚔️ 战斗开始！';

        // Boss 出场特效 — 怪物图片放大弹入
        if (isBoss) {
            this.monsterImgNode.setScale(0.3, 0.3, 1);
            tween(this.monsterImgNode)
                .to(0.3, { scale: new Vec3(1.15, 1.15, 1) })
                .to(0.15, { scale: new Vec3(1, 1, 1) })
                .start();
        }

        this.owner?.scheduleOnce(() => { this.playNextRound(); }, 0.6);
    }

    private updateHpBar(fillNode: Node | null, ratio: number, isMonster: boolean): void {
        if (!fillNode) return;
        const maxWidth = 420;
        const r = Math.max(0, Math.min(1, ratio));
        const ut = fillNode.getComponent(UITransform);
        if (ut) ut.setContentSize(maxWidth * r, 26);
        const sp = fillNode.getComponent(Sprite);
        if (sp) {
            if (isMonster) {
                // 怪物血条：亮红 → 暖橙 → 深红
                if (r > 0.6) sp.color = new Color(255, 100, 80);
                else if (r > 0.3) sp.color = new Color(255, 180, 60);
                else sp.color = new Color(220, 50, 40);
            } else {
                // 英雄血条：亮绿 → 暖黄 → 橙红
                if (r > 0.6) sp.color = new Color(120, 210, 80);
                else if (r > 0.3) sp.color = new Color(250, 210, 50);
                else sp.color = new Color(255, 100, 70);
            }
        }
    }

    private playNextRound(): void {
        if (!this.battleResult) return;
        if (this.battleRoundIndex >= this.battleResult.rounds.length) {
            this.onBattleFinish();
            return;
        }

        const round = this.battleResult.rounds[this.battleRoundIndex];
        this.battleRoundIndex++;
        const md = this.battleResult.monsterData;

        this.roundLabel.string = `第 ${round.round} 回合`;
        this.monsterHp.string = `HP ${round.monsterHpLeft} / ${md.hp}`;
        this.playerHp.string = `HP ${round.playerHpLeft} / ${GameState.player.maxHp}`;
        this.updateHpBar(this.monsterHpFill, round.monsterHpLeft / md.hp, true);
        this.updateHpBar(this.playerHpFill, round.playerHpLeft / GameState.player.maxHp, false);

        if (round.monsterDefeated) this.statusLabel.string = `🎉 ${md.name} 被击败了！`;
        else if (round.playerDefeated) this.statusLabel.string = `💀 勇者倒下了...`;
        else if (round.isChargeAttack) this.statusLabel.string = `💥 蓄力攻击！`;
        else if (round.shieldBlocked) this.statusLabel.string = `🛡️ 护盾减免！`;
        else this.statusLabel.string = '';

        // 怪物抖动
        SoundManager.playPlayerAttack();
        this.shakeNode(this.monsterImgNode);
        this.showDamageNumber(this.monsterHpBar, `-${round.playerDamage}`, 'damage');

        // 英雄受击
        if (!round.monsterDefeated) {
            this.owner?.scheduleOnce(() => {
                if (round.shieldBlocked) SoundManager.playShieldBlock();
                else SoundManager.playEnemyAttack();
                this.shakeNode(this.heroImgNode);
                if (round.monsterDamage > 0) {
                    this.showDamageNumber(this.playerHpBar, `-${round.monsterDamage}`,
                        round.isChargeAttack ? 'critical' : (round.shieldBlocked ? 'block' : 'damage'));
                }
            }, 0.18);
        }

        // 自动加速
        const baseDelay = 0.8;
        let speed = 1;
        if (round.round > 3) {
            const doublings = Math.floor((round.round - 3) / 3) + 1;
            speed = Math.min(10, Math.pow(2, doublings));
        }
        this.speedLabel.string = speed > 1 ? `⚡ ${speed}倍速` : '';
        this.owner?.scheduleOnce(() => { this.playNextRound(); }, baseDelay / speed);
    }

    private shakeNode(node: Node | null): void {
        if (!node) return;
        const bp = node.position.clone();
        Tween.stopAllByTarget(node);
        tween(node)
            .to(0.03, { position: new Vec3(bp.x + 8, bp.y + 3, 0) })
            .to(0.03, { position: new Vec3(bp.x - 8, bp.y - 2, 0) })
            .to(0.03, { position: new Vec3(bp.x + 5, bp.y + 1, 0) })
            .to(0.03, { position: new Vec3(bp.x - 3, bp.y, 0) })
            .to(0.03, { position: new Vec3(bp.x, bp.y, 0) })
            .start();
    }

    private showDamageNumber(targetNode: Node | null, text: string, type: string): void {
        if (!targetNode || !targetNode.parent) return;
        const parent = targetNode.parent;
        const colors: Record<string, Color> = {
            damage: new Color(255, 130, 80),
            critical: new Color(255, 60, 40),
            block: new Color(120, 190, 255),
            heal: new Color(100, 240, 80),
        };
        const sizes: Record<string, number> = { damage: 36, critical: 48, block: 30, heal: 36 };

        const floatNode = new Node('dmgFloat');
        parent.addChild(floatNode);
        floatNode.addComponent(UITransform).setContentSize(200, 50);
        const floatLabel = floatNode.addComponent(Label);
        floatLabel.string = text;
        floatLabel.fontSize = sizes[type] || 28;
        floatLabel.lineHeight = (sizes[type] || 28) + 8;
        floatLabel.color = colors[type] || colors.damage;
        floatLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        floatLabel.enableBold = true;

        const opacity = floatNode.addComponent(UIOpacity);
        const worldPos = targetNode.worldPosition;
        floatNode.setWorldPosition(new Vec3(worldPos.x + randInt(-40, 40), worldPos.y + 25, 0));

        // 更大的弹跳效果
        tween(floatNode).parallel(
            tween().to(0.6, { position: new Vec3(floatNode.position.x, floatNode.position.y + 90, 0) }),
            tween()
                .to(0.1, { scale: new Vec3(1.6, 1.6, 1) })
                .to(0.15, { scale: new Vec3(0.9, 0.9, 1) })
                .to(0.1, { scale: new Vec3(1.1, 1.1, 1) })
                .to(0.25, { scale: new Vec3(0.8, 0.8, 1) }),
        ).start();
        tween(opacity).delay(0.5).to(0.5, { opacity: 0 }).call(() => { floatNode.destroy(); }).start();
    }

    private onBattleFinish(): void {
        if (!this.battleResult) return;
        BattleSystem.applyResult(this.battleResult);
        SoundManager.stopBgm();
        this.onBattleEnd?.(this.battleResult, this.battleEntity);
    }
}
