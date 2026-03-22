/**
 * GameData - 游戏静态数据表
 * 包含怪物、Boss、装备、道具、升级经验等所有游戏配置
 */

// ========== 类型定义 ==========

export interface MonsterData {
    name: string;
    emoji: string;
    img: string;
    hp: number;
    atk: number;
    def: number;
    exp: number;
    gold: [number, number]; // [min, max]
}

export interface BossData extends MonsterData {
    chargeEvery: number; // 蓄力攻击间隔回合数
}

export interface EquipmentData {
    name: string;
    emoji: string;
    tier: number;
    atkBonus: number;
    defBonus: number;
    visionBonus: number;
    desc: string;
    price: number;
}

export interface ItemData {
    name: string;
    emoji: string;
    desc: string;
    price: number;
    effect: string; // heal30 | heal60 | redKey | teleport | bomb | shield
    value?: number;
}

export interface SpecialItemData {
    name: string;
    emoji: string;
    desc: string;
    price: number;
    effect: string;
}

export type Difficulty = 'easy' | 'medium' | 'hard';

// ========== 怪物数据 ==========

export const Monsters: Record<string, MonsterData> = {
    // 第1-2层（新手区）— 弱小生物
    worm:       { name: '蠕虫',     emoji: '🐛', img: 'amorphous/slime_creature',  hp: 12, atk: 5,  def: 1, exp: 6,   gold: [3, 6]   },
    bee:        { name: '蜜蜂',     emoji: '🐝', img: 'animals/bat',               hp: 10, atk: 6,  def: 0, exp: 5,   gold: [2, 5]   },
    pig:        { name: '猪怪',     emoji: '🐷', img: 'animals/rat',               hp: 15, atk: 5,  def: 1, exp: 7,   gold: [3, 7]   },
    octopus:    { name: '章鱼',     emoji: '🐙', img: 'animals/emperor_scorpion',  hp: 14, atk: 7,  def: 1, exp: 8,   gold: [4, 7]   },
    fireWorm:   { name: '火蠕虫',   emoji: '🔥', img: 'animals/black_mamba',       hp: 20, atk: 8,  def: 3, exp: 10,  gold: [5, 9]   },

    // 第3-4层（中前期）— 中等怪物
    yellowDog:  { name: '黄犬',     emoji: '🐕', img: 'animals/hound',             hp: 25, atk: 12, def: 3, exp: 16,  gold: [8, 15]  },
    greenDog:   { name: '绿犬',     emoji: '🐶', img: 'animals/hell_hound',        hp: 22, atk: 10, def: 5, exp: 14,  gold: [7, 13]  },
    blueSpider: { name: '蓝蜘蛛',   emoji: '🕷️', img: 'animals/jumping_spider',    hp: 18, atk: 14, def: 2, exp: 15,  gold: [8, 14]  },
    thunderBall:{ name: '雷球',     emoji: '⚡', img: 'animals/scorpion',           hp: 20, atk: 13, def: 2, exp: 13,  gold: [7, 12]  },
    pinkSpider: { name: '粉蜘蛛',   emoji: '🕸️', img: 'fungi_plants/wandering_mushroom', hp: 24, atk: 11, def: 4, exp: 15, gold: [8, 13] },
    fireSpider: { name: '火蜘蛛',   emoji: '🔥', img: 'unique/arachne',            hp: 28, atk: 10, def: 3, exp: 14,  gold: [10, 18] },

    // 第5-6层（中后期）— 精英怪物
    redRadar:   { name: '红色雷达', emoji: '📡', img: 'humanoids/orcs/orc_warrior', hp: 35, atk: 16, def: 6, exp: 22,  gold: [12, 20] },
    blueRadar:  { name: '蓝色雷达', emoji: '📡', img: 'nonliving/iron_golem',      hp: 30, atk: 18, def: 4, exp: 24,  gold: [14, 22] },
    blueRobot:  { name: '蓝色机器人', emoji: '🤖', img: 'humanoids/ogre_mage',    hp: 32, atk: 20, def: 5, exp: 26,  gold: [15, 25] },
    redRobot:   { name: '红色机器人', emoji: '🤖', img: 'humanoids/goblin',        hp: 40, atk: 17, def: 7, exp: 25,  gold: [14, 22] },

    // 第7-8层（终局）— 强力怪物
    greenRobot: { name: '精英机器人', emoji: '🤖', img: 'dragons/fire_dragon',     hp: 48, atk: 22, def: 9, exp: 32,  gold: [18, 30] },
};

