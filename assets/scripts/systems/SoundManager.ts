/**
 * SoundManager - 音效系统
 * 使用 Web Audio API 合成音效，无需外部音频文件
 */

import { sys } from 'cc';
import { GameState } from '../data/GameState';

class SoundManagerClass {
    private ctx: AudioContext | null = null;
    private bgmInterval: ReturnType<typeof setInterval> | null = null;
    private currentBgmType: string = '';

    private get audioCtx(): AudioContext | null {
        if (!this.ctx && typeof AudioContext !== 'undefined') {
            try {
                this.ctx = new AudioContext();
            } catch {
                // 无法创建 AudioContext
            }
        }
        return this.ctx;
    }

    /** 检查音效是否开启 */
    private get soundEnabled(): boolean {
        return GameState.settings.soundEnabled;
    }
    private get musicEnabled(): boolean {
        return GameState.settings.musicEnabled;
    }

    // ========== 基础音频工具 ==========

    private playTone(freq: number, type: OscillatorType, duration: number, volume: number = 0.15, delay: number = 0): void {
        if (!this.soundEnabled) return;
        const ctx = this.audioCtx;
        if (!ctx) return;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(volume, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + duration + 0.05);
    }

    private playSlide(startFreq: number, endFreq: number, type: OscillatorType, duration: number, volume: number = 0.15, delay: number = 0): void {
        if (!this.soundEnabled) return;
        const ctx = this.audioCtx;
        if (!ctx) return;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(startFreq, ctx.currentTime + delay);
        osc.frequency.exponentialRampToValueAtTime(endFreq, ctx.currentTime + delay + duration);
        gain.gain.setValueAtTime(volume, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + duration + 0.05);
    }

