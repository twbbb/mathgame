/**
 * GameManager - 游戏主控制器（重构版）
 * 只负责流程调度与模块协调，不包含具体 UI 构建或业务逻辑
 */

import {
    _decorator, Component, Node,
    input, Input, EventKeyboard, KeyCode, Button,
} from 'cc';
const { ccclass } = _decorator;

import { GameState } from '../data/GameState';
import {
    Difficulty, Monsters, Bosses, Items, Equipments,
    randInt, getChestLoot, weightedRandom,
    getShopItems, ShopItem,
} from '../data/GameData';
import { MathEngine, MathQuestion } from '../data/MathEngine';
import { MapGenerator, MapData, CellType, MapEntity } from '../map/MapGenerator';
import { BattleSystem, BattleResult } from '../systems/BattleSystem';
import { getBossStoryKey } from '../systems/StorySystem';
import { EventManager, GameEvents } from './EventManager';
import { SoundManager } from '../systems/SoundManager';
import { ResourceManager } from './ResourceManager';

// UI 模块
import { UIFactory } from '../ui/UIFactory';
import { COLORS } from '../ui/Colors';
import { TitlePanel } from '../ui/panels/TitlePanel';
import { DifficultyPanel } from '../ui/panels/DifficultyPanel';
import { BattlePanel } from '../ui/panels/BattlePanel';
import { StoryPanel } from '../ui/panels/StoryPanel';
import { GameOverPanel } from '../ui/panels/GameOverPanel';
import { QuestionPanel } from '../ui/panels/QuestionPanel';
import { Toast } from '../ui/components/Toast';
import { ModalDialog } from '../ui/components/ModalDialog';
import { HUD } from '../ui/components/HUD';
import { Joystick } from '../ui/components/Joystick';
import { ShopPanel } from '../ui/panels/ShopPanel';
import { MapRenderer } from '../map/MapRenderer';

@ccclass('GameManager')
export class GameManager extends Component {
    // ========== 内部状态 ==========
    private mapData: MapData | null = null;
    private isMoving: boolean = false;
    private minimapExpanded: boolean = false;

    // 商店
    private currentShopItems: ShopItem[] = [];
    private shopDiscounts: number[] = [];

    // ========== UI 模块实例 ==========
    private titlePanel = new TitlePanel();
    private difficultyPanel = new DifficultyPanel();
    private battlePanelUI = new BattlePanel();
    private storyPanel = new StoryPanel();
    private gameOverPanel = new GameOverPanel();
    private questionPanel = new QuestionPanel();
    private toast = new Toast();
    private modal = new ModalDialog();
    private shopPanel = new ShopPanel();
    private hud = new HUD();
    private joystick = new Joystick();
    private mapRenderer = new MapRenderer();

    // 面板节点引用（用于 showPanel 切换）
    private mapPanelNode!: Node;

    // ========== 生命周期 ==========

    protected onLoad(): void {
        ResourceManager.createWhiteSpriteFrame();
        this.buildUI();
        this.registerAllButtons();
        ResourceManager.preloadHeroImage();
        ResourceManager.setRefreshCallback(() => this.onResourceRefresh());
        ResourceManager.preloadTileTextures();
        this.showPanel('title');
    }

    protected onEnable(): void {
        input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        EventManager.on(GameEvents.HUD_UPDATE, this.updateHUD, this);
        EventManager.on(GameEvents.SHOW_TOAST, this.onToastEvent, this);
        EventManager.on(GameEvents.PLAYER_DIED, this.onPlayerDied, this);
        EventManager.on(GameEvents.PLAYER_LEVEL_UP, this.onLevelUp, this);
    }

    protected onDisable(): void {
        input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        EventManager.off(GameEvents.HUD_UPDATE, this.updateHUD, this);
        EventManager.off(GameEvents.SHOW_TOAST, this.onToastEvent, this);
        EventManager.off(GameEvents.PLAYER_DIED, this.onPlayerDied, this);
        EventManager.off(GameEvents.PLAYER_LEVEL_UP, this.onLevelUp, this);
        this.joystick.stopMove();
        SoundManager.stopBgm();
    }

    // ========== UI 构建 ==========

    private buildUI(): void {
        const canvas = this.node;

        // 标题 & 难度
        this.titlePanel.build(canvas);
        this.difficultyPanel.build(canvas);

        // 地图面板
        this.mapPanelNode = UIFactory.mkPanel('MapPanel', canvas, COLORS.BG);
        this.mapRenderer.buildViewport(this.mapPanelNode, 90);
        this.hud.build(this.mapPanelNode);
        this.joystick.build(this.mapPanelNode);

        // 战斗
        this.battlePanelUI.build(canvas);
        this.battlePanelUI.setOwner(this);

        // 故事
        this.storyPanel.build(canvas);
        this.storyPanel.setOwner(this);

        // 结算
        this.gameOverPanel.build(canvas);

        // 答题
        this.questionPanel.build(canvas);
        this.questionPanel.showToast = (msg: string) => this.showToast(msg);
        this.questionPanel.setOwner(this);

        // Toast + Modal + Shop
        this.toast.build(canvas);
        this.modal.build(canvas);
        this.shopPanel.build(canvas);
    }

    // ========== 按钮注册 ==========

