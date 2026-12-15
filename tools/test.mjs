import assert from 'node:assert/strict';
import { engine } from './core.mjs';
import { analyze } from './difficulty.mjs';

const { GameSession, validResume } = await import('../assets/scripts/core/GameSession.ts');
const { getLevelBoard } = await import('../assets/scripts/core/LevelManager.ts');
const { SaveManager } = await import('../assets/scripts/core/SaveManager.ts');
const legacyKey = 'yichuandaodi_save_v1';
const previousKey = 'yichuandaodi_save_v2';
const key = 'yichuandaodi_save_v3';
function memory(values = {}) {
    return {
        getItem: k => values[k] ?? null,
        setItem: (k,v) => { values[k] = v; },
    };
}
const load = store => new SaveManager(store).data;
const storage = memory();
const saves = new SaveManager(storage);
const game = new GameSession(2);
assert.equal(game.play(-1), false);
assert.equal(game.steps, 0);
assert.equal(game.undo(), false);
assert.ok(game.play(game.hint()));
saves.setSound(false);
saves.commit(game);
const saved = load(storage);
assert.equal(saved.soundEnabled, false);
const resumed = new GameSession(saved.currentLevel, saved.resume);
assert.deepEqual(resumed.position, game.position);
assert.ok(resumed.undo());
assert.equal(resumed.position.board, getLevelBoard(2));
assert.equal(resumed.steps, 0);
assert.equal(validResume({ ...saved.resume, board: '.'.repeat(35) + 'P' }, 2), null);
assert.equal(validResume({ ...saved.resume, history: [null] }, 2), null);
assert.equal(validResume({ ...saved.resume, stack: 'SSSSSSS' }, 2), null);
assert.equal(validResume(saved.resume, 3), null);

while (game.status === 'playing') assert.ok(game.play(game.hint()));
assert.equal(game.status, 'won');
assert.ok(game.steps >= 7);
saves.commit(game);
saves.flush();
assert.equal(load(storage).currentLevel, 3);
assert.equal(load(storage).unlockedLevel, 3);
assert.equal(load(storage).bestMoves[2], game.steps);
assert.equal(load(storage).resume, null);
assert.equal(game.play(0), false);
assert.equal(game.undo(), false);
saves.commit(new GameSession(2));
assert.equal(load(storage).currentLevel, 2);
assert.equal(load(storage).unlockedLevel, 3);

// Switching levels keeps both boards, even across restarts and replay wins.
{
    const store = memory({ [key]: JSON.stringify({ currentLevel: 19, unlockedLevel: 19, bestMoves: { 18: 11 } }) });
    const manager = new SaveManager(store);
    for (const invalid of [-1, 1.5, NaN, 20]) assert.equal(manager.sessionForLevel(invalid), null);
    const latest = manager.sessionForLevel(19);
    assert.ok(latest.play(latest.hint()));
    manager.commit(latest);
    const replay = manager.sessionForLevel(18);
    assert.ok(replay.play(replay.hint()));
    manager.commit(replay);
    const restart = new SaveManager(store);
    assert.deepEqual(restart.sessionForLevel(18).checkpoint(), replay.checkpoint());
    const restored = restart.sessionForLevel(19);
    assert.deepEqual(restored.checkpoint(), latest.checkpoint());
    assert.ok(restored.undo());
    assert.equal(restored.position.board, getLevelBoard(19));
    restart.commit(restored);
    assert.equal(restart.sessionForLevel(18).steps, 1);
    restart.commit(latest);
    restart.commit(replay);
    while (replay.status === 'playing') assert.ok(replay.play(replay.hint()));
    restart.commit(replay);
    const next = load(store);
    assert.equal(next.currentLevel, 19);
    assert.equal(next.unlockedLevel, 19);
    assert.equal(next.bestMoves[18], replay.steps);
    assert.deepEqual(next.resume, latest.checkpoint());
    assert.equal(next.paused?.[18], undefined);
    assert.equal(next.paused?.[19], undefined);
    restart.commit(new GameSession(18)); // Replay again from the victory screen.
    assert.deepEqual(load(store).paused[19], latest.checkpoint());
    restart.commit(restart.sessionForLevel(19));
    restart.commit(new GameSession(19)); // Explicit reset clears the active checkpoint.
    assert.equal(new SaveManager(store).sessionForLevel(19).steps, 0);
    const damaged = { ...next, paused: { 0: latest.checkpoint(), 18: { history: [] }, 19: latest.checkpoint() } };
    assert.equal(load(memory({ [key]: JSON.stringify(damaged) })).paused, undefined);
}

