import { MAX_STACK, remainingCount, simulateMove, TOTAL_MOVES } from './GameEngine';

/**
 * Heuristic DFS solver ported from 一串到底.html.
 * Returns an array of move indices to clear the board & stack, or null if none found within budget.
 */
export function solveBoard(board: string, stack = '', budget = 5000): number[] | null {
    if (stack.length >= MAX_STACK) return null;
    const seen = new Set<string>();
    let remBudget = budget;

    function search(b: string, s: string): number[] | null {
        if (remainingCount(b) === 0) {
            return s.length === 0 ? [] : null;
        }
        const key = b + '|' + s;
        if (remBudget <= 0 || seen.has(key)) return null;
        seen.add(key);
        remBudget--;

        const opts: Array<{ m: number; c: string; t: string; v: number }> = [];
        for (let m = 0; m < TOTAL_MOVES; m++) {
            const result = simulateMove(b, s, m);
            if (!result || result.stack.length >= MAX_STACK) continue;
            const { board: c, stack: t, count, peak } = result;
            opts.push({ m, c, t, v: count - t.length * 2 - peak * 0.1 });
        }
        opts.sort((x, y) => y.v - x.v);
        for (let i = 0; i < opts.length; i++) {
            const o = opts[i];
            const r = search(o.c, o.t);
            if (r) return [o.m, ...r];
        }
        return null;
    }

    return search(board, stack);
}
