import { analyze } from './difficulty.mjs';
import { engine, solver } from './core.mjs';

const { NORMAL_FRUIT_CODES, WILD_FRUIT, validateBoard } = engine;

let seed = 137419;
function roll(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * n);
}
function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
        const j = roll(i + 1);
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

const TEMPLATES = {
    full: '....................................',
    diagCut: '__...._...........................__'.replace('...__', '..._....__').slice(0, 36),
    uBasket: '..__....__....__....................',
    stageArch: '__..__' + '........................' + '..__..',
    lStage: '...___' + '...___' + '...___' + '......' + '......' + '......',
    octagon: '__..__' + '_...._' + '......' + '......' + '_...._' + '__..__',
    hourglass: '......' + '_...._' + '__..__' + '__..__' + '_...._' + '......',
    obsTriDiag: '......' + '.#....' + '......' + '...#..' + '......' + '....#.',
    corners2Obs: '_...._' + '......' + '..#...' + '...#..' + '......' + '_...._',
    donut2Obs: '......' + '.#....' + '..__..' + '..__..' + '....#.' + '......',
};
TEMPLATES.diagCut = '__....' + '_.....' + '......' + '......' + '....._' + '....__';

// Plant a few independently clearable lines on full trays, or fill shaped/obstacle templates.
function candidate(templateName, colors, wilds) {
    const tpl = TEMPLATES[templateName] ?? TEMPLATES.full;
    const slots = [];
    for (let i = 0; i < 36; i++) if (tpl[i] === '.') slots.push(i);
    const triples = slots.length / 3;
    const palette = shuffle(NORMAL_FRUIT_CODES.slice()).slice(0, colors);
    const deck = [];
    for (let i = 0; i < triples; i++) {
        const c = palette[i % colors];
        deck.push(c, c, c);
    }
    if (wilds > 0) {
        const pick = shuffle(Array.from({ length: triples }, (_, i) => i)).slice(0, Math.min(wilds, triples));
        for (const t of pick) deck[t * 3] = WILD_FRUIT;
    }
    shuffle(deck);
    const chars = tpl.split('');
    for (let i = 0; i < slots.length; i++) chars[slots[i]] = deck[i];
    return chars.join('');
}

const args = process.argv.slice(2);
const count = Number(args.find(a => !a.startsWith('--')) ?? 100);
const shapeArg = args.find(a => a.startsWith('--shape='))?.split('=')[1] ?? 'full';
const wildsArg = Number(args.find(a => a.startsWith('--wilds='))?.split('=')[1] ?? 0);
if (!Number.isSafeInteger(count) || count < 1) throw RangeError('Expected a positive candidate count');

const candidates = [];
for (let j = 0; j < count; j++) {
    const board = candidate(shapeArg, 3 + roll(3), wildsArg);
    if (!validateBoard(board) || !solver.solveBoard(board, '', 2200)) continue;
    const r = analyze(board, 24000);
    if (r && r.openings.length >= 2 && r.turns > 0) candidates.push(r);
}
console.log('难度分,可通关开局,可双消开局,最少步数,最少横竖切换,最少留果步数,最低峰值,最少无消除步数,水果数,星果,木块,空缺,果盘');
for (const r of candidates.sort((a, b) => a.score - b.score)) {
    console.log([
        r.score.toFixed(4), r.openings.length, r.doubles.length, r.min,
        r.turns, r.carry, r.minPeak, r.blanks,
        r.features.totalFruits, r.features.wildCount, r.features.obstacleCount, r.features.voidCount,
        r.board,
    ].join(','));
}