const legacy = { currentLevel: 2, unlockedLevel: 3, soundEnabled: false, bestMoves: { 2: 9 } };
const migration = memory({ [legacyKey]: JSON.stringify(legacy) });
assert.deepEqual(load(migration), { ...legacy, bestMoves: {}, resume: null });
assert.ok(migration.getItem(key) && migration.getItem(legacyKey));
const oldThird = 'OOOSBOOPBSOGBSSSSGBPPPGGBPGPGPPBBBBP';
const changed = { ...legacy, unlockedLevel: 2, resume: { level: 2, board: oldThird, stack: '', history: [] } };
const upgraded = load(memory({ [legacyKey]: JSON.stringify(changed) }));
assert.equal(upgraded.resume, null);
assert.equal(upgraded.currentLevel, 2);
assert.equal(upgraded.soundEnabled, false);
assert.equal(load(memory({ [key]: JSON.stringify({ currentLevel: -5, unlockedLevel: 0.5,
    bestMoves: { 1: -1 }, resume: { level: 0, history: 'bad' } }) })).currentLevel, 0);
assert.equal(load(memory({ [key]: 'null' })).resume, null);
assert.equal(load(memory({ [key]: '[]' })).currentLevel, 0);
const oldSave = { currentLevel: 130, unlockedLevel: 145, soundEnabled: false, bestMoves: { 0: 6, 1: 6, 130: 8 } };
const oldStore = memory({ [previousKey]: JSON.stringify(oldSave) });
const migrated = new SaveManager(oldStore);
assert.ok(migrated.migrated);
assert.deepEqual(migrated.data, { currentLevel: 19, unlockedLevel: 19, soundEnabled: false,
    bestMoves: { 0: 6 }, resume: null });
assert.equal(oldStore.getItem(previousKey), JSON.stringify(oldSave));
assert.equal(new SaveManager(oldStore).migrated, false);
const before = analyze(oldThird);
const after = analyze(getLevelBoard(2));
assert.equal(before.min, 9);
assert.equal(before.doubles.length, 0);
assert.ok(after.min < before.min && after.score < before.score && after.turns >= 1 && after.blanks >= 1);
console.log('Level 3 score', before.score, '=>', after.score);

const full = engine.simulateMove('POOOOO' + '.'.repeat(30), 'SOSOSO', 0);
assert.equal(full.count, 1);
assert.equal(full.stack.length, 7);
const match = engine.simulateMove('P' + '.'.repeat(35), 'SOSOPP', 0);
assert.equal(match.stack, 'SOSO');
const failed = new GameSession(9);
while (failed.status === 'playing') {
    const { board, stack } = failed.position;
    const choices = Array.from({ length: 24 }, (_, i) => i)
        .map(i => ({ i, state: engine.simulateMove(board, stack, i) }))
        .filter(c => c.state).sort((a,b) => b.state.stack.length - a.state.stack.length);
    assert.ok(failed.play(choices[0].i));
}
assert.equal(failed.status, 'lost');
saves.commit(failed);
assert.ok(failed.undo());
assert.deepEqual(load(storage).resume, failed.checkpoint());
for (const index of [-1, 20, 100, 1.5, NaN]) assert.throws(() => getLevelBoard(index), RangeError);
const final = migrated.sessionForLevel(19);
while (final.status === 'playing') assert.ok(final.play(final.hint()));
assert.equal(final.status, 'won');
migrated.commit(final);
assert.equal(load(oldStore).currentLevel, 19);
assert.equal(load(oldStore).unlockedLevel, 19);
assert.equal(load(oldStore).bestMoves[19], final.steps);
assert.equal(load(oldStore).resume, null);
assert.equal(migrated.sessionForLevel(20), null);
assert.equal(migrated.sessionForLevel(19).steps, 0);

