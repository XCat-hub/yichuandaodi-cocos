import type { Lang } from './I18n';

export type NormalFruitCode = 'S' | 'O' | 'P' | 'B' | 'G';
export type FruitCode = NormalFruitCode | 'W';

export const WILD_FRUIT = 'W' as const;
export const EMPTY_CELL = '.' as const;
export const VOID_CELL = '_' as const;
export const OBSTACLE_CELL = '#' as const;

export const NORMAL_FRUIT_CODES: readonly NormalFruitCode[] = ['S', 'O', 'P', 'B', 'G'];
export const FRUIT_CODES: readonly FruitCode[] = ['S', 'O', 'P', 'B', 'G', 'W'];

export const FRUIT_NAMES: Record<FruitCode, string> = {
    P: '梨',
    B: '蓝莓',
    G: '葡萄',
    O: '橙子',
    S: '草莓',
    W: '星果',
};

export const MAX_STACK = 7;
export const BOARD_SIZE = 6;
export const TOTAL_CELLS = 36;
export const TOTAL_MOVES = 24;

export function isNormalFruit(ch: string): ch is NormalFruitCode {
    return ch === 'S' || ch === 'O' || ch === 'P' || ch === 'B' || ch === 'G';
}

export function isWildFruit(ch: string): boolean {
    return ch === WILD_FRUIT;
}

export function isFruitCell(ch: string): ch is FruitCode {
    return isNormalFruit(ch) || ch === WILD_FRUIT;
}

export function isVoidCell(ch: string): boolean {
    return ch === VOID_CELL;
}

export function isObstacleCell(ch: string): boolean {
    return ch === OBSTACLE_CELL;
}

export interface BoardFeatures {
    totalFruits: number;
    wildCount: number;
    obstacleCount: number;
    voidCount: number;
    hasWild: boolean;
    hasObstacle: boolean;
    isShaped: boolean;
}

export function boardFeatures(board: string): BoardFeatures {
    let totalFruits = 0;
    let wildCount = 0;
    let obstacleCount = 0;
    let voidCount = 0;
    for (let i = 0; i < board.length; i++) {
        const ch = board[i];
        if (ch === WILD_FRUIT) {
            totalFruits++;
            wildCount++;
        } else if (isNormalFruit(ch)) {
            totalFruits++;
        } else if (ch === OBSTACLE_CELL) {
            obstacleCount++;
        } else if (ch === VOID_CELL) {
            voidCount++;
        }
    }
    return {
        totalFruits,
        wildCount,
        obstacleCount,
        voidCount,
        hasWild: wildCount > 0,
        hasObstacle: obstacleCount > 0,
        isShaped: voidCount > 0,
    };
}

/**
 * Validate an initial board string:
 * - Length 36 with only valid cell symbols (fruits, wild 'W', void '_', obstacle '#').
 * - Total fruit count > 0 and divisible by 3.
 * - Wild count is sufficient to round every normal color up to a multiple of 3 (with leftover wilds div by 3).
 */
export function validateBoard(board: string): boolean {
    if (typeof board !== 'string' || board.length !== TOTAL_CELLS) return false;
    const counts: Record<NormalFruitCode, number> = { S: 0, O: 0, P: 0, B: 0, G: 0 };
    let wild = 0;
    let total = 0;
    for (let i = 0; i < board.length; i++) {
        const ch = board[i];
        if (isNormalFruit(ch)) {
            counts[ch]++;
            total++;
        } else if (ch === WILD_FRUIT) {
            wild++;
            total++;
        } else if (ch !== VOID_CELL && ch !== OBSTACLE_CELL) {
            return false;
        }
    }
    if (total === 0 || total % 3 !== 0) return false;
    let neededWilds = 0;
    for (const c of NORMAL_FRUIT_CODES) {
        const rem = counts[c] % 3;
        if (rem !== 0) neededWilds += 3 - rem;
    }
    return wild >= neededWilds && (wild - neededWilds) % 3 === 0;
}

/**
 * Return cell indices picked up by move m (0..23) in order:
 * 0..5:   row 0..5 left -> right
 * 6..11:  row 0..5 right -> left
 * 12..17: col 0..5 top -> bottom
 * 18..23: col 0..5 bottom -> top
 *
 * Skewer skips cleared ('.') and shaped-tray void ('_') cells,
 * and stops immediately upon hitting a wooden obstacle ('#').
 */
