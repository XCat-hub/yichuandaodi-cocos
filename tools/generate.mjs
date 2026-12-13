import { writeFileSync } from 'node:fs';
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

const candidates = new Map();
function add(board) {
    if (candidates.has(board) || !solver.solveBoard(board, '', 2200)) return;
    const r = analyze(board);
    if (r.openings.length >= 2) candidates.set(board, r);
}
add('SSSOOO'.repeat(3) + 'OOOSSS'.repeat(3));
add('SSSOOO'.repeat(2) + 'OOOPPP'.repeat(2) + 'PPPSSS'.repeat(2));
add('SGGGSSOOPPPOGGSSSGPOOOPPSSPGGGPPSOOO');
for (const [free, count] of [[6,16],[5,14],[4,30],[3,60],[2,130],[1,250],[0,600]]) {
    for (let i = 0; i < count; i++) add(candidate(free, free >= 5 ? 3 : free >= 3 ? 4 : 4 + roll(2)));
    console.error(free, candidates.size);
}
const pool = [...candidates.values()].sort((a,b) => a.score - b.score);
const campaign = [];
for (let level = 1; level <= 100; level++) {
    const target = level < 6 ? [0,0.24,0.33,0.42,0.52,0.65][level] : 0.65 + (level-5) * 0.087;
    const eligible = pool.filter(r => r.score > (campaign.at(-1)?.score ?? -1) + 0.001 &&
        r.openings.length >= (level <= 5 ? 12 : level <= 10 ? 10 : level <= 20 ? 8 : level <= 40 ? 5 : 2) &&
        r.doubles.length >= (level <= 3 ? 12 : level <= 5 ? 10 : level <= 10 ? 6 : 0) &&
        (level > 5 || r.min === 6) && (level > 1 || r.doubles.length === 24));
    if (!eligible.length) throw Error('Insufficient candidates at level ' + level);
    const diff = r => Math.abs(target - r.score);
    campaign.push(eligible.reduce((a,b) => diff(a) <= diff(b) ? a : b));
}
// Keep a narrow, independent band beyond level 100. Mirror / recolor only
// after the player has completed the entire band once.
const end = campaign.at(-1).score;
const expert = [];
function consider(r) {
    if (r.score > end && r.score <= end + 0.45 && r.openings.length >= 2 &&
        r.route && !expert.some(e => Math.abs(e.score - r.score) < 0.00001)) expert.push(r);
}
for (const r of pool) consider(r);
for (let i = 0; expert.length < 32 && i < 5000; i++) {
    const board = candidate(roll(2), 4 + roll(2));
    if (solver.solveBoard(board, '', 2200)) consider(analyze(board));
}
if (expert.length < 16) throw Error('Insufficient expert boards');
expert.sort((a,b) => a.score - b.score);
for (const [i,r] of [...campaign, ...expert].entries()) {
    console.log(i+1, r.score.toFixed(4), r.openings.length, r.doubles.length, r.min, r.board);
}
if (process.argv.includes('--write')) {
    const section = (name, levels) => {
        const rows = levels.map(r => "    '" + r.board + "',").join('\n');
        return 'export const ' + name + ': readonly string[] = [\n' + rows + '\n];\n';
    };
    writeFileSync(new URL('../assets/scripts/core/Campaign.ts',import.meta.url),
        '// Generated offline by tools/generate.mjs. No search during level loading.\n' +
        section('CAMPAIGN', campaign) + '\n' + section('EXPERT', expert));
}
