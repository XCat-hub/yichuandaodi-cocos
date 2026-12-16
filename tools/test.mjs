import assert from 'node:assert/strict';
import { engine } from './core.mjs';
import { analyze } from './difficulty.mjs';

const { GameSession, validDailyResume, validResume } = await import('../assets/scripts/core/GameSession.ts');
const {
    CHAPTER_COUNT,
    CHAPTER_SIZE,
    computeStars,
    getChapterIndex,
    getChapterName,
    getChapterRange,
    getChapterStars,
    getLevelBoard,
    getLevelMinSteps,
    getLevelStars,
    getTotalStars,
    LEVEL_COUNT,
} = await import('../assets/scripts/core/LevelManager.ts');
const {
    computeDailyStreak,
    DAILY_POOL,
    getDailyChallenge,
    getDailyStars,
    getTodayDateKey,
    isValidDateKey,
    shiftDateKey,
} = await import('../assets/scripts/core/DailyChallenge.ts');
const { SaveManager } = await import('../assets/scripts/core/SaveManager.ts');

const v1Key = 'yichuandaodi_save_v1';
const v2Key = 'yichuandaodi_save_v2';
const v3Key = 'yichuandaodi_save_v3';
const key = 'yichuandaodi_save_v4';
const FINAL_IDX = LEVEL_COUNT - 1;

function memory(values = {}) {
    return {
        getItem: k => values[k] ?? null,
        setItem: (k, v) => { values[k] = v; },
    };
}

const load = store => new SaveManager(store).data;
const storage = memory();
const saves = new SaveManager(storage);
const game = new GameSession(3);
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
assert.equal(resumed.position.board, getLevelBoard(3));
assert.equal(resumed.steps, 0);
assert.equal(validResume({ ...saved.resume, board: '.'.repeat(35) + 'P' }, 3), null);
assert.equal(validResume({ ...saved.resume, history: [null] }, 3), null);
assert.equal(validResume({ ...saved.resume, stack: 'SSSSSSS' }, 3), null);
assert.equal(validResume(saved.resume, 4), null);

while (game.status === 'playing') assert.ok(game.play(game.hint()));
assert.equal(game.status, 'won');
assert.ok(game.steps >= 7);
saves.commit(game);
saves.flush();
assert.equal(load(storage).currentLevel, 4);
assert.equal(load(storage).unlockedLevel, 4);
assert.equal(load(storage).bestMoves[3], game.steps);
assert.equal(load(storage).resume, null);
assert.equal(game.play(0), false);
assert.equal(game.undo(), false);
saves.commit(new GameSession(3));
assert.equal(load(storage).currentLevel, 3);
assert.equal(load(storage).unlockedLevel, 4);

// Switching levels keeps both boards, even across restarts and replay wins.
{
    const store = memory({ [key]: JSON.stringify({ currentLevel: FINAL_IDX, unlockedLevel: FINAL_IDX, bestMoves: { [FINAL_IDX - 1]: 11 } }) });
    const manager = new SaveManager(store);
    for (const invalid of [-1, 1.5, NaN, LEVEL_COUNT]) assert.equal(manager.sessionForLevel(invalid), null);
    const latest = manager.sessionForLevel(FINAL_IDX);
    assert.ok(latest.play(latest.hint()));
    manager.commit(latest);
    const replay = manager.sessionForLevel(FINAL_IDX - 1);
    assert.ok(replay.play(replay.hint()));
    manager.commit(replay);
    const restart = new SaveManager(store);
    assert.deepEqual(restart.sessionForLevel(FINAL_IDX - 1).checkpoint(), replay.checkpoint());
    const restored = restart.sessionForLevel(FINAL_IDX);
    assert.deepEqual(restored.checkpoint(), latest.checkpoint());
    assert.ok(restored.undo());
    assert.equal(restored.position.board, getLevelBoard(FINAL_IDX));
    restart.commit(restored);
    assert.equal(restart.sessionForLevel(FINAL_IDX - 1).steps, 1);
    restart.commit(latest);
    restart.commit(replay);
    while (replay.status === 'playing') assert.ok(replay.play(replay.hint()));
    restart.commit(replay);
    const next = load(store);
    assert.equal(next.currentLevel, FINAL_IDX);
    assert.equal(next.unlockedLevel, FINAL_IDX);
    assert.equal(next.bestMoves[FINAL_IDX - 1], replay.steps);
    assert.deepEqual(next.resume, latest.checkpoint());
    assert.equal(next.paused?.[FINAL_IDX - 1], undefined);
    assert.equal(next.paused?.[FINAL_IDX], undefined);
    restart.commit(new GameSession(FINAL_IDX - 1)); // Replay again from the victory screen.
    assert.deepEqual(load(store).paused[FINAL_IDX], latest.checkpoint());
    restart.commit(restart.sessionForLevel(FINAL_IDX));
    restart.commit(new GameSession(FINAL_IDX)); // Explicit reset clears the active checkpoint.
    assert.equal(new SaveManager(store).sessionForLevel(FINAL_IDX).steps, 0);
    const damaged = { ...next, paused: { 0: latest.checkpoint(), [FINAL_IDX - 1]: { history: [] }, [FINAL_IDX]: latest.checkpoint() } };
    assert.equal(load(memory({ [key]: JSON.stringify(damaged) })).paused, undefined);
}

