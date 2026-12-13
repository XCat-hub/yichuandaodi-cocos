import { CAMPAIGN, EXPERT } from './Campaign';
import { FRUIT_CODES } from './GameEngine';

/** The ranked campaign is followed by endless variants of the expert pool.
 * Rotation, reflection and renaming preserve all move sequences and scores. */
export function getLevelBoard(index: number): string {
    if (!Number.isSafeInteger(index) || index < 0) throw Error('Invalid level index');
    if (index < CAMPAIGN.length) return CAMPAIGN[index];
    const extra = index - CAMPAIGN.length;
    const cycle = Math.floor(extra / EXPERT.length);
    const board = EXPERT[extra % EXPERT.length];
    if (!cycle) return board;
    const colors = FRUIT_CODES.slice();
    let seed = (index * 7919 + cycle) >>> 0;
    for (let i = colors.length - 1; i > 0; i--) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const j = seed % (i + 1);
        [colors[i], colors[j]] = [colors[j], colors[i]];
    }
    let result = '';
    for (let i = 0; i < board.length; i++) {
        let x = i % 6, y = Math.floor(i / 6);
        if (cycle & 1) [x, y] = [y, x];
        if (cycle & 2) x = 5 - x;
        if (cycle & 4) y = 5 - y;
        result += colors[FRUIT_CODES.indexOf(board[y * 6 + x] as typeof FRUIT_CODES[number])];
    }
    return result;
}
