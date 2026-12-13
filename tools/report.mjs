import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { analyze } from './difficulty.mjs';
import { engine } from './core.mjs';

const { CAMPAIGN, EXPERT } = await import('../assets/scripts/core/Campaign.ts');
const { getLevelBoard } = await import('../assets/scripts/core/LevelManager.ts');
const { GameSession, validResume } = await import('../assets/scripts/core/GameSession.ts');
const args = process.argv.slice(2);
const check = args.includes('--check');
const selection = args.filter(arg => arg !== '--check').map(Number);
if (check || !selection.length) {
    selection.length = 0;
    for (let i = 1; i <= CAMPAIGN.length + EXPERT.length; i++) selection.push(i);
}
if (check) {
    assert.equal(CAMPAIGN.length, 100);
    assert.ok(EXPERT.length >= 16);
    assert.equal(new Set([...CAMPAIGN, ...EXPERT]).size, selection.length);
}
console.log('关卡,难度分,可通关开局,可双消开局,最少步数,提示路线峰值,连消步数,搜索状态数,耗时毫秒,提示路线');
let previous = -1;
let maxGap = 0;
for (const level of selection) {
    const start = performance.now();
    const r = analyze(getLevelBoard(level - 1));
    const ms = (performance.now() - start).toFixed(1);
    console.log([level, r.score.toFixed(5), r.openings.length, r.doubles.length, r.min, r.peak,
        r.chain, r.states, ms, r.route?.map(engine.describeMove).join(' → ')].join(','));
    if (!check) continue;
    assert.ok(Number.isFinite(r.score) && r.score > previous, 'Difficulty regression at ' + level);
    if (level > 1) maxGap = Math.max(maxGap, r.score - previous);
    previous = r.score;
    assert.ok(r.openings.length >= (level <= 5 ? 12 : level <= 10 ? 10 : level <= 20 ? 8 : level <= 40 ? 5 : 2),
        'Too few openings at ' + level);
    if (level <= 5) {
        assert.equal(r.min, 6);
        assert.ok(r.doubles.length >= (level <= 3 ? 12 : 10));
    }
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
    assert.ok(maxGap < 0.5, 'Difficulty spike');
}