// Save migrations (v1, v2, and v3 -> v4 including unlocking Level 21 after clearing v3's Level 20).
{
    const legacy = { currentLevel: 2, unlockedLevel: 3, soundEnabled: false, bestMoves: { 2: 9 } };
    const migration = memory({ [v1Key]: JSON.stringify(legacy) });
    assert.deepEqual(load(migration), { ...legacy, bestMoves: {}, resume: null });
    assert.ok(migration.getItem(key) && migration.getItem(v1Key));

    const oldThird = 'OOOSBOOPBSOGBSSSSGBPPPGGBPGPGPPBBBBP';
    const changed = { ...legacy, unlockedLevel: 2, resume: { level: 2, board: oldThird, stack: '', history: [] } };
    const upgraded = load(memory({ [v1Key]: JSON.stringify(changed) }));
    assert.equal(upgraded.resume, null);
    assert.equal(upgraded.currentLevel, 2);
    assert.equal(upgraded.soundEnabled, false);

    assert.equal(load(memory({ [key]: JSON.stringify({ currentLevel: -5, unlockedLevel: 0.5,
        bestMoves: { 1: -1 }, resume: { level: 0, history: 'bad' } }) })).currentLevel, 0);
    assert.equal(load(memory({ [key]: 'null' })).resume, null);
    assert.equal(load(memory({ [key]: '[]' })).currentLevel, 0);

    // v2 migration clamps out-of-range level indices to the new 70-level cap.
    const oldSave = { currentLevel: 130, unlockedLevel: 145, soundEnabled: false, bestMoves: { 0: 6, 1: 6, 130: 8 } };
    const oldStore = memory({ [v2Key]: JSON.stringify(oldSave) });
    const migrated = new SaveManager(oldStore);
    assert.ok(migrated.migrated);
    assert.deepEqual(migrated.data, {
        currentLevel: FINAL_IDX,
        unlockedLevel: FINAL_IDX,
        soundEnabled: false,
        bestMoves: { 0: 6 },
        resume: null,
    });
    assert.equal(oldStore.getItem(v2Key), JSON.stringify(oldSave));
    assert.equal(new SaveManager(oldStore).migrated, false);

    // v3 -> v4: player who cleared old Lv 20 (index 19) directly unlocks Lv 21 (index 20).
    const v3ClearedAll = {
        currentLevel: 19,
        unlockedLevel: 19,
        soundEnabled: true,
        language: 'zh',
        bestMoves: { 0: 6, 1: 6, 19: 10 },
        resume: null,
    };
    const v3Store = memory({ [v3Key]: JSON.stringify(v3ClearedAll) });
    const v3Mig = new SaveManager(v3Store);
    assert.ok(v3Mig.migrated);
    assert.equal(v3Mig.data.unlockedLevel, 20);
    assert.equal(v3Mig.data.currentLevel, 20);
    assert.deepEqual(v3Mig.data.bestMoves, { 0: 6 });
    assert.equal(v3Mig.data.language, 'zh');
    assert.ok(v3Store.getItem(v3Key)); // v3 key kept intact for rollback

    // v3 -> v4: player who cleared old Lv 20 while replaying Lv 5 still unlocks Lv 21 without losing currentLevel.
    const v3Replaying = {
        currentLevel: 4,
        unlockedLevel: 19,
        soundEnabled: false,
        bestMoves: { 0: 6, 4: 8, 19: 10 },
        resume: null,
    };
    const v3ReplayMig = new SaveManager(memory({ [v3Key]: JSON.stringify(v3Replaying) }));
    assert.equal(v3ReplayMig.data.unlockedLevel, 20);
    assert.equal(v3ReplayMig.data.currentLevel, 4);

    // v3 -> v4: player who reached old Lv 20 without clearing it stays at unlockedLevel 19.
    const v3Uncleared = {
        currentLevel: 19,
        unlockedLevel: 19,
        soundEnabled: true,
        bestMoves: { 0: 6, 18: 9 },
        resume: null,
    };
    const v3UnclearedMig = new SaveManager(memory({ [v3Key]: JSON.stringify(v3Uncleared) }));
    assert.equal(v3UnclearedMig.data.unlockedLevel, 19);
    assert.equal(v3UnclearedMig.data.currentLevel, 19);

    // Finish final level (Lv 70) check
    const final = migrated.sessionForLevel(FINAL_IDX);
    while (final.status === 'playing') assert.ok(final.play(final.hint()));
    assert.equal(final.status, 'won');
    migrated.commit(final);
    assert.equal(load(oldStore).currentLevel, FINAL_IDX);
    assert.equal(load(oldStore).unlockedLevel, FINAL_IDX);
    assert.equal(load(oldStore).bestMoves[FINAL_IDX], final.steps);
    assert.equal(load(oldStore).resume, null);
    assert.equal(migrated.sessionForLevel(LEVEL_COUNT), null);
    assert.equal(migrated.sessionForLevel(FINAL_IDX).steps, 0);
}

