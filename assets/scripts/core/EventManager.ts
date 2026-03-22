import { EventTarget } from 'cc';

/** 全局事件总线 - 各系统间解耦通信 */
export const EventManager = new EventTarget();

/** 游戏事件名称常量 */
export const GameEvents = {
    // 场景切换
    SWITCH_TO_MAP: 'switch-to-map',
    SWITCH_TO_BATTLE: 'switch-to-battle',
    SWITCH_TO_CHEST: 'switch-to-chest',
    SWITCH_TO_SHOP: 'switch-to-shop',
    SWITCH_TO_TITLE: 'switch-to-title',

    // 地图事件
    PLAYER_MOVED: 'player-moved',
    FOG_UPDATED: 'fog-updated',
    MAP_GENERATED: 'map-generated',
    FLOOR_CLEAR: 'floor-clear',
    ENTITY_INTERACT: 'entity-interact',

    // 战斗事件
    BATTLE_START: 'battle-start',
    BATTLE_ROUND: 'battle-round',
    BATTLE_WIN: 'battle-win',
    BATTLE_LOSE: 'battle-lose',

    // 玩家事件
    PLAYER_HURT: 'player-hurt',
    PLAYER_HEAL: 'player-heal',
    PLAYER_LEVEL_UP: 'player-level-up',
    PLAYER_GOLD_CHANGE: 'player-gold-change',
    PLAYER_DIED: 'player-died',

    // UI事件
    HUD_UPDATE: 'hud-update',
    SHOW_TOAST: 'show-toast',
    SHOW_MODAL: 'show-modal',
    HIDE_MODAL: 'hide-modal',

    // 答题事件
    MATH_QUESTION: 'math-question',
    MATH_ANSWER: 'math-answer',

    // 故事事件
    STORY_START: 'story-start',
    STORY_END: 'story-end',

    // 游戏流程
    GAME_START: 'game-start',
    GAME_OVER: 'game-over',
    GAME_WIN: 'game-win',
} as const;
