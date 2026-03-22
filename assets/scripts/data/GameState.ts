/**
 * GameState - 游戏状态管理
 * 管理玩家属性、统计、存档/读档
 */

import { sys } from 'cc';
import { Difficulty, LevelExpTable, Equipments, Items, randInt } from './GameData';
import { EventManager, GameEvents } from '../core/EventManager';

const SAVE_KEY = 'math_dungeon_save';

export interface PlayerState {
    level: number;
    exp: number;
    hp: number;
    maxHp: number;
    baseAtk: number;
    baseDef: number;
    gold: number;
    redKeys: number;
    yellowKeys: number;  // 传送石
    visionRange: number;
    floor: number;
    x: number;
    y: number;
    shieldCount: number;
    hasEyeOfTruth: boolean;
    shopPurchases: Record<string, number>;
    shopRefreshCount: number;  // 当前楼层的商店刷新次数
}

export interface GameStats {
    monstersKilled: number;
    bossesKilled: number;
    questionsAnswered: number;
    questionsCorrect: number;
    chestsOpened: number;
    goldEarned: number;
    goldSpent: number;
    floorsCleared: number;
    totalDamageDealt: number;
    totalDamageTaken: number;
}

export interface GameSettings {
    soundEnabled: boolean;
    musicEnabled: boolean;
    difficulty: Difficulty;
    answerMode: 'choice' | 'input';  // 选择题 or 输入题
}

class GameStateManager {
    public player: PlayerState = this.createDefaultPlayer();
    public stats: GameStats = this.createDefaultStats();
    public settings: GameSettings = this.createDefaultSettings();
    public isGameActive: boolean = false;

    /** 创建默认玩家状态 */
    private createDefaultPlayer(): PlayerState {
        return {
            level: 1,
            exp: 0,
            hp: 100,
            maxHp: 100,
            baseAtk: 8,
            baseDef: 3,
            gold: 0,
            redKeys: 1,
            yellowKeys: 2,
            visionRange: 1,
            floor: 1,
            x: 0,
            y: 0,
            shieldCount: 0,
            hasEyeOfTruth: false,
            shopPurchases: {},
            shopRefreshCount: 0,
        };
    }

    /** 创建默认统计数据 */
    private createDefaultStats(): GameStats {
        return {
            monstersKilled: 0,
            bossesKilled: 0,
            questionsAnswered: 0,
            questionsCorrect: 0,
            chestsOpened: 0,
            goldEarned: 0,
            goldSpent: 0,
            floorsCleared: 0,
            totalDamageDealt: 0,
            totalDamageTaken: 0,
        };
    }

    /** 创建默认设置 */
    private createDefaultSettings(): GameSettings {
        return {
            soundEnabled: true,
            musicEnabled: true,
            difficulty: 'easy',
            answerMode: 'choice',
        };
    }

    /** 开始新游戏 */
    public newGame(difficulty: Difficulty): void {
        this.player = this.createDefaultPlayer();
        this.stats = this.createDefaultStats();
        this.settings.difficulty = difficulty;
        this.isGameActive = true;
    }

    /** 获取有效攻击力（基础 + 当前层级加成） */
    public getAtk(): number {
        return this.player.baseAtk;
    }

    /** 获取有效防御力 */
    public getDef(): number {
        return this.player.baseDef;
    }

    /** 吸收装备属性 */
    public absorbEquipment(equipId: string): void {
        const equip = Equipments[equipId];
        if (!equip) return;

        this.player.baseAtk += equip.atkBonus;
        this.player.baseDef += equip.defBonus;
        this.player.visionRange += equip.visionBonus;

        EventManager.emit(GameEvents.HUD_UPDATE);
        EventManager.emit(GameEvents.SHOW_TOAST, `吸收了 ${equip.emoji} ${equip.name}！${equip.desc}`);
    }

    /** 使用消耗品 */
    public useItem(itemId: string): boolean {
        const item = Items[itemId];
        if (!item) return false;

        switch (item.effect) {
            case 'heal30':
            case 'heal60': {
                const healAmount = item.value ?? 0;
                this.heal(healAmount);
                return true;
            }
            case 'redKey':
                this.player.redKeys += 1;
                EventManager.emit(GameEvents.HUD_UPDATE);
                return true;
            case 'teleport':
                this.player.yellowKeys += 1;
                EventManager.emit(GameEvents.HUD_UPDATE);
                return true;
            case 'shield':
                this.player.shieldCount += item.value ?? 3;
                EventManager.emit(GameEvents.SHOW_TOAST, `获得 ${item.value} 层护盾！`);
                EventManager.emit(GameEvents.HUD_UPDATE);
                return true;
            default:
                return false;
        }
    }