// ========== Boss数据 ==========

export const Bosses: Record<string, BossData> = {
    octopusKing: {
        name: '章鱼王', emoji: '🐙', img: 'demons/shadow_demon',
        hp: 80, atk: 14, def: 6, exp: 60, gold: [30, 50],
        chargeEvery: 4,
    },
    pigKing: {
        name: '猪王', emoji: '🐷', img: 'demons/red_devil',
        hp: 110, atk: 18, def: 7, exp: 90, gold: [40, 70],
        chargeEvery: 3,
    },
    dogKing: {
        name: '犬王', emoji: '🐕', img: 'undead/ancient_champion',
        hp: 160, atk: 24, def: 10, exp: 140, gold: [60, 100],
        chargeEvery: 3,
    },
    robotKing: {
        name: '机器人首领', emoji: '🤖', img: 'undead/vampire_knight',
        hp: 220, atk: 30, def: 14, exp: 200, gold: [80, 150],
        chargeEvery: 3,
    },
};

// ========== 层级-怪物映射 ==========

export const FloorMonsters: Record<number, string[]> = {
    1: ['worm', 'bee', 'pig'],
    2: ['worm', 'bee', 'pig', 'octopus', 'fireWorm'],
    3: ['yellowDog', 'greenDog', 'blueSpider', 'thunderBall'],
    4: ['yellowDog', 'greenDog', 'blueSpider', 'thunderBall', 'pinkSpider', 'fireSpider'],
    5: ['redRadar', 'blueRadar', 'blueRobot', 'redRobot'],
    6: ['redRadar', 'blueRadar', 'blueRobot', 'redRobot'],
    7: ['greenRobot'],
    8: ['greenRobot'],
};

// ========== 层级-Boss映射 ==========

export const FloorBoss: Record<number, string> = {
    2: 'octopusKing',
    4: 'pigKing',
    6: 'dogKing',
    8: 'robotKing',
};

// ========== 装备数据 ==========

export const Equipments: Record<string, EquipmentData> = {
    // 武器
    woodSword:    { name: '木剑',     emoji: '🗡️', tier: 1, atkBonus: 3,  defBonus: 0, visionBonus: 0, desc: '攻击+3',     price: 15  },
    ironSword:    { name: '铁剑',     emoji: '⚔️', tier: 2, atkBonus: 6,  defBonus: 0, visionBonus: 0, desc: '攻击+6',     price: 35  },
    magicStaff:   { name: '魔法杖',   emoji: '🪄', tier: 3, atkBonus: 10, defBonus: 0, visionBonus: 0, desc: '攻击+10',    price: 60  },
    flameSword:   { name: '炎之剑',   emoji: '🔥', tier: 4, atkBonus: 15, defBonus: 0, visionBonus: 0, desc: '攻击+15',    price: 100 },

    // 防具
    leatherArmor: { name: '皮甲',     emoji: '🥋', tier: 1, atkBonus: 0, defBonus: 3,  visionBonus: 0, desc: '防御+3',     price: 15  },
    chainMail:    { name: '锁子甲',   emoji: '🛡️', tier: 2, atkBonus: 0, defBonus: 6,  visionBonus: 0, desc: '防御+6',     price: 35  },
    plateArmor:   { name: '板甲',     emoji: '🔰', tier: 3, atkBonus: 0, defBonus: 10, visionBonus: 0, desc: '防御+10',    price: 60  },
    dragonScale:  { name: '龙鳞甲',   emoji: '🐉', tier: 4, atkBonus: 0, defBonus: 14, visionBonus: 0, desc: '防御+14',    price: 100 },

    // 饰品
    powerRing:    { name: '力量之戒', emoji: '💍', tier: 2, atkBonus: 4, defBonus: 2,  visionBonus: 0, desc: '攻击+4 防御+2', price: 40  },
    guardAmulet:  { name: '守护项链', emoji: '📿', tier: 3, atkBonus: 3, defBonus: 7,  visionBonus: 0, desc: '攻击+3 防御+7', price: 55  },
    wisdomCrown:  { name: '智慧王冠', emoji: '👑', tier: 4, atkBonus: 8, defBonus: 8,  visionBonus: 0, desc: '攻击+8 防御+8', price: 90  },

    // 视野
    lantern:      { name: '探索灯笼', emoji: '🏮', tier: 2, atkBonus: 0, defBonus: 0, visionBonus: 1, desc: '视野+1',     price: 30  },
    eagleCharm:   { name: '鹰眼护符', emoji: '🦅', tier: 3, atkBonus: 0, defBonus: 0, visionBonus: 2, desc: '视野+2',     price: 55  },
};

