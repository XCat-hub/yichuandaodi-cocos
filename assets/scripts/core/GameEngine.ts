import type { Lang } from './I18n';

export type FruitCode = 'S' | 'O' | 'P' | 'B' | 'G';

export const FRUIT_CODES: readonly FruitCode[] = ['S', 'O', 'P', 'B', 'G'];

export const FRUIT_NAMES: Record<FruitCode, string> = {
    P: '梨',
    B: '蓝莓',
    G: '葡萄',
    O: '橙子',
    S: '草莓',
};

export const MAX_STACK = 7;
export const BOARD_SIZE = 6;
export const TOTAL_CELLS = 36;
export const TOTAL_MOVES = 24;

/**
 * Return cell indices picked up by move m (0..23) in order:
 * 0..5:   row 0..5 left -> right
 * 6..11:  row 0..5 right -> left
 * 12..17: col 0..5 top -> bottom
 * 18..23: col 0..5 bottom -> top
 */
export function getLineIndices(board: string, move: number): number[] {
    const res: number[] = [];
    const p = move % 6;
    const rev = move % 12 >= 6;
    const isRow = move < 12;
    for (let i = 0; i < 6; i++) {
        const q = rev ? 5 - i : i;
        const idx = isRow ? p * 6 + q : q * 6 + p;
        if (board[idx] !== '.') {
            res.push(idx);
        }
    }
    return res;
}

/**
 * Push a fruit onto the skewer; if the last 3 match, remove all 3.
 */
export function nextStack(stack: string, fruit: string): string {
    return stack.endsWith(fruit + fruit) ? stack.slice(0, -2) : stack + fruit;
}

export function remainingCount(board: string): number {
    let n = 0;
    for (let i = 0; i < board.length; i++) {
        if (board[i] !== '.') n++;
    }
    return n;
}

export function clearedCount(board: string, stack: string): number {
    return TOTAL_CELLS - remainingCount(board) - stack.length;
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