    private registerAllButtons(): void {
        const wrap = (node: Node, cb: () => void) => this.addBtnClickNode(node, cb);

        // 标题
        wrap(this.titlePanel.startBtn, () => this.onStartClick());
        wrap(this.titlePanel.continueBtn, () => this.onContinueClick());

        // 难度
        wrap(this.difficultyPanel.easyBtn, () => this.onDifficultySelect('easy'));
        wrap(this.difficultyPanel.mediumBtn, () => this.onDifficultySelect('medium'));
        wrap(this.difficultyPanel.hardBtn, () => this.onDifficultySelect('hard'));

        // 结算
        wrap(this.gameOverPanel.restartBtn, () => this.onRestartClick());
        wrap(this.gameOverPanel.homeBtn, () => this.onBackToTitleClick());

        // 答题
        this.questionPanel.registerButtons(wrap);

        // Modal
        this.modal.registerButtons(wrap);

        // Shop
        this.shopPanel.registerButtons(wrap);

        // 战斗结束回调
        this.battlePanelUI.onBattleEnd = (result, entity) => this.onBattleEnd(result, entity);

        // 设置按钮
        wrap(this.hud.settingsBtn, () => this.toggleSettingsPanel());
        const settPanel = this.hud.settingsPanel;
        this.addBtnClickByName(settPanel, 'BgmToggle', () => {
            SoundManager.toggleBgm();
            this.showToast(SoundManager.isBgmMuted() ? '🔇 背景音乐已关闭' : '🎵 背景音乐已开启');
        });
        this.addBtnClickByName(settPanel, 'SfxToggle', () => {
            SoundManager.toggleSfx();
            this.showToast(SoundManager.isSfxMuted() ? '🔇 音效已关闭' : '🔊 音效已开启');
        });
        this.addBtnClickByName(settPanel, 'SaveGameBtn', () => {
            GameState.saveGame();
            this.showToast('💾 进度已保存');
        });
        this.addBtnClickByName(settPanel, 'CloseSettBtn', () => this.toggleSettingsPanel());

        // 小地图点击
        this.hud.minimapNode.on(Node.EventType.TOUCH_END, () => this.toggleMinimapExpand(), this);
        this.hud.minimapExpandedNode.on(Node.EventType.TOUCH_END, () => this.toggleMinimapExpand(), this);

        // 虚拟摇杆
        this.joystick.onMove = (dx, dy) => this.tryMove(dx, dy);

        // 地图格子点击
        this.mapRenderer.onCellClick = (x, y) => this.onCellClick(x, y);

        // 首次交互激活音频
        this.node.on(Node.EventType.TOUCH_START, () => { SoundManager.resumeAudioContext(); }, this, true);
    }

    private addBtnClickNode(node: Node, cb: () => void): void {
        const btn = node.getComponent(Button);
        const wrappedCb = () => { SoundManager.playClick(); cb(); };
        if (btn) node.on(Button.EventType.CLICK, wrappedCb, this);
        else node.on(Node.EventType.TOUCH_END, wrappedCb, this);
    }

    private addBtnClickByName(parent: Node, childName: string, cb: () => void): void {
        const child = parent.getChildByName(childName);
        if (child) this.addBtnClickNode(child, cb);
    }

    // ========== 面板切换 ==========

    private showPanel(panel: 'title' | 'difficulty' | 'map' | 'battle' | 'story' | 'gameover'): void {
        const panels: Record<string, Node> = {
            title: this.titlePanel.node,
            difficulty: this.difficultyPanel.node,
            map: this.mapPanelNode,
            battle: this.battlePanelUI.node,
            story: this.storyPanel.node,
            gameover: this.gameOverPanel.node,
        };

        for (const key in panels) {
            if (panels[key]) panels[key].active = (key === panel);
        }

        this.questionPanel.node.active = false;
        this.toast.node.active = false;
        this.modal.node.active = false;
        this.shopPanel.node.active = false;
        this.hud.settingsPanel.active = false;
        if (this.hud.minimapExpandedNode) {
            this.hud.minimapExpandedNode.active = false;
            this.minimapExpanded = false;
        }
    }

    // ========== 首页 & 标题 & 难度 ==========

    private onStartClick(): void { this.showPanel('difficulty'); }

    private onContinueClick(): void {
        if (GameState.loadGame()) { this.enterMap(); }
        else { this.showToast('没有找到存档'); }
    }

    private onDifficultySelect(difficulty: Difficulty): void {
        GameState.newGame(difficulty);
        this.storyPanel.playStory('intro', () => this.enterMap());
    }

    // ========== 地图系统 ==========

    private enterMap(): void {
        const floor = GameState.player.floor;
        this.mapData = MapGenerator.generate(floor);
        GameState.player.x = this.mapData.playerStart.x;
        GameState.player.y = this.mapData.playerStart.y;
        this.mapData.grid[GameState.player.y][GameState.player.x] = CellType.PLAYER;
        MapGenerator.updateFog(this.mapData, GameState.player.x, GameState.player.y, GameState.player.visionRange);

        this.mapRenderer.renderMap(this.mapData);
        this.showPanel('map');
        this.refreshMapAndCamera();
        this.updateHUD();
        SoundManager.startMapBgm();
        GameState.saveGame();
    }

    private refreshMapAndCamera(): void {
        if (!this.mapData) return;
        this.mapRenderer.refreshDisplay(this.mapData);
        this.mapRenderer.centerCamera(this.mapData);
        this.mapRenderer.renderMinimap(this.hud.minimapNode, this.mapData, this.hud.minimapSmallSize);
        if (this.minimapExpanded) {
            this.mapRenderer.renderExpandedMinimap(this.hud.minimapExpandedContent, this.mapData, this.hud.minimapExpandedSize);
        }
    }

