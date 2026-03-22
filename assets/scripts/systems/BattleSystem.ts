/**
 * BattleSystem - 战斗系统
 * 全自动回合制战斗（玩家先手攻击 → 怪物反击 → 循环）
 */

import { Monsters, Bosses, MonsterData, BossData, randInt } from '../data/GameData';
import { GameState } from '../data/GameState';
import { EventManager, GameEvents } from '../core/EventManager';

export interface BattleRound {
    round: number;
    playerDamage: number;     // 玩家对怪物造成的伤害
    monsterDamage: number;    // 怪物对玩家造成的伤害
    monsterHpLeft: number;    // 怪物剩余HP
    playerHpLeft: number;     // 玩家剩余HP
    isChargeAttack: boolean;  // 是否蓄力攻击
    shieldBlocked: boolean;   // 是否被护盾减免
    monsterDefeated: boolean; // 怪物是否被击败
    playerDefeated: boolean;  // 玩家是否被击败
}

export interface BattleResult {
    won: boolean;
    rounds: BattleRound[];
    totalRounds: number;
    expReward: number;
    goldReward: number;
    monsterData: MonsterData | BossData;
    monsterId: string;
    isBoss: boolean;
}

export class BattleSystem {

    /**
     * 模拟一场完整战斗（预计算所有回合）
     * 返回战斗结果和每回合数据（供 UI 逐帧播放）
     */
    public static simulate(monsterId: string, isBoss: boolean): BattleResult {
        const monsterData = isBoss ? Bosses[monsterId] : Monsters[monsterId];
        if (!monsterData) {
            throw new Error(`Monster not found: ${monsterId}`);
        }

        const playerAtk = GameState.getAtk();
        const playerDef = GameState.getDef();
        let playerHp = GameState.player.hp;
        let monsterHp = monsterData.hp;
        let shieldCount = GameState.player.shieldCount;

        const rounds: BattleRound[] = [];
        let round = 0;

        while (monsterHp > 0 && playerHp > 0) {
            round++;

            // === 玩家攻击 ===
            const playerDamage = Math.max(0, playerAtk - monsterData.def);
            monsterHp = Math.max(0, monsterHp - playerDamage);

            if (monsterHp <= 0) {
                rounds.push({
                    round,
                    playerDamage,
                    monsterDamage: 0,
                    monsterHpLeft: 0,
                    playerHpLeft: playerHp,
                    isChargeAttack: false,
                    shieldBlocked: false,
                    monsterDefeated: true,
                    playerDefeated: false,
                });
                break;
            }

            // === 怪物反击 ===
            let monsterAtk = monsterData.atk;
            let isChargeAttack = false;

            // Boss 蓄力攻击
            if (isBoss) {
                const bossData = monsterData as BossData;
                if (round % bossData.chargeEvery === 0) {
                    monsterAtk *= 2;
                    isChargeAttack = true;
                }
            }

            // 护盾减免
            let shieldBlocked = false;
            let rawDamage = monsterAtk;
            if (shieldCount > 0) {
                rawDamage = Math.ceil(monsterAtk * 0.5);
                shieldCount--;
                shieldBlocked = true;
            }

            const monsterDamage = Math.max(0, rawDamage - playerDef);
            playerHp = Math.max(0, playerHp - monsterDamage);

            rounds.push({
                round,
                playerDamage,
                monsterDamage,
                monsterHpLeft: monsterHp,
                playerHpLeft: playerHp,
                isChargeAttack,
                shieldBlocked,
                monsterDefeated: false,
                playerDefeated: playerHp <= 0,
            });
        }

        // 计算奖励
        const won = monsterHp <= 0;
        const expReward = won ? monsterData.exp : 0;
        const goldReward = won ? randInt(monsterData.gold[0], monsterData.gold[1]) : 0;

        return {
            won,
            rounds,
            totalRounds: rounds.length,
            expReward,
            goldReward,
            monsterData,
            monsterId,
            isBoss,
        };
    }

    /**
     * 检查玩家是否能对怪物造成伤害
     * 如果玩家 ATK <= 怪物 DEF，无法进入战斗
     */
    public static canFight(monsterId: string, isBoss: boolean): boolean {
        const monsterData = isBoss ? Bosses[monsterId] : Monsters[monsterId];
        if (!monsterData) return false;
        return GameState.getAtk() > monsterData.def;
    }

    /**
     * 预测战斗结果（真实之眼功能）
     */
    public static predict(monsterId: string, isBoss: boolean): {
        canWin: boolean;
        estimatedRounds: number;
        playerDamagePerRound: number;
        monsterDamagePerRound: number;
    } {
        const monsterData = isBoss ? Bosses[monsterId] : Monsters[monsterId];
        if (!monsterData) return { canWin: false, estimatedRounds: 0, playerDamagePerRound: 0, monsterDamagePerRound: 0 };

        const pDmg = Math.max(0, GameState.getAtk() - monsterData.def);
        const mDmg = Math.max(0, monsterData.atk - GameState.getDef());

        if (pDmg <= 0) return { canWin: false, estimatedRounds: 999, playerDamagePerRound: 0, monsterDamagePerRound: mDmg };

        const roundsToKill = Math.ceil(monsterData.hp / pDmg);
        const totalDamageTaken = mDmg * (roundsToKill - 1); // 怪物死前一回合不反击
        const canWin = GameState.player.hp > totalDamageTaken;

        return {
            canWin,
            estimatedRounds: roundsToKill,
            playerDamagePerRound: pDmg,
            monsterDamagePerRound: mDmg,
        };
    }

    /**
     * 应用战斗结果到游戏状态
     */
    public static applyResult(result: BattleResult): void {
        if (result.won) {
            // 更新玩家 HP
            const lastRound = result.rounds[result.rounds.length - 1];
            GameState.player.hp = lastRound.playerHpLeft;
            GameState.player.shieldCount = Math.max(0, GameState.player.shieldCount - result.rounds.filter(r => r.shieldBlocked).length);

            // 发放基础奖励
            GameState.addExp(result.expReward);
            GameState.addGold(result.goldReward);

            // 统计
            GameState.stats.monstersKilled++;
            if (result.isBoss) GameState.stats.bossesKilled++;
            GameState.stats.totalDamageDealt += result.rounds.reduce((sum, r) => sum + r.playerDamage, 0);

            EventManager.emit(GameEvents.BATTLE_WIN, result);
        } else {
            GameState.player.hp = 0;
            EventManager.emit(GameEvents.BATTLE_LOSE, result);
            EventManager.emit(GameEvents.PLAYER_DIED);
        }
    }
}