// Engine mechanics & loss / bounds tests
{
    const full = engine.simulateMove('POOOOO' + '.'.repeat(30), 'SOSOSO', 0);
    assert.equal(full.count, 1);
    assert.equal(full.stack.length, 7);
    const match = engine.simulateMove('P' + '.'.repeat(35), 'SOSOPP', 0);
    assert.equal(match.stack, 'SOSO');
    const failed = new GameSession(27);
    while (failed.status === 'playing') {
        const { board, stack } = failed.position;
        const choices = Array.from({ length: 24 }, (_, i) => i)
            .map(i => ({ i, state: engine.simulateMove(board, stack, i) }))
            .filter(c => c.state)
            .sort((a, b) => b.state.stack.length - a.state.stack.length);
        assert.ok(failed.play(choices[0].i));
    }
    assert.equal(failed.status, 'lost');
    saves.commit(failed);
    assert.ok(failed.undo());
    assert.deepEqual(load(storage).resume, failed.checkpoint());
    for (const index of [-1, LEVEL_COUNT, 100, 1.5, NaN]) assert.throws(() => getLevelBoard(index), RangeError);
}

// Verify 3-star evaluation & chapter helpers
{
    assert.equal(LEVEL_COUNT, 70);
    assert.equal(CHAPTER_COUNT, 7);
    assert.equal(CHAPTER_SIZE, 10);
    assert.equal(computeStars(6, 6), 3);
    assert.equal(computeStars(7, 6), 2);
    assert.equal(computeStars(8, 6), 1);
    assert.equal(computeStars(11, 6), 1);

    const lv1Min = getLevelMinSteps(0);
    assert.equal(lv1Min, 6);
    assert.equal(getLevelStars(0, 6), 3);
    assert.equal(getLevelStars(0, 7), 2);
    assert.equal(getLevelStars(0, 8), 1);

    assert.equal(getChapterIndex(0), 0);
    assert.equal(getChapterIndex(9), 0);
    assert.equal(getChapterIndex(10), 1);
    assert.equal(getChapterIndex(69), 6);
    assert.deepEqual(getChapterRange(0), { start: 0, end: 10 });
    assert.deepEqual(getChapterRange(6), { start: 60, end: 70 });
    for (let ch = 0; ch < CHAPTER_COUNT; ch++) {
        assert.ok(getChapterName(ch, 'zh').length > 0);
        assert.ok(getChapterName(ch, 'en').length > 0);
    }

    const sampleBest = {
        0: getLevelMinSteps(0),       // 3 stars (Ch 1)
        1: getLevelMinSteps(1) + 1,   // 2 stars (Ch 1)
        2: getLevelMinSteps(2) + 2,   // 1 star  (Ch 1)
        10: getLevelMinSteps(10),     // 3 stars (Ch 2)
    };
    assert.equal(getTotalStars(sampleBest), 9);
    assert.deepEqual(getChapterStars(0, sampleBest), { earned: 6, max: 30 });
    assert.deepEqual(getChapterStars(1, sampleBest), { earned: 3, max: 30 });
    assert.deepEqual(getChapterStars(2, sampleBest), { earned: 0, max: 30 });
}

