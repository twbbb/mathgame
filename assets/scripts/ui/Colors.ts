/**
 * Colors - 游戏颜色常量
 * 🌈 暖色彩虹风格 — 地图纹理 fallback + UI 全局色
 */

import { Color } from 'cc';

export const COLORS = {
    // === 迷宫地图纹理 fallback（与 tile 暖色风格一致）===
    WALL:       new Color(140, 100, 75),    // 暖巧克力棕墙壁
    WALL_LIGHT: new Color(185, 150, 115),   // 蜂蜜暖棕亮墙
    WALL_DARK:  new Color(100, 72, 52),     // 深巧克力暗墙
    FLOOR:      new Color(252, 242, 218),   // 暖奶油地板（更偏黄暖色，与外围杏色区分）
    PLAYER:     new Color(255, 160, 80),    // 暖橙色玩家
    ENEMY:      new Color(255, 110, 100),   // 暖红色敌人
    CHEST:      new Color(255, 210, 60),    // 暖金色宝箱
    SHOP:       new Color(160, 210, 130),   // 暖黄绿商店
    STAIRS:     new Color(230, 185, 140),   // 暖金楼梯
    HIDDEN:     new Color(140, 100, 75),    // 隐藏墙（同墙壁）
    BOSS:       new Color(255, 90, 70),     // 珊瑚红 Boss
    DOOR:       new Color(255, 200, 140),   // 暖杏色传送门
    PICKUP:     new Color(140, 220, 130),   // 暖绿拾取物
    FOG:        new Color(85, 65, 50),      // 深暖棕迷雾
    VISITED:    new Color(225, 215, 195),   // 暖米色已访问

    // === UI 全局色 ===
    BG:         new Color(255, 248, 235),   // 暖奶油背景
    BTN:        new Color(255, 130, 110),   // 珊瑚色按钮
    BTN_HOVER:  new Color(255, 160, 60),    // 暖橙悬停
    PANEL_BG:   new Color(255, 245, 230, 240), // 面板半透明暖白
} as const;