    private onResourceRefresh(): void {
        if (this.mapPanelNode?.active && this.mapData) {
            this.refreshMapAndCamera();
        }
    }

    // ========== 小地图 & 设置 ==========

    private toggleMinimapExpand(): void {
        this.minimapExpanded = !this.minimapExpanded;
        this.hud.minimapExpandedNode.active = this.minimapExpanded;
        if (this.minimapExpanded && this.mapData) {
            this.mapRenderer.renderExpandedMinimap(this.hud.minimapExpandedContent, this.mapData, this.hud.minimapExpandedSize);
        }
    }

    private toggleSettingsPanel(): void {
        this.hud.settingsPanel.active = !this.hud.settingsPanel.active;
    }

    // ========== 键盘输入 ==========

    private onKeyDown(event: EventKeyboard): void {
        if (this.isMoving || !this.mapPanelNode?.active) return;
        if (this.questionPanel.node?.active || this.modal.node?.active || this.shopPanel.node?.active || this.minimapExpanded || this.hud.settingsPanel?.active) return;

        let dx = 0, dy = 0;
        switch (event.keyCode) {
            case KeyCode.KEY_W: case KeyCode.ARROW_UP:    dy = -1; break;
            case KeyCode.KEY_S: case KeyCode.ARROW_DOWN:  dy = 1;  break;
            case KeyCode.KEY_A: case KeyCode.ARROW_LEFT:  dx = -1; break;
            case KeyCode.KEY_D: case KeyCode.ARROW_RIGHT: dx = 1;  break;
            default: return;
        }
        this.tryMove(dx, dy);
    }

    private onCellClick(x: number, y: number): void {
        if (this.isMoving || !this.mapPanelNode?.active) return;
        if (this.questionPanel.node?.active || this.modal.node?.active || this.shopPanel.node?.active || this.minimapExpanded || this.hud.settingsPanel?.active) return;

        const dx = x - GameState.player.x;
        const dy = y - GameState.player.y;
        if (Math.abs(dx) + Math.abs(dy) === 1) this.tryMove(dx, dy);
    }

    // ========== 移动 & 交互 ==========

    private tryMove(dx: number, dy: number): void {
        if (!this.mapData || this.isMoving) return;
        // 任何面板打开时禁止移动（防止摇杆 interval 持续触发）
        if (this.questionPanel.node?.active || this.modal.node?.active || this.shopPanel.node?.active || this.minimapExpanded || this.hud.settingsPanel?.active) return;
        if (this.battlePanelUI.node?.active || this.storyPanel.node?.active) return;

        const newX = GameState.player.x + dx;
        const newY = GameState.player.y + dy;
        if (newX < 0 || newX >= this.mapData.width || newY < 0 || newY >= this.mapData.height) return;

        const targetCell = this.mapData.grid[newY][newX];

        if (targetCell === CellType.SHOP) {
            const shopEntity = this.mapData.entities.find(e => e.x === newX && e.y === newY && e.type === 'shop');
            if (shopEntity) { this.joystick.stopMove(); this.interactShop(); return; }
        }
        if (targetCell === CellType.WALL) return;
        if (targetCell === CellType.HIDDEN) { this.joystick.stopMove(); this.interactHidden(newX, newY); return; }

        const entity = this.mapData.entities.find(e => e.x === newX && e.y === newY);
        if (entity) {
            switch (entity.type) {
                case 'enemy':
                    if (entity.alive) { this.joystick.stopMove(); this.interactEnemy(entity); return; } break;
                case 'boss':
                    if (entity.alive) { this.joystick.stopMove(); this.interactBoss(entity); return; } break;
                case 'chest':
                    if (!entity.opened) { this.joystick.stopMove(); this.interactChest(entity); return; } break;
                case 'door':
                    if (!entity.used) { this.joystick.stopMove(); this.interactPortal(entity); return; } break;
                case 'pickup':
                    if (!entity.collected) { this.interactPickup(entity); } break;
                case 'stairs':
                    this.joystick.stopMove(); this.interactStairs(); return;
            }
        }
        this.executeMove(newX, newY);
    }

    private executeMove(newX: number, newY: number): void {
        if (!this.mapData) return;
        this.isMoving = true;
        SoundManager.playStep();

        const oldX = GameState.player.x;
        const oldY = GameState.player.y;
        const dx = newX - oldX;
        const dy = newY - oldY;

        // 玩家离开旧格子时，恢复其原始类型（如传送门等未消耗的实体）
        const oldCellOriginal = this.getOriginalCellType(oldX, oldY);
        this.mapData.grid[oldY][oldX] = oldCellOriginal;
        this.mapData.grid[newY][newX] = CellType.PLAYER;
        GameState.player.x = newX;
        GameState.player.y = newY;

        for (let y = 0; y < this.mapData.height; y++) {
            for (let x = 0; x < this.mapData.width; x++) {
                if (!this.mapData.visited[y][x]) this.mapData.fog[y][x] = true;
            }
        }
        MapGenerator.updateFog(this.mapData, newX, newY, GameState.player.visionRange);

        this.refreshMapAndCamera();

        if (this.mapRenderer.heroAnimator) {
            this.mapRenderer.heroAnimator.playMove(dx, dy);
        }

        this.scheduleOnce(() => { this.isMoving = false; }, 0.12);
        GameState.saveGame();
    }