// ========== 消耗品数据 ==========

export const Items: Record<string, ItemData> = {
    hpPotion:     { name: '红药水',   emoji: '🧪', desc: '恢复30HP',                price: 15, effect: 'heal30',   value: 30 },
    hpPotionL:    { name: '大红药水', emoji: '🧪', desc: '恢复60HP',                price: 30, effect: 'heal60',   value: 60 },
    redKey:       { name: '红钥匙',   emoji: '🔑', desc: '打开宝箱',                price: 20, effect: 'redKey'           },
    teleportStone:{ name: '传送石',   emoji: '🔮', desc: '使用传送门',               price: 15, effect: 'teleport'         },
    bomb:         { name: '炸弹',     emoji: '💣', desc: '对怪物造成30伤害',          price: 25, effect: 'bomb',     value: 30 },
    shieldScroll: { name: '护盾卷轴', emoji: '🛡️', desc: '获得3层护盾(每层减免50%)', price: 40, effect: 'shield',   value: 3  },
};

// ========== 特殊道具 ==========

export const SpecialItems: Record<string, SpecialItemData> = {
    eyeOfTruth:    { name: '真实之眼', emoji: '👁️', desc: '战斗预测', price: 40, effect: 'eyeOfTruth'    },
    mapScroll:     { name: '地图卷轴', emoji: '🗺️', desc: '揭示当前层全部地图',         price: 45, effect: 'mapScroll'     },
    stairCompass:  { name: '楼梯罗盘', emoji: '🧭', desc: '显示楼梯位置',               price: 20, effect: 'stairCompass'  },
};

// ========== 升级经验表 ==========

export const LevelExpTable: number[] = [
    0,    // Lv0 (不存在)
    0,    // Lv1 -> 起始
    20,   // Lv1->Lv2
    50,   // Lv2->Lv3
    100,  // Lv3->Lv4
    170,  // Lv4->Lv5
    260,  // Lv5->Lv6
    380,  // Lv6->Lv7
    530,  // Lv7->Lv8
    720,  // Lv8->Lv9
    999999, // Lv9 MAX
];

// ========== 迷宫尺寸映射 ==========

export interface FloorConfig {
    logicalSize: number;  // 逻辑迷宫尺寸
    renderSize: number;   // 实际渲染尺寸 (2*logicalSize+1)
    cellPixels: number;   // 格子像素大小
    monsterCount: number; // 怪物数量
    chestCount: number;   // 宝箱数量
    shopCount: number;    // 商店数量
    portalCount: number;  // 传送门数量
}