const {
    buildLevelSolutions,
    formatMoveShort,
    formatRouteShort,
    formatWayCount,
    randomIntInRange,
    SolutionBuilder,
} = await import('../assets/scripts/core/SolutionCatalog.ts');

// Verify exact winning path counting, incremental building, unranking, and full replay.
{
    const levelIdx = 12;
    const board = getLevelBoard(levelIdx);
    const syncSol = buildLevelSolutions(board);
    const builder = new SolutionBuilder(board);
    let chunks = 0;
    while (!builder.step(120)) chunks++;
    assert.ok(chunks > 1);
    const asyncSol = builder.result;
    assert.ok(asyncSol);
    assert.equal(asyncSol.totalWays, syncSol.totalWays);
    assert.equal(asyncSol.minSteps, syncSol.minSteps);
    assert.equal(asyncSol.minSteps, analyze(board).min);
    assert.ok(asyncSol.totalWays > 0);
    assert.ok(Number.isSafeInteger(asyncSol.totalWays));

    // Openings sum strictly to totalWays and partition [0, totalWays).
    const openings = asyncSol.getOpenings();
    assert.equal(openings.length, analyze(board).openings.length);
    let cursor = 0;
    for (const op of openings) {
        assert.equal(op.startIndex, cursor);
        assert.equal(op.endIndex, cursor + op.ways);
        const firstPath = asyncSol.getPath(op.startIndex);
        const lastPath = asyncSol.getPath(op.endIndex - 1);
        assert.equal(firstPath[0], op.move);
        assert.equal(lastPath[0], op.move);
        cursor = op.endIndex;
    }
    assert.equal(cursor, asyncSol.totalWays);

    // Replay first, middle, last, and random sampled solutions through GameSession.
    const samples = [
        0,
        Math.floor(asyncSol.totalWays / 2),
        asyncSol.totalWays - 1,
        randomIntInRange(0, asyncSol.totalWays),
    ];
    for (const idx of samples) {
        const moves = asyncSol.getPath(idx);
        assert.ok(moves && moves.length >= asyncSol.minSteps);
        const g = new GameSession(levelIdx);
        for (const m of moves) assert.ok(g.play(m));
        assert.equal(g.status, 'won');
    }

    // Distinctness across a page & out-of-range guards.
    const page = asyncSol.getPage(0, 10);
    assert.equal(page.length, 10);
    assert.equal(new Set(page.map(e => e.moves.join(','))).size, 10);
    assert.equal(asyncSol.getPath(-1), null);
    assert.equal(asyncSol.getPath(asyncSol.totalWays), null);

    // Verify Level 1 huge safe-integer counting & unranking.
    const lv1 = buildLevelSolutions(getLevelBoard(0));
    assert.equal(lv1.totalWays, 42479889408);
    assert.ok(Number.isSafeInteger(lv1.totalWays));
    assert.equal(formatWayCount(lv1.totalWays), '42,479,889,408');
    const lv1Mid = lv1.getPath(20000000000);
    assert.ok(lv1Mid);
    const g1 = new GameSession(0);
    for (const m of lv1Mid) assert.ok(g1.play(m));
    assert.equal(g1.status, 'won');
    assert.equal(formatMoveShort(0), '1行→');
    assert.equal(formatMoveShort(14), '3列↓');
    assert.equal(formatRouteShort([0, 14]), '1行→ · 3列↓');
    assert.equal(formatMoveShort(0, 'en'), 'R1→');
    assert.equal(formatMoveShort(14, 'en'), 'C3↓');
    assert.equal(formatRouteShort([0, 14], 'en'), 'R1→ · C3↓');
}