    /** 获取格子的原始类型（玩家离开后应恢复的类型） */
    private getOriginalCellType(x: number, y: number): number {
        if (!this.mapData) return CellType.FLOOR;
        const entity = this.mapData.entities.find(e => e.x === x && e.y === y);
        if (entity) {
            switch (entity.type) {
                case 'door':
                    // 传送门未使用过 → 恢复为 DOOR
                    if (!entity.used) return CellType.DOOR;
                    break;
                case 'stairs':
                    return CellType.STAIRS;
                case 'shop':
                    return CellType.SHOP;
                // 其他已消耗的实体（已死敌人、已开宝箱等）恢复为 FLOOR
            }
        }
        return CellType.FLOOR;
    }

    // ========== 实体交互 ==========

    private interactEnemy(entity: MapEntity): void {
        if (!entity.monsterId || !entity.alive) return;

        if (this.mapRenderer.heroAnimator) {
            this.mapRenderer.heroAnimator.playAttack(entity.x - GameState.player.x, entity.y - GameState.player.y);
        }

        if (GameState.player.hasEyeOfTruth) {
            const predict = BattleSystem.predict(entity.monsterId, false);
            const monster = Monsters[entity.monsterId];
            if (monster) {
                const canFight = BattleSystem.canFight(entity.monsterId, false);
                this.showModal(
                    `👁️ ${monster.emoji} ${monster.name}`,
                    `HP: ${monster.hp}  ATK: ${monster.atk}  DEF: ${monster.def}\n` +
                    `经验: ${monster.exp}  金币: ${monster.gold[0]}~${monster.gold[1]}\n\n` +
                    `📊 战斗预测：\n你每回合造成: ${predict.playerDamagePerRound} 伤害\n` +
                    `怪物每回合造成: ${predict.monsterDamagePerRound} 伤害\n` +
                    `预计 ${predict.estimatedRounds} 回合结束\n` +
                    `${predict.canWin ? '✅ 可以获胜' : '❌ 会被击败'}`,
                    [canFight ? '⚔️ 开战！' : '攻击力不足', '撤退', ''],
                    (choice) => { if (choice === 0 && canFight) this.startBattle(entity.monsterId!, false, entity); }
                );
                return;
            }
        }

        if (!BattleSystem.canFight(entity.monsterId, false)) {
            SoundManager.playBlocked();
            this.showToast('攻击力不足，无法对怪物造成伤害！');
            return;
        }
        this.startBattle(entity.monsterId, false, entity);
    }

    private interactBoss(entity: MapEntity): void {
        if (!entity.monsterId || !entity.alive) return;

        if (this.mapRenderer.heroAnimator) {
            this.mapRenderer.heroAnimator.playAttack(entity.x - GameState.player.x, entity.y - GameState.player.y);
        }

        if (GameState.player.hasEyeOfTruth) {
            const predict = BattleSystem.predict(entity.monsterId, true);
            const boss = Bosses[entity.monsterId];
            if (boss) {
                const canFight = BattleSystem.canFight(entity.monsterId, true);
                this.showModal(
                    `👁️ 💀 ${boss.emoji} ${boss.name} [BOSS]`,
                    `HP: ${boss.hp}  ATK: ${boss.atk}  DEF: ${boss.def}\n` +
                    `蓄力攻击: 每${boss.chargeEvery}回合 (伤害x2)\n` +
                    `经验: ${boss.exp}  金币: ${boss.gold[0]}~${boss.gold[1]}\n\n` +
                    `📊 战斗预测：\n你每回合造成: ${predict.playerDamagePerRound} 伤害\n` +
                    `Boss每回合造成: ${predict.monsterDamagePerRound} 伤害\n` +
                    `预计 ${predict.estimatedRounds} 回合\n` +
                    `${predict.canWin ? '✅ 可以获胜' : '❌ 极度危险！'}`,
                    [canFight ? '⚔️ 挑战Boss！' : '攻击力不足', '撤退', ''],
                    (choice) => { if (choice === 0 && canFight) this.startBossFromEntity(entity); }
                );
                return;
            }
        }

        if (!BattleSystem.canFight(entity.monsterId, true)) {
            SoundManager.playBlocked();
            this.showToast('攻击力不足，无法对Boss造成伤害！需要更多装备！');
            return;
        }
        this.startBossFromEntity(entity);
    }

    private startBossFromEntity(entity: MapEntity): void {
        SoundManager.playBossAppear();
        const storyKey = getBossStoryKey(this.mapData!.floor, 'pre');
        if (storyKey) {
            this.storyPanel.playStory(storyKey, () => this.startBattle(entity.monsterId!, true, entity));
        } else {
            this.startBattle(entity.monsterId!, true, entity);
        }
    }

    private interactChest(entity: MapEntity): void {
        if (GameState.player.redKeys > 0) {
            GameState.player.redKeys--;
            this.updateHUD();
            this.openChest(entity);
        } else {
            // 没有钥匙：弹框选择 答题开宝箱 / 直接离开，5秒自动离开
            this.showModal('🧰 宝箱', '没有钥匙！\n答对2题可以开锁，或者直接离开。',
                ['🧮 答题开宝箱', '直接离开 (5s)', ''],
                (choice) => {
                    if (choice === 0) {
                        this.doChestQuiz(entity, 0, 2);
                    } else {
                        // 直接离开，宝箱消失
                        this.removeChest(entity);
                    }
                }
            );
            // 5秒自动选择"直接离开"
            this.modal.startCountdown(1, 5, '直接离开 ({s}s)');
        }
    }

