import { analyze } from './difficulty.mjs';
import { engine, solver } from './core.mjs';

let seed = 137419;
function roll(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * n);
}
function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
        const j = roll(i + 1);
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

// Plant a few independently clearable lines, then mix the remaining triples.
// The solver still has to prove that the whole board can be cleared.
function candidate(free, colors) {
    const deck = shuffle(Array.from({ length: 12 }, (_, i) => engine.FRUIT_CODES[i % colors]));
    const rows = [];
    for (let i = 0; i < free; i++) {
        const x = deck.pop(), y = deck.pop();
        const k = roll(4);
        rows.push(x.repeat(k) + y.repeat(3) + x.repeat(3 - k));
    }
    const rest = deck.flatMap(c => [c,c,c]);
    if (roll(2)) shuffle(rest);
    else for (let j = 0; j < rest.length; j += 6) rest.splice(j, 6, ...shuffle(rest.slice(j, j+6)));
    while (rest.length) rows.push(rest.splice(0,6).join(''));
    const board = shuffle(rows).join('');
    return roll(2) ? board : [...board].map((_,i) => board[i % 6 * 6 + Math.floor(i / 6)]).join('');
}

// Generate a shortlist for manual playtesting. Campaign.ts pairs each selected
// board with its own advice, so a random batch should never overwrite it.
const count = Number(process.argv[2] ?? 100);
if (!Number.isSafeInteger(count) || count < 1) throw RangeError('Expected a positive candidate count');
const candidates = [];
for (let j = 0; j < count; j++) {
    const free = roll(4);
    const board = candidate(free, 3 + roll(3));
    if (!solver.solveBoard(board, '', 2200)) continue;
    const r = analyze(board);
    if (r.openings.length >= 2 && r.turns > 0) candidates.push(r);
}
console.log('难度分,可通关开局,可双消开局,最少步数,最少横竖切换,最少留果步数,最低峰值,最少无消除步数,果盘');
for (const r of candidates.sort((a,b) => a.score - b.score)) {
    console.log([r.score.toFixed(4), r.openings.length, r.doubles.length, r.min,
        r.turns, r.carry, r.minPeak, r.blanks, r.board].join(','));
}