    private playNoise(duration: number, volume: number = 0.05, delay: number = 0): void {
        if (!this.soundEnabled) return;
        const ctx = this.audioCtx;
        if (!ctx) return;

        const bufferSize = Math.floor(ctx.sampleRate * duration);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(volume, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
        source.connect(gain);
        gain.connect(ctx.destination);
        source.start(ctx.currentTime + delay);
    }

    // ========== 游戏音效 ==========

    /** UI 按钮点击 */
    playClick(): void {
        this.playTone(800, 'sine', 0.08, 0.1);
        this.playTone(1200, 'sine', 0.06, 0.08, 0.03);
    }

    /** 脚步声 */
    playStep(): void {
        this.playNoise(0.08, 0.04);
        this.playTone(120, 'triangle', 0.1, 0.06);
    }

    /** 拾取物品 */
    playPickup(): void {
        // C-E-G 上行三连音
        this.playTone(523, 'sine', 0.1, 0.12);
        this.playTone(659, 'sine', 0.1, 0.12, 0.08);
        this.playTone(784, 'sine', 0.15, 0.12, 0.16);
    }

    /** 传送门出现 */
    playPortalAppear(): void {
        this.playSlide(200, 800, 'sine', 0.4, 0.1);
        this.playSlide(300, 600, 'triangle', 0.5, 0.06, 0.1);
    }

    /** 传送 */
    playPortalTeleport(): void {
        this.playSlide(1200, 200, 'sine', 0.3, 0.12);
        this.playSlide(800, 1600, 'sine', 0.3, 0.1, 0.2);
        this.playNoise(0.1, 0.04);
    }

    /** 隐藏墙壁发现 */
    playHiddenWall(): void {
        this.playTone(400, 'triangle', 0.15, 0.1);
        this.playTone(600, 'triangle', 0.15, 0.1, 0.1);
        this.playTone(800, 'triangle', 0.2, 0.12, 0.2);
    }

    /** 答对 */
    playCorrect(): void {
        this.playTone(523, 'sine', 0.1, 0.12);
        this.playTone(784, 'sine', 0.2, 0.15, 0.1);
    }

    /** 答错 */
    playWrong(): void {
        this.playTone(300, 'sawtooth', 0.15, 0.08);
        this.playTone(200, 'sawtooth', 0.3, 0.1, 0.1);
    }

    /** 战斗开始 */
    playBattleStart(): void {
        this.playTone(330, 'sawtooth', 0.1, 0.1);
        this.playTone(440, 'sawtooth', 0.1, 0.1, 0.1);
        this.playTone(550, 'sawtooth', 0.15, 0.12, 0.2);
        this.playNoise(0.1, 0.05, 0.3);
    }

    /** 玩家攻击 */
    playPlayerAttack(): void {
        this.playSlide(800, 200, 'sawtooth', 0.15, 0.1);
        this.playNoise(0.1, 0.06, 0.05);
    }

    /** 怪物攻击 */
    playEnemyAttack(): void {
        this.playSlide(200, 600, 'square', 0.12, 0.08);
        this.playNoise(0.08, 0.05, 0.05);
    }

    /** 战斗胜利 */
    playBattleVictory(): void {
        // C-E-G-C' 凯旋旋律
        this.playTone(523, 'sine', 0.15, 0.12);
        this.playTone(659, 'sine', 0.15, 0.12, 0.12);
        this.playTone(784, 'sine', 0.15, 0.12, 0.24);
        this.playTone(1047, 'sine', 0.3, 0.15, 0.36);
    }

    /** Boss 登场 */
    playBossAppear(): void {
        this.playTone(80, 'sawtooth', 0.5, 0.12);
        this.playTone(100, 'sawtooth', 0.4, 0.1, 0.2);
        this.playNoise(0.3, 0.06, 0.1);
    }

    /** 战斗失败 */
    playBattleDefeat(): void {
        this.playSlide(400, 100, 'sawtooth', 0.6, 0.1);
        this.playTone(150, 'sine', 0.4, 0.08, 0.3);
    }

    /** 宝箱发现 */
    playChestFind(): void {
        this.playTone(440, 'triangle', 0.1, 0.1);
        this.playTone(554, 'triangle', 0.15, 0.12, 0.08);
    }

    /** 宝箱打开 */
    playChestOpen(): void {
        this.playTone(523, 'sine', 0.1, 0.1);
        this.playTone(659, 'sine', 0.1, 0.1, 0.08);
        this.playTone(784, 'sine', 0.1, 0.1, 0.16);
        this.playTone(1047, 'sine', 0.2, 0.15, 0.24);
    }

    /** 商店进入 */
    playShopEnter(): void {
        this.playTone(600, 'sine', 0.15, 0.08);
        this.playTone(700, 'sine', 0.1, 0.08, 0.1);
        this.playTone(800, 'sine', 0.15, 0.1, 0.18);
    }

    /** 购买成功 */
    playBuySuccess(): void {
        this.playTone(880, 'sine', 0.1, 0.1);
        this.playTone(1100, 'sine', 0.15, 0.12, 0.08);
    }

    /** 砍价成功 */
    playBargainSuccess(): void {
        this.playTone(523, 'triangle', 0.1, 0.1);
        this.playTone(784, 'triangle', 0.1, 0.12, 0.08);
        this.playTone(1047, 'triangle', 0.2, 0.15, 0.16);
    }

    /** 过关 */
    playFloorClear(): void {
        this.playTone(523, 'sine', 0.15, 0.12);
        this.playTone(659, 'sine', 0.15, 0.12, 0.12);
        this.playTone(784, 'sine', 0.15, 0.12, 0.24);
        this.playTone(1047, 'sine', 0.4, 0.15, 0.36);
    }

    /** 升级 */
    playLevelUp(): void {
        // C-D-E-G-A-C' 上行旋律
        const notes = [523, 587, 659, 784, 880, 1047];
        notes.forEach((freq, i) => {
            this.playTone(freq, 'sine', 0.12, 0.12, i * 0.1);
        });
    }

    /** 通关 */
    playGameComplete(): void {
        const melody = [523, 659, 784, 1047, 784, 1047, 1319];
        melody.forEach((freq, i) => {
            this.playTone(freq, 'sine', 0.2, 0.12, i * 0.15);
        });
    }

    /** 游戏结束 */
    playGameOver(): void {
        this.playSlide(400, 80, 'sawtooth', 0.8, 0.1);
        this.playTone(100, 'sine', 0.6, 0.08, 0.4);
    }

    /** 护盾格挡 */
    playShieldBlock(): void {
        this.playTone(300, 'triangle', 0.1, 0.1);
        this.playTone(500, 'triangle', 0.15, 0.12, 0.05);
    }

    /** 无法行动 */
    playBlocked(): void {
        this.playTone(200, 'square', 0.1, 0.06);
    }

    /** 打字机效果 */
    playTypewriter(): void {
        this.playTone(600 + Math.random() * 200, 'sine', 0.02, 0.03);
    }

    /** 剧情推进 */
    playStoryAdvance(): void {
        this.playTone(440, 'sine', 0.08, 0.06);
    }

    /** 开门 */
    playDoorOpen(): void {
        this.playSlide(200, 400, 'triangle', 0.2, 0.08);
    }

    // ========== BGM 系统 ==========

    /** 地图探索 BGM */
    startMapBgm(): void {
        if (!this.musicEnabled) return;
        if (this.currentBgmType === 'map') return;
        this.stopBgm();
        this.currentBgmType = 'map';

        // C小调旋律循环
        const melody = [261, 311, 349, 392, 349, 311, 261, 233];
        let noteIdx = 0;

        this.bgmInterval = setInterval(() => {
            if (!this.musicEnabled) { this.stopBgm(); return; }
            this.playTone(melody[noteIdx % melody.length], 'triangle', 0.3, 0.04);
            this.playTone(melody[noteIdx % melody.length] / 2, 'sine', 0.4, 0.02, 0.05);
            noteIdx++;
        }, 500);
    }

    /** 战斗 BGM */
    startBattleBgm(): void {
        if (!this.musicEnabled) return;
        if (this.currentBgmType === 'battle') return;
        this.stopBgm();
        this.currentBgmType = 'battle';

        const melody = [330, 392, 440, 494, 523, 494, 440, 392];
        let noteIdx = 0;

        this.bgmInterval = setInterval(() => {
            if (!this.musicEnabled) { this.stopBgm(); return; }
            this.playTone(melody[noteIdx % melody.length], 'sawtooth', 0.12, 0.04);
            // 鼓点
            if (noteIdx % 2 === 0) this.playNoise(0.05, 0.03);
            this.playTone(melody[noteIdx % melody.length] / 4, 'square', 0.15, 0.02);
            noteIdx++;
        }, 250);
    }

    /** Boss 战 BGM */
    startBossBgm(): void {
        if (!this.musicEnabled) return;
        if (this.currentBgmType === 'boss') return;
        this.stopBgm();
        this.currentBgmType = 'boss';

        const melody = [196, 233, 261, 294, 261, 233, 196, 175];
        let noteIdx = 0;

        this.bgmInterval = setInterval(() => {
            if (!this.musicEnabled) { this.stopBgm(); return; }
            this.playTone(melody[noteIdx % melody.length], 'sawtooth', 0.15, 0.05);
            this.playTone(melody[noteIdx % melody.length] / 2, 'square', 0.18, 0.03);
            // 沉重鼓点
            if (noteIdx % 2 === 0) this.playNoise(0.08, 0.04);
            noteIdx++;
        }, 300);
    }

    /** 停止 BGM */
    stopBgm(): void {
        if (this.bgmInterval !== null) {
            clearInterval(this.bgmInterval);
            this.bgmInterval = null;
        }
        this.currentBgmType = '';
    }

    /** 恢复音频上下文（用于用户交互后激活） */
    resumeAudioContext(): void {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    /** 切换背景音乐开关 */
    toggleBgm(): void {
        GameState.settings.musicEnabled = !GameState.settings.musicEnabled;
        if (!GameState.settings.musicEnabled) {
            this.stopBgm();
        } else {
            this.startMapBgm();
        }
        GameState.saveGame();
    }

    /** 切换音效开关 */
    toggleSfx(): void {
        GameState.settings.soundEnabled = !GameState.settings.soundEnabled;
        GameState.saveGame();
    }

    /** 背景音乐是否静音 */
    isBgmMuted(): boolean {
        return !GameState.settings.musicEnabled;
    }

    /** 音效是否静音 */
    isSfxMuted(): boolean {
        return !GameState.settings.soundEnabled;
    }
}

/** 全局单例 */
export const SoundManager = new SoundManagerClass();