export function getLineIndices(board: string, move: number): number[] {
    const res: number[] = [];
    const p = move % 6;
    const rev = move % 12 >= 6;
    const isRow = move < 12;
    for (let i = 0; i < 6; i++) {
        const q = rev ? 5 - i : i;
        const idx = isRow ? p * 6 + q : q * 6 + p;
        const ch = board[idx];
        if (ch === OBSTACLE_CELL) break;
        if (isFruitCell(ch)) {
            res.push(idx);
        }
    }
    return res;
}

/**
 * Return the cell index of the wooden obstacle ('#') that stops move m, or -1 if unblocked.
 */
export function getLineStopperIndex(board: string, move: number): number {
    const p = move % 6;
    const rev = move % 12 >= 6;
    const isRow = move < 12;
    for (let i = 0; i < 6; i++) {
        const q = rev ? 5 - i : i;
        const idx = isRow ? p * 6 + q : q * 6 + p;
        if (board[idx] === OBSTACLE_CELL) return idx;
    }
    return -1;
}

/**
 * True when an arrow cannot pick any fruit specifically because an obstacle blocks its path
 * before reaching any fruit (while fruits may still exist behind the obstacle).
 */
export function isMoveBlockedAtEntry(board: string, move: number): boolean {
    if (getLineIndices(board, move).length > 0) return false;
    const stopper = getLineStopperIndex(board, move);
    if (stopper < 0) return false;
    // Check whether any fruit still remains behind the stopper along this line.
    const p = move % 6;
    const rev = move % 12 >= 6;
    const isRow = move < 12;
    let passed = false;
    for (let i = 0; i < 6; i++) {
        const q = rev ? 5 - i : i;
        const idx = isRow ? p * 6 + q : q * 6 + p;
        if (idx === stopper) {
            passed = true;
            continue;
        }
        if (passed && isFruitCell(board[idx])) return true;
    }
    return false;
}

/**
 * True if 3 consecutive fruits on the skewer form a valid match.
 * Wild starfruit ('W') can stand in for any normal fruit color;
 * a triple matches iff at most 1 distinct non-wild color appears among the 3.
 */
export function canMatchThree(a: string, b: string, c: string): boolean {
    let color = '';
    if (a !== WILD_FRUIT) color = a;
    if (b !== WILD_FRUIT) {
        if (color && color !== b) return false;
        color = b;
    }
    if (c !== WILD_FRUIT) {
        if (color && color !== c) return false;
    }
    return true;
}

/**
 * Push a fruit onto the skewer; if the last 3 match (including wild starfruit), remove all 3.
 */
export function nextStack(stack: string, fruit: string): string {
    const n = stack.length;
    if (n >= 2 && canMatchThree(stack[n - 2], stack[n - 1], fruit)) {
        return stack.slice(0, -2);
    }
    return stack + fruit;
}

export function remainingCount(board: string): number {
    let n = 0;
    for (let i = 0; i < board.length; i++) {
        if (isFruitCell(board[i])) n++;
    }
    return n;
}

export function clearedCount(board: string, stack: string, initialTotal = TOTAL_CELLS): number {
    return Math.max(0, initialTotal - remainingCount(board) - stack.length);
}

export function describeMove(move: number, lang: Lang = 'zh'): string {
    const dir = Math.floor(move / 6);
    const line = (move % 6) + 1;
    if (lang === 'en') {
        const dirsEn = ['→', '←', '↓', '↑'];
        return `${dir < 2 ? 'Row' : 'Col'} ${line} ${dirsEn[dir]}`;
    }
    const dirs = ['向右', '向左', '向下', '向上'];
    return `第${line}${dir < 2 ? '行' : '列'}${dirs[dir]}穿串`;
}

export interface Position {
    board: string;
    stack: string;
}

export interface Pickup extends Position {
    idx: number;
    fruit: FruitCode;
    before: string;
}

export interface MoveResult extends Position {
    count: number;
    peak: number;
    combos: number;
}

/** Evaluate in pickup order. A match on slot seven clears before overflow. */
export function simulateMove(board: string, stack: string, move: number, frames?: Pickup[]): MoveResult | null {
    if (!Number.isInteger(move) || move < 0 || move >= TOTAL_MOVES || stack.length >= MAX_STACK) return null;
    const indices = getLineIndices(board, move);
    if (!indices.length) return null;
    const cells = board.split('');
    const start = stack.length;
    let peak = start;
    let count = 0;
    for (const i of indices) {
        const before = stack;
        stack = nextStack(stack, board[i]);
        cells[i] = '.';
        if (frames) frames.push({ idx: i, fruit: board[i] as FruitCode, board: cells.join(''), before, stack });
        count++;
        peak = Math.max(peak, stack.length);
        if (peak >= MAX_STACK) break;
    }
    return { board: cells.join(''), stack, count, peak, combos: (start + count - stack.length) / 3 };
}
