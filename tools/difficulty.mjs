import { engine, solver } from './core.mjs';
const { simulateMove, TOTAL_MOVES, MAX_STACK, validateBoard, boardFeatures } = engine;

// Exact DAG evaluation. Each nonempty line removes at least one fruit.
// Model a player who avoids immediate overflow and favors visible matches.
// Count directional choices separately even if two reach the same state.
export function analyze(board, maxStates = Infinity) {
    if (!validateBoard(board)) {
        throw Error('Invalid board layout or fruit/wild parity');
    }
    const memo = new Map();
    const openings = [];
    const doubles = [];
    let aborted = false;
    let visits = 0;
    const visitCap = Number.isFinite(maxStates) ? maxStates * 6 : Infinity;
    function visit(b, s) {
        if (aborted) return null;
        const key = b + s;
        const known = memo.get(key);
        if (known) return known;
        if (memo.size >= maxStates || ++visits > visitCap) {
            aborted = true;
            return null;
        }
        if (engine.remainingCount(b) === 0) return { p: s ? 0 : 1, min: s ? Infinity : 0, turns: [0, 0], carry: 0, peak: 0, blanks: 0 };
        // Minima over ALL winning routes, independent of the hint solver.
        const turns = [Infinity, Infinity];
        let carry = Infinity, peak = Infinity, blanks = Infinity;
        let total = 0, wins = 0, min = Infinity;
        for (let m = 0; m < TOTAL_MOVES; m++) {
            const r = simulateMove(b, s, m);
            if (!r || r.stack.length >= MAX_STACK) continue;
            const child = visit(r.board, r.stack);
            if (!child) return null;
            const weight = 4 ** r.combos;
            total += weight;
            wins += weight * child.p;
            min = Math.min(min, 1 + child.min);
            if (!child.p) continue;
            const axis = m < 12 ? 0 : 1;
            for (let prev = 0; prev < 2; prev++) {
                turns[prev] = Math.min(turns[prev], child.turns[axis] + Number(prev !== axis));
            }
            carry = Math.min(carry, child.carry + Number(r.stack.length > 0));
            peak = Math.min(peak, Math.max(r.peak, child.peak));
            blanks = Math.min(blanks, child.blanks + Number(r.combos === 0));
            if (b === board) {
                openings.push(m);
                if (r.combos >= 2) doubles.push(m);
            }
        }
        const result = { p: total ? wins / total : 0, min, turns, carry, peak, blanks };
        memo.set(key, result);
        return result;
    }
    const root = visit(board, '');
    if (!root) return null;
    const { p, min, turns, carry, peak: minPeak, blanks } = root;
    const route = solver.solveBoard(board, '', 2200);
    let peak = 0, chain = 0, b = board, s = '';
    for (const m of route ?? []) {
        const r = simulateMove(b, s, m);
        peak = Math.max(peak, r.peak);
        if (r.combos > 1) chain++;
        b = r.board;
        s = r.stack;
    }
    return {
        board,
        features: boardFeatures(board),
        openings,
        doubles,
        min,
        turns: Math.min(...turns),
        carry,
        minPeak,
        blanks,
        p,
        score: -Math.log2(p),
        route,
        peak,
        chain,
        states: memo.size,
    };
}