    /** 受伤 */
    public takeDamage(amount: number): number {
        let finalDamage = amount;

        // 护盾减免
        if (this.player.shieldCount > 0) {
            finalDamage = Math.ceil(amount * 0.5);
            this.player.shieldCount -= 1;
        }

        this.player.hp = Math.max(0, this.player.hp - finalDamage);
        this.stats.totalDamageTaken += finalDamage;

        EventManager.emit(GameEvents.PLAYER_HURT, finalDamage);
        EventManager.emit(GameEvents.HUD_UPDATE);

        if (this.player.hp <= 0) {
            EventManager.emit(GameEvents.PLAYER_DIED);
        }

        return finalDamage;
    }

    /** 治疗 */
    public heal(amount: number): void {
        const oldHp = this.player.hp;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + amount);
        const actualHeal = this.player.hp - oldHp;
        if (actualHeal > 0) {
            EventManager.emit(GameEvents.PLAYER_HEAL, actualHeal);
            EventManager.emit(GameEvents.HUD_UPDATE);
        }
    }

    /** 获得经验值，返回是否升级 */
    public addExp(amount: number): boolean {
        this.player.exp += amount;
        let leveledUp = false;

        while (
            this.player.level < LevelExpTable.length - 1 &&
            this.player.exp >= LevelExpTable[this.player.level + 1]
        ) {
            this.player.exp -= LevelExpTable[this.player.level + 1];
            this.player.level += 1;

            // 升级属性提升
            const hpGain = randInt(8, 15);
            const atkGain = randInt(1, 3);
            const defGain = randInt(1, 2);

            this.player.maxHp += hpGain;
            this.player.hp += hpGain;
            this.player.baseAtk += atkGain;
            this.player.baseDef += defGain;

            leveledUp = true;
            EventManager.emit(GameEvents.PLAYER_LEVEL_UP, {
                level: this.player.level,
                hpGain,
                atkGain,
                defGain,
            });
        }

        EventManager.emit(GameEvents.HUD_UPDATE);
        return leveledUp;
    }

    /** 获得金币 */
    public addGold(amount: number): void {
        this.player.gold += amount;
        this.stats.goldEarned += amount;
        EventManager.emit(GameEvents.PLAYER_GOLD_CHANGE, amount);
        EventManager.emit(GameEvents.HUD_UPDATE);
    }

    /** 花费金币 */
    public spendGold(amount: number): boolean {
        if (this.player.gold < amount) return false;
        this.player.gold -= amount;
        this.stats.goldSpent += amount;
        EventManager.emit(GameEvents.HUD_UPDATE);
        return true;
    }

    /** 升级到下一层 */
    public nextFloor(): void {
        this.player.floor += 1;
        this.stats.floorsCleared += 1;

        // 每层恢复20HP
        this.heal(20);

        // 重置商店刷新次数
        this.player.shopRefreshCount = 0;

        EventManager.emit(GameEvents.HUD_UPDATE);
    }

    /** 获得下一级所需经验 */
    public getExpToNextLevel(): number {
        if (this.player.level >= LevelExpTable.length - 1) return 999999;
        return LevelExpTable[this.player.level + 1];
    }

    /** 答题记录 */
    public recordAnswer(correct: boolean): void {
        this.stats.questionsAnswered += 1;
        if (correct) {
            this.stats.questionsCorrect += 1;
        }
    }

    /** 正确率 */
    public getAccuracy(): number {
        if (this.stats.questionsAnswered === 0) return 0;
        return Math.round((this.stats.questionsCorrect / this.stats.questionsAnswered) * 100);
    }

    // ========== 存档系统 ==========

    /** 保存游戏 */
    public saveGame(): void {
        const data = {
            player: this.player,
            stats: this.stats,
            settings: this.settings,
            version: 1,
        };
        sys.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    }

    /** 加载游戏 */
    public loadGame(): boolean {
        const raw = sys.localStorage.getItem(SAVE_KEY);
        if (!raw) return false;

        try {
            const data = JSON.parse(raw);
            if (data.version !== 1) return false;

            this.player = { ...this.createDefaultPlayer(), ...data.player };
            this.stats = { ...this.createDefaultStats(), ...data.stats };
            this.settings = { ...this.createDefaultSettings(), ...data.settings };
            this.isGameActive = true;
            return true;
        } catch {
            return false;
        }
    }

    /** 是否有存档 */
    public hasSave(): boolean {
        return sys.localStorage.getItem(SAVE_KEY) !== null &&
               sys.localStorage.getItem(SAVE_KEY) !== '';
    }

    /** 删除存档 */
    public deleteSave(): void {
        sys.localStorage.removeItem(SAVE_KEY);
    }
}

/** 全局单例 */
export const GameState = new GameStateManager();