// Verify bilingual I18n, SaveManager language persistence, and GameSession.rescue().
{
    const { detectSystemLang, getStrings } = await import('../assets/scripts/core/I18n.ts');
    const { CAMPAIGN, LEVEL_TIPS, LEVEL_TIPS_EN, getLevelTip } = await import('../assets/scripts/core/Campaign.ts');
    assert.equal(detectSystemLang('en-US'), 'en');
    assert.equal(detectSystemLang('fr-FR'), 'en');
    assert.equal(detectSystemLang('zh-CN'), 'zh');
    assert.equal(detectSystemLang('zh-Hant-TW'), 'zh');
    assert.equal(getStrings('en').appName, 'Fruit Skewer');
    assert.equal(getStrings('zh').appName, '一串到底');
    assert.equal(LEVEL_TIPS.length, CAMPAIGN.length);
    assert.equal(LEVEL_TIPS_EN.length, CAMPAIGN.length);
    for (let i = 0; i < CAMPAIGN.length; i++) {
        assert.ok(getLevelTip(i, 'en').length > 0);
        assert.ok(getLevelTip(i, 'zh').length > 0);
    }
    assert.equal(engine.describeMove(0, 'en'), 'Row 1 →');
    assert.equal(engine.describeMove(14, 'en'), 'Col 3 ↓');

    // Language persistence in SaveManager
    const langStore = memory();
    const langSaves = new SaveManager(langStore);
    assert.equal(langSaves.data.language, undefined);
    langSaves.setLanguage('en');
    assert.equal(load(langStore).language, 'en');
    langSaves.setLanguage('zh');
    assert.equal(load(langStore).language, 'zh');
    assert.equal(load(memory({ [key]: JSON.stringify({ language: 'invalid' }) })).language, undefined);

    // Rescue from a lost state rewinds to a solvable state and can win via hint()
    const doomed = new GameSession(9);
    while (doomed.status === 'playing') {
        const { board, stack } = doomed.position;
        const choices = Array.from({ length: 24 }, (_, i) => i)
            .map(i => ({ i, state: engine.simulateMove(board, stack, i) }))
            .filter(c => c.state).sort((a, b) => b.state.stack.length - a.state.stack.length);
        assert.ok(doomed.play(choices[0].i));
    }
    assert.equal(doomed.status, 'lost');
    const rescued = doomed.rescue();
    assert.ok(rescued && rescued.stepsRewound >= 1 && rescued.nextMove >= 0);
    assert.equal(doomed.status, 'playing');
    assert.ok(doomed.play(rescued.nextMove));
    while (doomed.status === 'playing') assert.ok(doomed.play(doomed.hint()));
    assert.equal(doomed.status, 'won');
}

// Verify multi-platform config and WeChat top capsule safe-area clamping.
{
    const { APP_CONFIG, requiresAdForHint, shouldUseRewardedAdForHint } = await import(
        '../assets/scripts/platform/AppConfig.ts'
    );
    const { applyTopSafeInset } = await import('../assets/scripts/platform/PlatformTypes.ts');

    assert.equal(requiresAdForHint(0), false);
    assert.equal(requiresAdForHint(APP_CONFIG.FREE_HINT_LEVEL_COUNT - 1), false);
    assert.equal(requiresAdForHint(APP_CONFIG.FREE_HINT_LEVEL_COUNT), true);
    assert.equal(shouldUseRewardedAdForHint(APP_CONFIG.FREE_HINT_LEVEL_COUNT, true), true);
    assert.equal(shouldUseRewardedAdForHint(APP_CONFIG.FREE_HINT_LEVEL_COUNT, false), false);
    assert.equal(shouldUseRewardedAdForHint(0, true), false);

    // Safe area already has bottom=68, top=92 (68 + 1660 = 1728 out of 1820).
    const baseSafe = { x: 0, y: 68, width: 840, height: 1660 };
    // Capsule inset 180 pushes top edge down to 1640 -> height becomes 1640 - 68 = 1572.
    assert.deepEqual(applyTopSafeInset(baseSafe, 840, 1820, 180), {
        x: 0,
        y: 68,
        width: 840,
        height: 1572,
    });
    // Smaller inset (60 < 92) preserves existing notch safe area.
    assert.deepEqual(applyTopSafeInset(baseSafe, 840, 1820, 60), baseSafe);
    // Empty SafeAreaRect falls back to full visible bounds before applying top inset.
    assert.deepEqual(applyTopSafeInset({ x: 0, y: 0, width: 0, height: 0 }, 840, 1820, 150), {
        x: 0,
        y: 0,
        width: 840,
        height: 1670,
    });
}

console.log('Core gameplay, resume, undo, rescue, i18n, platform, migration, win, loss, debug solutions and final level checks passed.');