    /** 移除宝箱（离开时宝箱消失） */
    private removeChest(entity: MapEntity): void {
        entity.opened = true;
        if (this.mapData) this.mapData.grid[entity.y][entity.x] = CellType.FLOOR;
        this.refreshMapAndCamera();
    }

    private doChestQuiz(entity: MapEntity, correct: number, total: number): void {
        this.questionPanel.startQuiz({
            title: '🧰 开锁答题',
            totalQuestions: total,
            questionGenerator: () => MathEngine.generate(GameState.settings.difficulty, GameState.player.floor, 'chest'),
            onEachAnswer: (_index, isCorrect) => {
                GameState.recordAnswer(isCorrect);
            },
            onComplete: (correctCount, totalQ) => {
                if (correctCount >= totalQ) {
                    this.openChest(entity);
                } else {
                    this.showToast(`答对${correctCount}/${totalQ}题，宝箱没有打开`);
                    this.removeChest(entity);
                }
            },
        });
    }

    private openChest(entity: MapEntity): void {
        entity.opened = true;
        SoundManager.playChestOpen();
        if (this.mapData) this.mapData.grid[entity.y][entity.x] = CellType.FLOOR;
        this.refreshMapAndCamera();
        GameState.stats.chestsOpened++;
        const loot = this.rollChestLoot();
        this.showModal('🧰 宝箱', `${loot}`,
            ['确认 (3s)', '', ''],
            () => { /* 确认关闭 */ },
            32
        );
        // 3秒自动关闭
        this.modal.startCountdown(0, 3, '确认 ({s}s)');
    }

    private rollChestLoot(): string {
        const floor = GameState.player.floor;
        const lootTable = getChestLoot(floor);
        const loot = weightedRandom(lootTable);
        switch (loot.type) {
            case 'gold': {
                const amount = randInt(loot.goldRange![0], loot.goldRange![1]);
                GameState.addGold(amount);
                return `获得 💰 ${amount} 金币！`;
            }
            case 'item': {
                const item = Items[loot.id!];
                if (item) { GameState.useItem(loot.id!); return `获得 ${item.emoji} ${item.name}！`; }
                return '宝箱是空的...';
            }
            case 'equipment': {
                const equip = Equipments[loot.id!];
                if (equip) { GameState.absorbEquipment(loot.id!); return `获得 ${equip.emoji} ${equip.name}！${equip.desc}`; }
                return '宝箱是空的...';
            }
            default: return '宝箱是空的...';
        }
    }

    private interactShop(): void {
        SoundManager.playShopEnter();
        this.currentShopItems = getShopItems(GameState.player.floor,
            this.mapData ? !this.mapData.fog[this.mapData.stairsPos.y][this.mapData.stairsPos.x] : false);
        this.shopDiscounts = new Array(this.currentShopItems.length).fill(0);
        this.openShopPanel();
    }

    private openShopPanel(): void {
        this.shopPanel.show(this.currentShopItems, this.shopDiscounts, {
            onBuy: (idx) => this.buyShopItem(idx),
            onBargain: (idx) => this.doBargain(idx),
            onLeave: () => { /* shopPanel 自动隐藏 */ },
            onRefresh: () => this.refreshShop(),
        });
    }

    private doBargain(itemIdx: number): void {
        const currentCount = this.shopDiscounts[itemIdx];
        if (currentCount >= 4) {
            this.showToast('⚠️ 已经砍到最低价了！');
            return;
        }

        // 先隐藏商店面板，否则商店遮挡在答题面板之上导致看不到题目
        this.shopPanel.node.active = false;
        this.questionPanel.startQuiz({
            title: '🧮 砍价答题',
            totalQuestions: 1,
            questionGenerator: () => MathEngine.generate(GameState.settings.difficulty, GameState.player.floor, 'shop'),
            onEachAnswer: (_index, correct) => {
                GameState.recordAnswer(correct);
            },
            onComplete: (correctCount) => {
                if (correctCount > 0) {
                    this.shopDiscounts[itemIdx]++;
                    const newCount = this.shopDiscounts[itemIdx];
                    const discount = 10 - newCount; // 1次=9折，2次=8折，3次=7折，4次=6折
                    SoundManager.playBargainSuccess();
                    this.showToast(`🧮 砍价成功！现在${discount}折！`);
                } else {
                    this.showToast('❌ 砍价失败！');
                }
                // 答完题后重新显示商店并刷新
                this.shopPanel.node.active = true;
                this.shopPanel.refresh();
            },
        });
    }

    private refreshShop(): void {
        const cost = ShopPanel.getRefreshCost(GameState.player.shopRefreshCount);
        
        if (!GameState.spendGold(cost)) {
            this.showToast('💰 金币不足！');
            return;
        }

        // 增加刷新次数
        GameState.player.shopRefreshCount++;
        
        // 重新生成商店物品
        this.currentShopItems = getShopItems(GameState.player.floor,
            this.mapData ? !this.mapData.fog[this.mapData.stairsPos.y][this.mapData.stairsPos.x] : false);
        this.shopDiscounts = new Array(this.currentShopItems.length).fill(0);
        
        SoundManager.playBargainSuccess();
        this.showToast(`🔄 刷新成功！花费${cost}💰`);
        
        // 刷新显示
        this.updateHUD();
        this.shopPanel.refresh();
        this.shopPanel.updateRefreshButton();
    }