export const FloorConfigs: Record<number, FloorConfig> = {
    1: { logicalSize: 6,  renderSize: 13, cellPixels: 72, monsterCount: 3,  chestCount: 2, shopCount: 1, portalCount: 1 },
    2: { logicalSize: 10, renderSize: 21, cellPixels: 64, monsterCount: 5,  chestCount: 3, shopCount: 1, portalCount: 2 },
    3: { logicalSize: 15, renderSize: 31, cellPixels: 56, monsterCount: 7,  chestCount: 3, shopCount: 2, portalCount: 2 },
    4: { logicalSize: 15, renderSize: 31, cellPixels: 56, monsterCount: 8,  chestCount: 4, shopCount: 2, portalCount: 3 },
    5: { logicalSize: 20, renderSize: 41, cellPixels: 50, monsterCount: 10, chestCount: 4, shopCount: 2, portalCount: 3 },
    6: { logicalSize: 20, renderSize: 41, cellPixels: 50, monsterCount: 12, chestCount: 5, shopCount: 2, portalCount: 4 },
    7: { logicalSize: 25, renderSize: 51, cellPixels: 46, monsterCount: 14, chestCount: 5, shopCount: 3, portalCount: 4 },
    8: { logicalSize: 25, renderSize: 51, cellPixels: 46, monsterCount: 16, chestCount: 6, shopCount: 3, portalCount: 5 },
};

// ========== 宝箱掉落权重表 ==========

export interface LootEntry {
    type: 'equipment' | 'item' | 'gold' | 'special';
    id?: string;
    weight: number;
    goldRange?: [number, number];
}

export function getChestLoot(floor: number): LootEntry[] {
    const loot: LootEntry[] = [
        { type: 'gold', weight: 30, goldRange: [10 + floor * 5, 20 + floor * 10] },
        { type: 'item', id: 'hpPotion',      weight: 20 },
        { type: 'item', id: 'redKey',         weight: 15 },
        { type: 'item', id: 'teleportStone',  weight: 10 },
    ];

    if (floor >= 2) {
        loot.push({ type: 'item', id: 'hpPotionL', weight: 12 });
        loot.push({ type: 'item', id: 'bomb', weight: 8 });
    }
    if (floor >= 3) {
        loot.push({ type: 'item', id: 'shieldScroll', weight: 6 });
    }

    // 装备掉落
    if (floor <= 2) {
        loot.push({ type: 'equipment', id: 'woodSword', weight: 10 });
        loot.push({ type: 'equipment', id: 'leatherArmor', weight: 10 });
    }
    if (floor >= 2 && floor <= 4) {
        loot.push({ type: 'equipment', id: 'ironSword', weight: 8 });
        loot.push({ type: 'equipment', id: 'chainMail', weight: 8 });
        loot.push({ type: 'equipment', id: 'lantern', weight: 6 });
        loot.push({ type: 'equipment', id: 'powerRing', weight: 5 });
    }
    if (floor >= 4 && floor <= 6) {
        loot.push({ type: 'equipment', id: 'magicStaff', weight: 6 });
        loot.push({ type: 'equipment', id: 'plateArmor', weight: 6 });
        loot.push({ type: 'equipment', id: 'eagleCharm', weight: 5 });
        loot.push({ type: 'equipment', id: 'guardAmulet', weight: 5 });
    }
    if (floor >= 6) {
        loot.push({ type: 'equipment', id: 'flameSword', weight: 4 });
        loot.push({ type: 'equipment', id: 'dragonScale', weight: 4 });
        loot.push({ type: 'equipment', id: 'wisdomCrown', weight: 3 });
    }

    return loot;
}

// ========== 工具函数 ==========

/** 在 [min, max] 范围内随机整数 */
export function randInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** 按权重随机选择 */
export function weightedRandom<T extends { weight: number }>(items: T[]): T {
    const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
    let roll = Math.random() * totalWeight;
    for (const item of items) {
        roll -= item.weight;
        if (roll <= 0) return item;
    }
    return items[items.length - 1];
}

