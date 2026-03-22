/**
 * StorySystem - 故事/对话系统
 * 包含开场剧情、Boss对话、通关/失败故事文本
 */

export interface StoryLine {
    speaker: string;
    emoji: string;
    text: string;
    /** 角色图片路径（可选，相对于 images/ 目录），有图片时优先显示图片头像 */
    img?: string;
}

export type StoryKey = 'intro' | 'boss1_pre' | 'boss1_post' | 'boss2_pre' | 'boss2_post' |
    'boss3_pre' | 'boss3_post' | 'boss4_pre' | 'ending' | 'death';

export const Stories: Record<StoryKey, StoryLine[]> = {
    intro: [
        { speaker: '旁白', emoji: '📖', text: '在数字王国的深处，有一座神秘的数学迷宫...' },
        { speaker: '旁白', emoji: '📖', text: '曾经繁荣的王国被暗影魔王占据，数字精灵们被困在迷宫深处。' },
        { speaker: '勇者', emoji: '⚔️', text: '我将穿越这座迷宫，用数学智慧击败魔王，拯救王国！', img: 'monsters/hero/imperial_myrmidon' },
        { speaker: '导师', emoji: '🧙', text: '年轻的勇者，在迷宫中，数学是你最强大的武器。', img: 'npc/mentor' },
        { speaker: '导师', emoji: '🧙', text: '击败怪物后答对数学题，可以获得额外奖励。祝你好运！', img: 'npc/mentor' },
    ],

    boss1_pre: [
        { speaker: '章鱼王', emoji: '🐙', text: '哈哈哈...竟然有人敢闯入我的领地？', img: 'monsters/demons/shadow_demon' },
        { speaker: '章鱼王', emoji: '🐙', text: '让我看看你的实力...能回答出我的问题吗？', img: 'monsters/demons/shadow_demon' },
        { speaker: '勇者', emoji: '⚔️', text: '我不会退缩！准备好了！', img: 'monsters/hero/imperial_myrmidon' },
    ],

    boss1_post: [
        { speaker: '勇者', emoji: '⚔️', text: '章鱼王被击败了！', img: 'monsters/hero/imperial_myrmidon' },
        { speaker: '导师', emoji: '🧙', text: '干得好！但前方还有更强大的敌人等着你...', img: 'npc/mentor' },
    ],

    boss2_pre: [
        { speaker: '猪王', emoji: '🐷', text: '哼哼哼...欢迎来到我的地盘，小家伙~', img: 'monsters/demons/red_devil' },
        { speaker: '猪王', emoji: '🐷', text: '看看你能不能解开我的计算难题！', img: 'monsters/demons/red_devil' },
        { speaker: '勇者', emoji: '⚔️', text: '我会用算术打败你！', img: 'monsters/hero/imperial_myrmidon' },
    ],

    boss2_post: [
        { speaker: '勇者', emoji: '⚔️', text: '猪王也倒下了！我越来越强了！', img: 'monsters/hero/imperial_myrmidon' },
        { speaker: '导师', emoji: '🧙', text: '不要掉以轻心，真正的挑战才刚刚开始...', img: 'npc/mentor' },
    ],

    boss3_pre: [
        { speaker: '犬王', emoji: '🐕', text: '区区人类，竟敢踏入犬族领域！', img: 'monsters/undead/ancient_champion' },
        { speaker: '犬王', emoji: '🐕', text: '我的利爪将化为最难的算式，撕碎你的一切！', img: 'monsters/undead/ancient_champion' },
        { speaker: '勇者', emoji: '⚔️', text: '就算是犬王也无法击败数学的力量！', img: 'monsters/hero/imperial_myrmidon' },
    ],

    boss3_post: [
        { speaker: '勇者', emoji: '⚔️', text: '犬王...被我打败了！', img: 'monsters/hero/imperial_myrmidon' },
        { speaker: '导师', emoji: '🧙', text: '了不起！机器人首领就在最后一层，去终结这一切吧！', img: 'npc/mentor' },
    ],

    boss4_pre: [
        { speaker: '机器人首领', emoji: '🤖', text: '终于来了...数字王国最后的希望。', img: 'monsters/undead/vampire_knight' },
        { speaker: '机器人首领', emoji: '🤖', text: '我是一切混乱的根源！你的数学能打败我吗？', img: 'monsters/undead/vampire_knight' },
        { speaker: '勇者', emoji: '⚔️', text: '为了数字精灵们！为了这个世界！全力以赴！', img: 'monsters/hero/imperial_myrmidon' },
    ],

    ending: [
        { speaker: '旁白', emoji: '📖', text: '机器人首领被击败了！黑暗的诅咒开始消散...' },
        { speaker: '旁白', emoji: '📖', text: '被封印的数字精灵们重获自由，王国恢复了和平。' },
        { speaker: '导师', emoji: '🧙', text: '你做到了，勇者！你用智慧拯救了整个数字王国！', img: 'npc/mentor' },
        { speaker: '勇者', emoji: '⚔️', text: '这段冒险让我学到了很多，数学果然是最强的武器！', img: 'monsters/hero/imperial_myrmidon' },
        { speaker: '旁白', emoji: '🌟', text: '~ 恭喜通关！感谢你的冒险 ~' },
    ],

    death: [
        { speaker: '旁白', emoji: '📖', text: '勇者倒在了地牢中...' },
        { speaker: '导师', emoji: '🧙', text: '不要灰心，多加练习，下次一定能走得更远！', img: 'npc/mentor' },
    ],
};

/** 根据 Boss 所在层数获取战前/战后故事键 */
export function getBossStoryKey(floor: number, phase: 'pre' | 'post'): StoryKey | null {
    const mapping: Record<number, { pre: StoryKey; post: StoryKey }> = {
        2: { pre: 'boss1_pre', post: 'boss1_post' },
        4: { pre: 'boss2_pre', post: 'boss2_post' },
        6: { pre: 'boss3_pre', post: 'boss3_post' },
        8: { pre: 'boss4_pre', post: 'ending' },
    };
    const entry = mapping[floor];
    if (!entry) return null;
    return entry[phase];
}