    private buyShopItem(itemIdx: number): void {
        const item = this.currentShopItems[itemIdx];
        const bargainCount = this.shopDiscounts[itemIdx];
        // 根据砍价次数计算折扣：0次=原价，1次=0.9，2次=0.8，3次=0.7，4次=0.6
        const discountRate = bargainCount > 0 ? (10 - bargainCount) / 10 : 1;
        const price = Math.floor(item.price * discountRate);
        if (!GameState.spendGold(price)) { this.showToast('💰 金币不足！'); return; }
        SoundManager.playBuySuccess();
        switch (item.type) {
            case 'item':
                GameState.useItem(item.id);
                this.showToast(`购买了 ${item.emoji} ${item.name}！`);
                break;
            case 'equipment':
                GameState.absorbEquipment(item.id);
                item.price = Math.floor(item.price * 1.5);
                this.shopDiscounts[itemIdx] = 0;
                break;
            case 'special':
                this.applySpecialItem(item.id);
                this.currentShopItems.splice(itemIdx, 1);
                this.shopDiscounts.splice(itemIdx, 1);
                break;
        }
        this.updateHUD();
        this.shopPanel.refresh();
    }

    private applySpecialItem(itemId: string): void {
        switch (itemId) {
            case 'eyeOfTruth':
                if (GameState.player.hasEyeOfTruth) {
                    GameState.addGold(20);
                    this.showToast('👁️ 已拥有真实之眼，转化为20金币');
                } else {
                    GameState.player.hasEyeOfTruth = true;
                    this.showToast('👁️ 获得真实之眼！点击怪物可查看属性');
                }
                break;
            case 'mapScroll':
                if (this.mapData) {
                    MapGenerator.revealAll(this.mapData);
                    this.refreshMapAndCamera();
                    this.showToast('🗺️ 地图卷轴！全部地图已揭示！');
                }
                break;
            case 'stairCompass':
                if (this.mapData) {
                    const sx = this.mapData.stairsPos.x;
                    const sy = this.mapData.stairsPos.y;
                    for (let dy = -1; dy <= 1; dy++) {
                        for (let dx = -1; dx <= 1; dx++) {
                            const nx = sx + dx, ny = sy + dy;
                            if (nx >= 0 && nx < this.mapData.width && ny >= 0 && ny < this.mapData.height) {
                                this.mapData.fog[ny][nx] = false;
                                this.mapData.visited[ny][nx] = true;
                            }
                        }
                    }
                    this.refreshMapAndCamera();
                    this.showToast('🧭 楼梯罗盘！楼梯位置已显示在小地图上！');
                }
                break;
        }
    }

    private interactPortal(entity: MapEntity): void {
        // 终点门（isEndPortal）：直接走过，不消耗传送石，门不消失
        if (entity.isEndPortal) {
            SoundManager.playPortalTeleport();
            this.showToast('🌟 到达离终点最近的传送门！继续前进！');
            this.walkThroughPortal(entity);
            return;
        }

        if (GameState.player.yellowKeys > 0) {
            // 有传送石：显示两个选项，3秒自动直接走过
            this.showModal('🌀 传送门',
                `消耗 1 个传送石可瞬移到离终点更近的传送门\n🔮 传送石: ${GameState.player.yellowKeys}`,
                ['直接走过 (3s)', '🔮 使用传送石', ''],
                (choice) => {
                    if (choice === 0) {
                        this.walkThroughPortal(entity);
                    } else if (choice === 1) {
                        GameState.player.yellowKeys--;
                        this.updateHUD();
                        this.markPortalUsed(entity);
                        this.teleportToNext(entity);
                    }
                }
            );
            this.modal.startCountdown(0, 3, '直接走过 ({s}s)');
        } else {
            // 没有传送石：直接走过 或 答题传送，3秒自动直接走过
            this.showModal('🌀 传送门',
                '发现传送门！没有传送石。\n答对3题也可以传送！',
                ['直接走过 (3s)', '🧮 答题传送', ''],
                (choice) => {
                    if (choice === 0) {
                        this.walkThroughPortal(entity);
                    } else if (choice === 1) {
                        this.doPortalQuiz(entity, 0, 3);
                    }
                }
            );
            this.modal.startCountdown(0, 3, '直接走过 ({s}s)');
        }
    }

    /** 答题传送：答对3题可传送，答错则只能直接走过 */
    private doPortalQuiz(entity: MapEntity, correct: number, total: number): void {
        this.questionPanel.startQuiz({
            title: '🌀 传送答题',
            totalQuestions: total,
            questionGenerator: () => MathEngine.generate(GameState.settings.difficulty, GameState.player.floor, 'chest'),
            onEachAnswer: (_index, isCorrect) => {
                GameState.recordAnswer(isCorrect);
            },
            onComplete: (correctCount, totalQ) => {
                if (correctCount >= totalQ) {
                    this.markPortalUsed(entity);
                    this.teleportToNext(entity);
                } else {
                    this.showToast(`答对${correctCount}/${totalQ}题，只能直接走过`);
                    this.walkThroughPortal(entity);
                }
            },
        });
    }

    /** 直接走过传送门：传送门保留不消失，人物移动到传送门格子上 */
    private walkThroughPortal(entity: MapEntity): void {
        this.executeMove(entity.x, entity.y);
    }

    /** 标记传送门已使用，清除地图格子（使用传送石/答题传送时调用） */
    private markPortalUsed(entity: MapEntity): void {
        entity.used = true;
        if (this.mapData) {
            this.mapData.grid[entity.y][entity.x] = CellType.FLOOR;
        }
        this.refreshMapAndCamera();
    }