/** 打乱数组 */
export function shuffle<T>(arr: T[]): T[] {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

// ========== 商店商品池 ==========

export interface ShopItem {
    type: 'item' | 'equipment' | 'special';
    id: string;
    name: string;
    emoji: string;
    desc: string;
    price: number;
    canBargain: boolean;
}

/** 根据层数生成商店物品池 */
export function getShopItems(floor: number, stairsFound: boolean = false): ShopItem[] {
    const pool: ShopItem[] = [];

    // 消耗品（每层都有）
    pool.push({ type: 'item', id: 'hpPotion', name: '红药水', emoji: '🧪', desc: '恢复30HP', price: 15, canBargain: true });
    pool.push({ type: 'item', id: 'redKey', name: '钥匙', emoji: '🔑', desc: '打开宝箱', price: 20, canBargain: true });
    pool.push({ type: 'item', id: 'teleportStone', name: '传送石', emoji: '🔮', desc: '使用传送门', price: 15, canBargain: true });

    if (floor >= 2) {
        pool.push({ type: 'item', id: 'hpPotionL', name: '大红药水', emoji: '🩸', desc: '恢复60HP', price: 30, canBargain: true });
        pool.push({ type: 'item', id: 'bomb', name: '炸弹', emoji: '💣', desc: '对怪物造成30伤害', price: 25, canBargain: true });
    }
    if (floor >= 3) {
        pool.push({ type: 'item', id: 'shieldScroll', name: '护盾卷轴', emoji: '🛡️', desc: '获得3层护盾', price: 40, canBargain: true });
    }

    // 装备（按层级分）
    if (floor <= 3) {
        pool.push({ type: 'equipment', id: 'woodSword', name: '木剑', emoji: '🗡️', desc: '攻击+3', price: 15, canBargain: true });
        pool.push({ type: 'equipment', id: 'leatherArmor', name: '皮甲', emoji: '🥋', desc: '防御+3', price: 15, canBargain: true });
    }
    if (floor >= 2 && floor <= 5) {
        pool.push({ type: 'equipment', id: 'ironSword', name: '铁剑', emoji: '⚔️', desc: '攻击+6', price: 35, canBargain: true });
        pool.push({ type: 'equipment', id: 'chainMail', name: '锁子甲', emoji: '🛡️', desc: '防御+6', price: 35, canBargain: true });
        pool.push({ type: 'equipment', id: 'lantern', name: '探索灯笼', emoji: '🏮', desc: '视野+1', price: 30, canBargain: true });
        pool.push({ type: 'equipment', id: 'powerRing', name: '力量之戒', emoji: '💍', desc: '攻击+4 防御+2', price: 40, canBargain: true });
    }
    if (floor >= 4 && floor <= 7) {
        pool.push({ type: 'equipment', id: 'magicStaff', name: '魔法杖', emoji: '🪄', desc: '攻击+10', price: 60, canBargain: true });
        pool.push({ type: 'equipment', id: 'plateArmor', name: '板甲', emoji: '🔰', desc: '防御+10', price: 60, canBargain: true });
        pool.push({ type: 'equipment', id: 'eagleCharm', name: '鹰眼护符', emoji: '🦅', desc: '视野+2', price: 55, canBargain: true });
        pool.push({ type: 'equipment', id: 'guardAmulet', name: '守护项链', emoji: '📿', desc: '攻击+3 防御+7', price: 55, canBargain: true });
    }
    if (floor >= 6) {
        pool.push({ type: 'equipment', id: 'flameSword', name: '炎之剑', emoji: '🔥', desc: '攻击+15', price: 100, canBargain: true });
        pool.push({ type: 'equipment', id: 'dragonScale', name: '龙鳞甲', emoji: '🐉', desc: '防御+14', price: 100, canBargain: true });
        pool.push({ type: 'equipment', id: 'wisdomCrown', name: '智慧王冠', emoji: '👑', desc: '攻击+8 防御+8', price: 90, canBargain: true });
    }

    // 特殊道具
    pool.push({ type: 'special', id: 'eyeOfTruth', name: '真实之眼', emoji: '👁️', desc: '点击怪物查看属性', price: 40, canBargain: false });
    pool.push({ type: 'special', id: 'mapScroll', name: '地图卷轴', emoji: '🗺️', desc: '揭示全部地图', price: 45, canBargain: false });
    if (!stairsFound) {
        pool.push({ type: 'special', id: 'stairCompass', name: '楼梯罗盘', emoji: '🧭', desc: '显示楼梯位置', price: 20, canBargain: true });
    }

    // 固定展示 5 个商品
    const shuffled = shuffle(pool);
    return shuffled.slice(0, Math.min(5, shuffled.length));
}