// Verify Daily Challenge selection, streaks, resume, and SaveManager isolation from campaign.
{
    assert.ok(DAILY_POOL.length >= 60);
    assert.equal(isValidDateKey('2026-12-16'), true);
    assert.equal(isValidDateKey('2026-02-29'), false);
    assert.equal(isValidDateKey('2024-02-29'), true);
    assert.equal(isValidDateKey('bad-date'), false);
    assert.ok(isValidDateKey(getTodayDateKey(new Date(2026, 11, 16))));

    // Consecutive 60 days cover all 60 distinct puzzles without repeats.
    const seenIndices = new Set();
    let cursor = '2026-01-01';
    for (let i = 0; i < DAILY_POOL.length; i++) {
        const info = getDailyChallenge(cursor);
        assert.equal(info.dateKey, cursor);
        assert.equal(info.board, DAILY_POOL[info.poolIndex].board);
        assert.equal(info.minSteps, DAILY_POOL[info.poolIndex].minSteps);
        seenIndices.add(info.poolIndex);
        cursor = shiftDateKey(cursor, 1);
    }
    assert.equal(seenIndices.size, DAILY_POOL.length);

    // Streak calculation
    assert.equal(computeDailyStreak([], '2026-12-16'), 0);
    assert.equal(computeDailyStreak(['2026-12-16'], '2026-12-16'), 1);
    assert.equal(computeDailyStreak(['2026-12-14', '2026-12-15', '2026-12-16'], '2026-12-16'), 3);
    // Still keeps streak from yesterday if today hasn't been completed yet
    assert.equal(computeDailyStreak(['2026-12-14', '2026-12-15'], '2026-12-16'), 2);
    // Broken streak resets to 0
    assert.equal(computeDailyStreak(['2026-12-13', '2026-12-14'], '2026-12-16'), 0);

    // Daily gameplay, resume, win, and non-interference with campaign progress
    const dStore = memory();
    const dSaves = new SaveManager(dStore);
    const campSession = dSaves.sessionForLevel(0);
    assert.ok(campSession.play(campSession.hint()));
    dSaves.commit(campSession);
    const campCheckpointBefore = dSaves.data.resume;

    const today = '2026-12-16';
    const dSession = dSaves.sessionForDaily(today);
    assert.equal(dSession.isDaily, true);
    assert.equal(dSession.dailyDateKey, today);
    assert.ok(dSession.play(dSession.hint()));
    dSaves.commit(dSession);

    // Reload from storage: campaign resume untouched, daily resume restored!
    const dReloaded = new SaveManager(dStore);
    assert.deepEqual(dReloaded.data.resume, campCheckpointBefore);
    assert.equal(dReloaded.data.currentLevel, 0);
    assert.equal(dReloaded.data.unlockedLevel, 0);
    assert.ok(validDailyResume(dReloaded.data.dailyResume, today));
    assert.equal(validDailyResume(dReloaded.data.dailyResume, '2026-12-17'), null);

    const dResumed = dReloaded.sessionForDaily(today);
    assert.equal(dResumed.steps, 1);
    while (dResumed.status === 'playing') assert.ok(dResumed.play(dResumed.hint()));
    assert.equal(dResumed.status, 'won');
    dReloaded.commit(dResumed);

    const afterDaily = new SaveManager(dStore);
    const rec = afterDaily.getDailyRecord(today);
    assert.ok(rec);
    assert.equal(rec.bestMoves, dResumed.steps);
    assert.equal(rec.stars, getDailyStars(today, dResumed.steps));
    assert.equal(afterDaily.data.dailyResume, undefined);
    assert.deepEqual(afterDaily.data.resume, campCheckpointBefore);
    const stats = afterDaily.getDailyStats(today);
    assert.equal(stats.completedCount, 1);
    assert.equal(stats.streak, 1);
    assert.deepEqual(stats.todayRecord, rec);
}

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
    const levelIdx = 38;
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
    assert.equal(asyncSol.minSteps, getLevelMinSteps(levelIdx));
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
    const doomed = new GameSession(27);
    while (doomed.status === 'playing') {
        const { board, stack } = doomed.position;
        const choices = Array.from({ length: 24 }, (_, i) => i)
            .map(i => ({ i, state: engine.simulateMove(board, stack, i) }))
            .filter(c => c.state)
            .sort((a, b) => b.state.stack.length - a.state.stack.length);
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

    const baseSafe = { x: 0, y: 68, width: 840, height: 1660 };
    assert.deepEqual(applyTopSafeInset(baseSafe, 840, 1820, 180), {
        x: 0,
        y: 68,
        width: 840,
        height: 1572,
    });
    assert.deepEqual(applyTopSafeInset(baseSafe, 840, 1820, 60), baseSafe);
    assert.deepEqual(applyTopSafeInset({ x: 0, y: 0, width: 0, height: 0 }, 840, 1820, 150), {
        x: 0,
        y: 0,
        width: 840,
        height: 1670,
    });
}

console.log('Core gameplay, 70-level chapters, 3-star rating, daily challenge, resume, undo, rescue, i18n, platform, v3->v4 migration, and solution catalog checks passed.');