    private teleportToNext(currentPortal: MapEntity): void {
        if (!this.mapData) return;

        let target: MapEntity | null = null;

        if (!currentPortal.onMainPath && currentPortal.teleportToMainOrder !== undefined) {
            // 分支门：传送到指定的主路径门
            target = this.mapData.entities.find(e =>
                e.type === 'door' && !e.used && e.onMainPath &&
                e.portalOrder === currentPortal.teleportToMainOrder
            ) || null;

            // 如果指定的主路径门已使用，找 portalOrder 最接近的未使用主路径门
            if (!target) {
                const mainPortals = this.mapData.entities.filter(e =>
                    e.type === 'door' && !e.used && e.onMainPath && e.portalOrder !== undefined
                ).sort((a, b) => (a.portalOrder ?? 0) - (b.portalOrder ?? 0));

                target = mainPortals.find(e =>
                    (e.portalOrder ?? 0) >= (currentPortal.teleportToMainOrder ?? 0)
                ) || (mainPortals.length > 0 ? mainPortals[mainPortals.length - 1] : null);
            }
        } else {
            // 主路径门：传送到 portalOrder 更大的下一个主路径门
            const mainPortals = this.mapData.entities.filter(e =>
                e.type === 'door' && !e.used && e.onMainPath &&
                e.portalOrder !== undefined && e.portalOrder! > (currentPortal.portalOrder ?? -1)
            ).sort((a, b) => (a.portalOrder ?? 0) - (b.portalOrder ?? 0));

            target = mainPortals.length > 0 ? mainPortals[0] : null;
        }

        if (target) {
            SoundManager.playPortalTeleport();
            // 当前门消失（已标记 used）
            // 终点门不消失
            if (target.isEndPortal) {
                this.showToast('✨ 传送成功！已到达离终点最近的传送门！');
            } else {
                this.showToast('✨ 传送成功！瞬移到更近的位置！');
            }
            this.executeMove(target.x, target.y);
            // 揭开目标位置的迷雾
            if (this.mapData) {
                MapGenerator.updateFog(this.mapData, target.x, target.y, GameState.player.visionRange);
                this.refreshMapAndCamera();
            }
        } else {
            // 没有下一个传送门了 → 传送到楼梯位置
            SoundManager.playPortalTeleport();
            const stairs = this.mapData.stairsPos;
            this.executeMove(stairs.x, stairs.y);
            this.showToast('✨ 传送到楼梯附近！');
            if (this.mapData) {
                MapGenerator.updateFog(this.mapData, stairs.x, stairs.y, GameState.player.visionRange);
                this.refreshMapAndCamera();
            }
        }
    }

    private interactPickup(entity: MapEntity): void {
        if (!entity.pickupId) return;
        entity.collected = true;
        SoundManager.playPickup();
        const item = Items[entity.pickupId];
        if (item) { GameState.useItem(entity.pickupId); this.showToast(`拾取了 ${item.emoji} ${item.name}！`); }
        if (this.mapData) this.mapData.grid[entity.y][entity.x] = CellType.FLOOR;
        this.executeMove(entity.x, entity.y);
    }

    private interactStairs(): void {
        if (!this.mapData) return;
        if (this.mapData.bossAlive) { SoundManager.playBlocked(); this.showToast('Boss 还活着！击败 Boss 才能前进'); return; }
        SoundManager.playFloorClear();
        if (GameState.player.floor >= 8) {
            this.storyPanel.playStory('ending', () => this.showGameOver(true));
            return;
        }
        this.showModal(`🎉 第 ${GameState.player.floor} 层通关！`,
            `恢复20HP，准备进入第 ${GameState.player.floor + 1} 层`,
            ['进入下一层', '留在本层', ''],
            (choice) => { if (choice === 0) { GameState.nextFloor(); this.enterMap(); } }
        );
    }

    private interactHidden(x: number, y: number): void {
        const entity = this.mapData?.entities.find(e => e.type === 'hidden' && e.x === x && e.y === y);
        if (!entity || entity.solved) return;
        this.questionPanel.startQuiz({
            title: '🔍 隐藏通道',
            totalQuestions: 1,
            questionGenerator: () => MathEngine.generate(GameState.settings.difficulty, GameState.player.floor, 'puzzle'),
            onEachAnswer: (_index, correct) => {
                GameState.recordAnswer(correct);
            },
            onComplete: (correctCount) => {
                if (correctCount > 0) {
                    entity.solved = true;
                    SoundManager.playHiddenWall();
                    if (this.mapData) this.mapData.grid[y][x] = CellType.FLOOR;
                    this.refreshMapAndCamera();
                    this.showToast('🎉 隐藏通道打开了！');
                    const reward = randInt(10, 30) * GameState.player.floor;
                    GameState.addGold(reward);
                    this.showToast(`获得 💰 ${reward} 金币！`);
                } else {
                    this.showToast('❌ 答错了，隐藏墙壁纹丝不动');
                }
            },
        });
    }

    // ========== 战斗 ==========

    private startBattle(monsterId: string, isBoss: boolean, entity: MapEntity): void {
        this.showPanel('battle');
        this.battlePanelUI.startBattle(monsterId, isBoss, entity);
    }

