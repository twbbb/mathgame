/**
 * MathEngine - 口算题生成引擎
 * 根据难度、层数、场景生成不同类型的数学题
 */

import { Difficulty, randInt, shuffle } from './GameData';

export interface MathQuestion {
    text: string;           // 题目文本，如 "12 + 8 = ?"
    answer: number;         // 正确答案
    options: number[];      // 4个选项（含正确答案）
    difficulty: Difficulty;  // 难度
}

type QuestionGenerator = () => { text: string; answer: number };

export class MathEngine {
    /**
     * 生成一道口算题
     * @param difficulty 难度
     * @param floor 当前层数 (1-8)
     * @param scene 场景类型（影响题目难度范围）
     */
    public static generate(
        difficulty: Difficulty,
        floor: number,
        scene: 'battle' | 'chest' | 'shop' | 'puzzle' | 'boss' = 'battle'
    ): MathQuestion {
        const generators = MathEngine.getGenerators(difficulty, floor);

        // 场景修正：宝箱和商店取较简单的题
        let pool = generators;
        if (scene === 'chest') {
            pool = generators.slice(0, Math.ceil(generators.length * 0.6));
        } else if (scene === 'shop') {
            pool = generators.slice(0, Math.ceil(generators.length * 0.5));
        }

        const gen = pool[randInt(0, pool.length - 1)];
        const { text, answer } = gen();
        const options = MathEngine.generateOptions(answer);

        return { text, answer, options, difficulty };
    }

    /** 根据难度和层数获取题目生成器池 */
    private static getGenerators(difficulty: Difficulty, floor: number): QuestionGenerator[] {
        const gens: QuestionGenerator[] = [];

        if (difficulty === 'easy') {
            if (floor <= 2) {
                gens.push(() => MathEngine.addSub(1, 20));
            } else if (floor <= 5) {
                gens.push(() => MathEngine.addSub(1, 20));
                gens.push(() => MathEngine.addSub(1, 50));
            } else {
                gens.push(() => MathEngine.addSub(1, 50));
                gens.push(() => MathEngine.addSub(1, 100));
                gens.push(() => MathEngine.simpleMultiply());
            }
        } else if (difficulty === 'medium') {
            if (floor <= 2) {
                gens.push(() => MathEngine.addSub(1, 50));
            } else if (floor <= 5) {
                gens.push(() => MathEngine.addSub(1, 100));
                gens.push(() => MathEngine.multiplyTable());
            } else {
                gens.push(() => MathEngine.addSub(1, 100));
                gens.push(() => MathEngine.multiplyTable());
                gens.push(() => MathEngine.simpleDivide());
                gens.push(() => MathEngine.divideWithRemainder());
            }
        } else { // hard
            if (floor <= 2) {
                gens.push(() => MathEngine.addSub(1, 100));
            } else if (floor <= 5) {
                gens.push(() => MathEngine.multiplyTable());
                gens.push(() => MathEngine.simpleDivide());
            } else {
                gens.push(() => MathEngine.twoDigitMultiply());
                gens.push(() => MathEngine.simpleDivide());
                gens.push(() => MathEngine.divideWithRemainder());
                gens.push(() => MathEngine.mixedOps());
            }
        }

        return gens;
    }

    /** 加减法 */
    private static addSub(min: number, max: number): { text: string; answer: number } {
        const isAdd = Math.random() < 0.5;
        if (isAdd) {
            const a = randInt(min, max - 1);
            const b = randInt(min, max - a);
            return { text: `${a} + ${b} = ?`, answer: a + b };
        } else {
            const answer = randInt(min, max - 1);
            const b = randInt(min, Math.min(max - answer, max));
            const a = answer + b;
            return { text: `${a} - ${b} = ?`, answer };
        }
    }

    /** 简单乘法 (1~9 × 1~5) */
    private static simpleMultiply(): { text: string; answer: number } {
        const a = randInt(2, 9);
        const b = randInt(1, 5);
        return { text: `${a} × ${b} = ?`, answer: a * b };
    }

    /** 乘法表 (2~9 × 2~9) */
    private static multiplyTable(): { text: string; answer: number } {
        const a = randInt(2, 9);
        const b = randInt(2, 9);
        return { text: `${a} × ${b} = ?`, answer: a * b };
    }

    /** 两位数乘法 */
    private static twoDigitMultiply(): { text: string; answer: number } {
        const a = randInt(11, 25);
        const b = randInt(2, 9);
        return { text: `${a} × ${b} = ?`, answer: a * b };
    }

    /** 整除 */
    private static simpleDivide(): { text: string; answer: number } {
        const b = randInt(2, 9);
        const answer = randInt(2, 12);
        const a = b * answer;
        return { text: `${a} ÷ ${b} = ?`, answer };
    }

    /** 有余数的除法 */
    private static divideWithRemainder(): { text: string; answer: number } {
        const b = randInt(3, 9);
        const quotient = randInt(2, 10);
        const remainder = randInt(1, b - 1);
        const a = b * quotient + remainder;
        return { text: `${a} ÷ ${b} 的余数 = ?`, answer: remainder };
    }

    /** 混合运算 */
    private static mixedOps(): { text: string; answer: number } {
        const type = randInt(1, 3);
        if (type === 1) {
            // a + b × c
            const b = randInt(2, 9);
            const c = randInt(2, 5);
            const a = randInt(1, 20);
            return { text: `${a} + ${b} × ${c} = ?`, answer: a + b * c };
        } else if (type === 2) {
            // a × b - c
            const a = randInt(2, 9);
            const b = randInt(2, 9);
            const c = randInt(1, a * b - 1);
            return { text: `${a} × ${b} - ${c} = ?`, answer: a * b - c };
        } else {
            // (a + b) × c
            const a = randInt(1, 10);
            const b = randInt(1, 10);
            const c = randInt(2, 5);
            return { text: `(${a} + ${b}) × ${c} = ?`, answer: (a + b) * c };
        }
    }

    /** 生成4个选项（含正确答案） */
    private static generateOptions(answer: number): number[] {
        const options = new Set<number>();
        options.add(answer);

        const range = Math.max(5, Math.ceil(Math.abs(answer) * 0.3));

        while (options.size < 4) {
            let wrong: number;
            const strategy = randInt(1, 3);
            if (strategy === 1) {
                wrong = answer + randInt(-range, range);
            } else if (strategy === 2) {
                wrong = answer + randInt(1, 3) * (Math.random() < 0.5 ? 1 : -1);
            } else {
                wrong = answer + randInt(-range * 2, range * 2);
            }
            if (wrong !== answer && wrong >= 0) {
                options.add(wrong);
            }
        }

        return shuffle(Array.from(options));
    }
}
