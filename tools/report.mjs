import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { analyze } from './difficulty.mjs';
import { engine } from './core.mjs';

const { CAMPAIGN, LEVEL_TIPS } = await import('../assets/scripts/core/Campaign.ts');
const { getLevelBoard } = await import('../assets/scripts/core/LevelManager.ts');
const { GameSession, validResume } = await import('../assets/scripts/core/GameSession.ts');
const args = process.argv.slice(2);
const check = args.includes('--check');
const selection = args.filter(arg => arg !== '--check').map(Number);
if (check || !selection.length) {
    selection.length = 0;
    for (let i = 1; i <= CAMPAIGN.length; i++) selection.push(i);
}
if (check) {
    assert.equal(CAMPAIGN.length, 20);
    assert.ok(LEVEL_TIPS.every(tip => tip.length > 0));
    assert.equal(new Set(CAMPAIGN).size, selection.length);
}
console.log('关卡,难度分,可通关开局,可双消开局,最少步数,最少横竖切换,最少留果步数,最低峰值,最少无消除步数,提示路线峰值,连消步数,搜索状态数,耗时毫秒,提示路线');
let previous;
let maxGap = 0;
for (const level of selection) {
    const start = performance.now();
    const r = analyze(getLevelBoard(level - 1));
    const ms = (performance.now() - start).toFixed(1);
    console.log([level, r.score.toFixed(5), r.openings.length, r.doubles.length, r.min, r.turns, r.carry, r.minPeak, r.blanks, r.peak,
        r.chain, r.states, ms, r.route?.map(engine.describeMove).join(' → ')].join(','));
    if (!check) continue;
    assert.ok(Number.isFinite(r.score), 'Unsolvable level ' + level);
    if (previous) {
        const gap = r.score - previous.score;
        maxGap = Math.max(maxGap, gap);
        assert.ok(gap >= 0.35, 'Insufficient difficulty increase at ' + level);
        for (const key of ['min', 'turns', 'carry', 'minPeak']) {
            assert.ok(r[key] >= previous[key], key + ' regression at ' + level);
        }
        assert.ok(['min', 'turns', 'carry', 'minPeak', 'blanks'].some(k => r[k] !== previous[k]),
            'Repeated requirements at ' + level);
    }
    previous = r;
    assert.ok(r.openings.length >= (level <= 4 ? 10 : level <= 8 ? 6 : level <= 12 ? 4 : 2));
    if (level >= 3) assert.ok(r.turns >= 1);
    if (level >= 7) assert.ok(r.turns >= 2);
    if (level >= 13) assert.ok(r.turns >= 3);
    if ([11, 13, 14, 19].includes(level)) assert.equal(r.doubles.length, 0);
    if (level === 20) assert.ok(r.turns >= 6 && r.min >= 10 && r.blanks >= 2);
    const game = new GameSession(level - 1);
    while (game.status === 'playing') {
        const frames = [];
        assert.ok(game.play(game.hint(), frames), 'Broken hint at ' + level);
        assert.equal(frames.at(-1).board, game.position.board);
        assert.equal(frames.at(-1).stack, game.position.stack);
        if (game.status === 'playing') assert.ok(validResume(game.checkpoint(), level - 1));
        assert.ok(game.steps <= 11);
    }
    assert.equal(game.status, 'won');
}
if (check) {
    console.error('Verified ' + selection.length + ' levels. Largest score gap: ' + maxGap.toFixed(4));
    assert.ok(maxGap < 1.05, 'Difficulty spike');
}
