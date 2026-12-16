import {
    CAMPAIGN,
    CHAPTER_COUNT,
    CHAPTER_SIZE,
    computeStars,
    getChapterIndex,
    getChapterName,
    getChapterRange,
    getLevelMinSteps,
    getLevelStars,
    LEVEL_MIN_STEPS,
} from './Campaign';
import type { StarRating } from './Campaign';

export const LEVEL_COUNT = CAMPAIGN.length;

export {
    CHAPTER_COUNT,
    CHAPTER_SIZE,
    computeStars,
    getChapterIndex,
    getChapterName,
    getChapterRange,
    getLevelMinSteps,
    getLevelStars,
    LEVEL_MIN_STEPS,
};
export type { StarRating };

export function getLevelBoard(index: number): string {
    if (!Number.isInteger(index) || index < 0 || index >= LEVEL_COUNT) throw RangeError('Invalid level index');
    return CAMPAIGN[index];
}

export function getTotalStars(bestMoves: Record<number, number>): number {
    let total = 0;
    for (const key of Object.keys(bestMoves)) {
        const idx = Number(key);
        const moves = bestMoves[idx];
        if (Number.isInteger(idx) && idx >= 0 && idx < LEVEL_COUNT && Number.isInteger(moves) && moves > 0) {
            total += getLevelStars(idx, moves);
        }
    }
    return total;
}

export function getChapterStars(chapter: number, bestMoves: Record<number, number>): { earned: number; max: number } {
    const { start, end } = getChapterRange(chapter);
    let earned = 0;
    for (let i = start; i < end; i++) {
        const moves = bestMoves[i];
        if (Number.isInteger(moves) && moves > 0) {
            earned += getLevelStars(i, moves);
        }
    }
    return { earned, max: (end - start) * 3 };
}