    private onBattleEnd(result: BattleResult, entity: MapEntity | null): void {
        if (result.won) {
            SoundManager.playBattleVictory();
            if (entity) {
                entity.alive = false;
                if (this.mapData) {
                    this.mapData.grid[entity.y][entity.x] = CellType.FLOOR;
                    if (result.isBoss) this.mapData.bossAlive = false;
                }
            }
            // 计算损失血量：累加所有回合怪物造成的伤害
            const hpLost = result.rounds.reduce((sum, r) => sum + r.monsterDamage, 0);
            const hpNow = GameState.player.hp;

            const contentLines = [
                `获得 ${result.expReward} 经验 和 ${result.goldReward} 金币`,
                `用了 ${result.totalRounds} 回合`,
                ``,
                `💔 损失血量: ${hpLost}`,
                `❤️ 剩余血量: ${hpNow} / ${GameState.player.maxHp}`,
            ];

            this.showModal('🎉 战斗胜利！',
                contentLines.join('\n'),
                ['双倍经验(答题)', '双倍金币(答题)', '直接领取 (5s)'],
                (choice) => {
                    if (choice === 0 || choice === 1) {
                        this.startDoubleRewardChallenge(choice === 0 ? 'exp' : 'gold', result);
                    } else {
                        this.afterBattleCleanup(result);
                    }
                }
            );
            // 在"直接领取"按钮上启动5秒倒计时，不操作则自动领取
            this.modal.startCountdown(2, 5, '直接领取 ({s}s)');
        } else {
            SoundManager.playBattleDefeat();
            if (this.mapRenderer.heroAnimator) this.mapRenderer.heroAnimator.playHit();
            this.scheduleOnce(() => { this.onPlayerDied(); }, 1.0);
        }
    }

    private afterBattleCleanup(r: BattleResult): void {
        if (r.isBoss) {
            const storyKey = getBossStoryKey(this.mapData!.floor, 'post');
            if (storyKey) {
                this.storyPanel.playStory(storyKey, () => {
                    this.showPanel('map');
                    SoundManager.startMapBgm();
                    this.refreshMapAndCamera();
                });
                return;
            }
        }
        this.showPanel('map');
        SoundManager.startMapBgm();
        this.refreshMapAndCamera();
    }

    /**
     * 启动双倍奖励答题挑战
     * 使用 QuestionPanel 的统一答题模式，带倒计时、进度圆点、结算面板
     */
    private startDoubleRewardChallenge(type: 'exp' | 'gold', result: BattleResult): void {
        const baseAmount = type === 'exp' ? result.expReward : result.goldReward;
        const typeText = type === 'gold' ? '金币' : '经验';
        const iconStr = type === 'gold' ? '💰' : '⭐';

        this.questionPanel.startQuiz({
            title: type === 'gold' ? '💰 双倍金币' : '⭐ 双倍经验',
            totalQuestions: 3,
            questionGenerator: () => MathEngine.generate(GameState.settings.difficulty, GameState.player.floor, 'battle'),
            onEachAnswer: (_index, correct) => {
                GameState.recordAnswer(correct);
            },
            settlement: {
                getSettlement: (correctCount: number, total: number) => {
                    let pct = 0;
                    let emoji = '😅';
                    let msg = '再接再厉！';
                    if (correctCount === 1) { pct = 0.2; emoji = '👍'; msg = '不错！额外 +20%'; }
                    else if (correctCount === 2) { pct = 0.5; emoji = '🔥'; msg = '厉害！额外 +50%'; }
                    else if (correctCount === 3) { pct = 1.0; emoji = '🎉'; msg = '完美！奖励翻倍！+100%'; }

                    const extraAmount = Math.ceil(baseAmount * pct);
                    let detail = '';
                    if (correctCount === 0) {
                        detail = `答对 0/${total} 题，没有额外奖励`;
                    } else {
                        detail = `答对 ${correctCount}/${total} 题！${iconStr} +${extraAmount} ${typeText}`;
                    }
                    return { emoji, message: msg, detail };
                },
            },
            onComplete: (correctCount: number) => {
                let bonus = 0;
                if (correctCount === 1) bonus = 0.2;
                else if (correctCount === 2) bonus = 0.5;
                else if (correctCount === 3) bonus = 1.0;
                const extraAmount = Math.ceil(baseAmount * bonus);

                if (extraAmount > 0) {
                    if (type === 'exp') GameState.addExp(extraAmount);
                    else GameState.addGold(extraAmount);
                }

                this.afterBattleCleanup(result);
            },
        });
    }

    // ========== 答题 / 弹窗 / Toast / HUD ==========

    private showModal(title: string, content: string, buttons: string[], callback: (choice: number) => void, contentFontSize?: number): void {
        this.modal.show(title, content, buttons, callback, contentFontSize);
    }

    private showToast(message: string): void {
        this.toast.show(message);
    }

    private onToastEvent(msg: string): void {
        this.showToast(msg);
    }

    private updateHUD(): void {
        this.hud.update();
    }

    // ========== 游戏结束 ==========

    private onPlayerDied(): void {
        this.storyPanel.playStory('death', () => this.showGameOver(false));
    }

    private onLevelUp(data: { level: number; hpGain: number; atkGain: number; defGain: number }): void {
        SoundManager.playLevelUp();
        this.showToast(`🎉 升级到 Lv.${data.level}！HP+${data.hpGain} ATK+${data.atkGain} DEF+${data.defGain}`);
    }

    private showGameOver(won: boolean): void {
        this.showPanel('gameover');
        this.gameOverPanel.show(won);
    }

    private onRestartClick(): void { this.showPanel('difficulty'); }
    private onBackToTitleClick(): void { this.showPanel('title'); }
}
