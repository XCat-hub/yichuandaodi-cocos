import { engine, solver } from './core.mjs';
const { simulateMove, TOTAL_MOVES, MAX_STACK, FRUIT_CODES, TOTAL_CELLS } = engine;

// Exact DAG evaluation. Each nonempty line removes at least one fruit.
// Model a player who avoids immediate overflow and favors visible matches.
// Count directional choices separately even if two reach the same state.
export function analyze(board) {
    if (board.length !== TOTAL_CELLS || [...board].some(c => !FRUIT_CODES.includes(c)) ||
        FRUIT_CODES.some(c => (board.split(c).length - 1) % 3 !== 0)) {
        throw Error('Expected 36 fruits with each count divisible by 3');
    }
    const memo = new Map();
    const openings = [];
    const doubles = [];
    function visit(b, s) {
        const key = b + s;
        const known = memo.get(key);
        if (known) return known;
        if (engine.remainingCount(b) === 0) return { p: s ? 0 : 1, min: s ? Infinity : 0 };
        let total = 0, wins = 0, min = Infinity;
        for (let m = 0; m < TOTAL_MOVES; m++) {
            const r = simulateMove(b, s, m);
            if (!r || r.stack.length >= MAX_STACK) continue;
            const child = visit(r.board, r.stack);
            const weight = 4 ** r.combos;
            total += weight;
            wins += weight * child.p;
            min = Math.min(min, 1 + child.min);
            if (b === board && child.p > 0) {
                openings.push(m);
                if (r.combos === 2) doubles.push(m);
            }
        }
        const result = { p: total ? wins / total : 0, min };
        memo.set(key, result);
        return result;
    }
    const { p, min } = visit(board, '');
    const route = solver.solveBoard(board, '', 2200);
    let peak = 0, chain = 0, b = board, s = '';
    for (const m of route ?? []) {
        const r = simulateMove(b, s, m);
        peak = Math.max(peak, r.peak);
        if (r.combos > 1) chain++;
        b = r.board;
        s = r.stack;
    }
    return { board, openings, doubles, min, p, score: -Math.log2(p), route, peak, chain, states: memo.size };
}
