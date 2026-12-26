import assert from 'node:assert/strict';
import { engine } from './core.mjs';
import { analyze } from './difficulty.mjs';

const { GameSession, validResume } = await import('../assets/scripts/core/GameSession.ts');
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
const { SaveManager } = await import('../assets/scripts/core/SaveManager.ts');

const v1Key = 'yichuandaodi_save_v1';
const v2Key = 'yichuandaodi_save_v2';
const v3Key = 'yichuandaodi_save_v3';
const v4Key = 'yichuandaodi_save_v4';
const v5Key = 'yichuandaodi_save_v5';
const key = 'yichuandaodi_save_v6';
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
    const freshManager = new SaveManager(memory());
    assert.equal(freshManager.sessionForLevel(10), null);
    assert.equal(freshManager.sessionForLevel(LEVEL_COUNT, true), null);
    assert.equal(freshManager.sessionForLevel(10, true).level, 10);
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

    // v2 migration clamps out-of-range level indices to the current level cap.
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

    // v3 -> v5: player who reached old Lv 20 without clearing it stays at unlockedLevel 19.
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

    // v4 -> v5: preserves unlocked progress, language, and Lv 1 bestMoves; drops stale resumes and legacy fields.
    const v4Save = {
        currentLevel: 25,
        unlockedLevel: 32,
        soundEnabled: false,
        language: 'en',
        bestMoves: { 0: 6, 12: 8, 24: 9 },
        resume: { level: 25, board: 'S'.repeat(36), stack: '', history: [] },
        dailyRecords: { '2026-12-15': { bestMoves: 7, stars: 3 } },
    };
    const v4Store = memory({ [v4Key]: JSON.stringify(v4Save) });
    const v4Mig = new SaveManager(v4Store);
    assert.ok(v4Mig.migrated);
    assert.equal(v4Mig.data.currentLevel, 25);
    assert.equal(v4Mig.data.unlockedLevel, 32);
    assert.equal(v4Mig.data.soundEnabled, false);
    assert.equal(v4Mig.data.language, 'en');
    assert.deepEqual(v4Mig.data.bestMoves, { 0: 6 });
    assert.equal(v4Mig.data.resume, null);
    assert.ok(v4Store.getItem(v4Key)); // v4 key kept intact for rollback
    assert.equal(new SaveManager(v4Store).migrated, false);

    // v5 -> v6 (70 -> 50 levels): clamps progress to the new final level and keeps only Lv 1 bestMoves.
    const v5Save = {
        currentLevel: 62,
        unlockedLevel: 65,
        soundEnabled: false,
        language: 'en',
        bestMoves: { 0: 6, 12: 8, 62: 10 },
        resume: { level: 62, board: 'S'.repeat(36), stack: '', history: [] },
    };
    const v5Store = memory({ [v5Key]: JSON.stringify(v5Save) });
    const v5Mig = new SaveManager(v5Store);
    assert.ok(v5Mig.migrated);
    assert.equal(v5Mig.data.currentLevel, FINAL_IDX);
    assert.equal(v5Mig.data.unlockedLevel, FINAL_IDX);
    assert.equal(v5Mig.data.soundEnabled, false);
    assert.equal(v5Mig.data.language, 'en');
    assert.deepEqual(v5Mig.data.bestMoves, { 0: 6 });
    assert.equal(v5Mig.data.resume, null);
    assert.equal(v5Store.getItem(v5Key), JSON.stringify(v5Save)); // v5 key kept intact for rollback
    assert.equal(new SaveManager(v5Store).migrated, false);

    // Finish final level check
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

// Special mechanics tests: Board validation, Shaped Trays ('_'), Wooden Obstacles ('#')
{
    // 1. Standard matching & board validation (rejects removed wild 'W' symbol)
    assert.equal(engine.isFruitCell('W'), false);
    assert.equal(engine.nextStack('SS', 'S'), '');
    assert.equal(engine.nextStack('SO', 'O'), 'SOO');
    assert.equal(engine.nextStack('SOO', 'O'), 'S');
    assert.equal(engine.validateBoard('SSSSSSSSSSSSOOOOOOOOOPPPPPPPPPBBBBBB'), true);
    assert.equal(engine.validateBoard('SSSSSSSSSSSOOOOOOOOOPPPPPPPPPBBBBBBW'), false);
    assert.equal(engine.validateBoard('SSSSSSSSSSSOOOOOOOOOOPPPPPPPPPBBBBBB'), false);

    // 2. Shaped Trays ('_') — voids are skipped cleanly, never counted as remaining fruits
    const shapedBoard = '_S_S_S' + '_'.repeat(30);
    assert.equal(engine.validateBoard(shapedBoard), true);
    assert.equal(engine.remainingCount(shapedBoard), 3);
    assert.deepEqual(engine.getLineIndices(shapedBoard, 0), [1, 3, 5]);
    assert.deepEqual(engine.getLineIndices(shapedBoard, 6), [5, 3, 1]);
    const shapedRes = engine.simulateMove(shapedBoard, '', 0);
    assert.ok(shapedRes);
    assert.equal(shapedRes.stack, '');
    assert.equal(shapedRes.combos, 1);
    assert.equal(shapedRes.board, '_._._.' + '_'.repeat(30));
    assert.equal(engine.remainingCount(shapedRes.board), 0);
    assert.equal(engine.clearedCount(shapedRes.board, shapedRes.stack, 3), 3);

    // 3. Wooden Obstacles ('#') — stops skewer mid-line, creates directional splitting & entry blocking
    const obsBoard = 'SS#OOO' + '_'.repeat(30);
    assert.equal(engine.remainingCount(obsBoard), 5);
    assert.deepEqual(engine.getLineIndices(obsBoard, 0), [0, 1]);       // Row 1 -> hits '#' at idx 2
    assert.deepEqual(engine.getLineIndices(obsBoard, 6), [5, 4, 3]);    // Row 1 <- hits '#' at idx 2
    assert.equal(engine.getLineStopperIndex(obsBoard, 0), 2);
    assert.equal(engine.getLineStopperIndex(obsBoard, 6), 2);
    assert.equal(engine.isMoveBlockedAtEntry(obsBoard, 0), false);

    // Clear right side via Row 1 <-
    const obsRight = engine.simulateMove(obsBoard, '', 6);
    assert.ok(obsRight);
    assert.equal(obsRight.stack, '');
    assert.equal(obsRight.board.slice(0, 6), 'SS#...');
    assert.equal(engine.isMoveBlockedAtEntry(obsRight.board, 6), true);  // '#' blocks <- while SS remains behind it!
    assert.equal(engine.isMoveBlockedAtEntry(obsRight.board, 0), false); // -> can still pick SS

    // Edge obstacle blocks entry immediately
    const edgeBlocked = '#SSS..' + '_'.repeat(30);
    assert.deepEqual(engine.getLineIndices(edgeBlocked, 0), []);
    assert.equal(engine.isMoveBlockedAtEntry(edgeBlocked, 0), true);
    assert.deepEqual(engine.getLineIndices(edgeBlocked, 6), [3, 2, 1]);
    assert.equal(engine.isMoveBlockedAtEntry(edgeBlocked, 6), false);
    const clearedEdge = engine.simulateMove(edgeBlocked, '', 6);
    assert.ok(clearedEdge);
    assert.equal(engine.isMoveBlockedAtEntry(clearedEdge.board, 0), false); // no fruits remain behind '#'

    // GameSession tracks totalFruits accurately on shaped + obstacle boards
    const miniBoard = '_SS#__' + '_S____' + '_'.repeat(24); // 3 fruits (3S), 1 obstacle, 32 voids
    assert.equal(engine.validateBoard(miniBoard), true);
    const miniSession = new GameSession(-1, null, miniBoard);
    assert.equal(miniSession.totalFruits, 3);
    assert.ok(miniSession.play(0));  // picks S, S -> stack 'SS'
    assert.equal(miniSession.position.stack, 'SS');
    assert.ok(miniSession.play(13)); // col 2 down picks S -> 'SSS' pops!
    assert.equal(miniSession.status, 'won');

    // SaveManager accepts low bestMoves (e.g. 4-5) on shaped trays and >11 on obstacle levels
    const specialStore = memory({
        [key]: JSON.stringify({
            currentLevel: 35,
            unlockedLevel: 35,
            bestMoves: { 20: 5, 31: 13 },
        }),
    });
    const specialData = load(specialStore);
    assert.equal(specialData.bestMoves[20], 5);
    assert.equal(specialData.bestMoves[31], 13);
}

// Verify 3-star evaluation & chapter helpers
{
    assert.equal(LEVEL_COUNT, 50);
    assert.equal(CHAPTER_COUNT, 5);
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
    assert.equal(getChapterIndex(49), 4);
    assert.deepEqual(getChapterRange(0), { start: 0, end: 10 });
    assert.deepEqual(getChapterRange(4), { start: 40, end: 50 });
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

    // Openings sum strictly to totalWays, partition [0, totalWays), and sort optimal openings first.
    const openings = asyncSol.getOpenings();
    assert.equal(openings.length, analyze(board).openings.length);
    assert.equal(openings[0].minSteps, asyncSol.minSteps);
    let cursor = 0;
    let prevMin = 0;
    for (const op of openings) {
        assert.equal(op.startIndex, cursor);
        assert.equal(op.endIndex, cursor + op.ways);
        assert.ok(op.minSteps >= prevMin, 'Openings should be ordered by minSteps ascending');
        prevMin = op.minSteps;
        const firstPath = asyncSol.getPath(op.startIndex);
        const lastPath = asyncSol.getPath(op.endIndex - 1);
        assert.equal(firstPath[0], op.move);
        assert.equal(firstPath.length, op.minSteps);
        assert.equal(lastPath[0], op.move);
        cursor = op.endIndex;
    }
    assert.equal(cursor, asyncSol.totalWays);

    // First route (index 0) is guaranteed to be a shortest (3-star optimal) winning path.
    const bestRoute = asyncSol.getPath(0);
    assert.ok(bestRoute);
    assert.equal(bestRoute.length, asyncSol.minSteps);
    assert.equal(getLevelStars(levelIdx, bestRoute.length), 3);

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
    assert.equal(page[0].index, 0);
    assert.equal(page[0].moves.length, asyncSol.minSteps);
    assert.equal(new Set(page.map(e => e.moves.join(','))).size, 10);
    assert.equal(asyncSol.getPath(-1), null);
    assert.equal(asyncSol.getPath(asyncSol.totalWays), null);

    // Verify Level 1 huge safe-integer counting & unranking, with index 0 as 3-star optimal.
    const lv1 = buildLevelSolutions(getLevelBoard(0));
    assert.equal(lv1.totalWays, 42479889408);
    assert.ok(Number.isSafeInteger(lv1.totalWays));
    assert.equal(formatWayCount(lv1.totalWays), '42,479,889,408');
    const lv1Best = lv1.getPath(0);
    assert.ok(lv1Best && lv1Best.length === lv1.minSteps);
    assert.equal(getLevelStars(0, lv1Best.length), 3);
    const lv1Mid = lv1.getPath(20000000000);
    assert.ok(lv1Mid);
    const g1 = new GameSession(0);
    for (const m of lv1Mid) assert.ok(g1.play(m));
    assert.equal(g1.status, 'won');

    // Verify SolutionCatalog & replay across Classic (Lv 10), Shaped (Lv 11), Blocker (Lv 21), Combo (Lv 30), and Finale (Lv 50).
    for (const lvIdx of [9, 10, 20, 29, 49]) {
        const b = getLevelBoard(lvIdx);
        const sol = buildLevelSolutions(b);
        assert.ok(sol.totalWays > 0, `Expected winning ways for level ${lvIdx + 1}`);
        assert.equal(sol.minSteps, getLevelMinSteps(lvIdx), `Expected exact minSteps for level ${lvIdx + 1}`);
        const first = sol.getPath(0);
        assert.ok(first && first.length === sol.minSteps, `Expected index 0 to be 3-star optimal for level ${lvIdx + 1}`);
        assert.equal(getLevelStars(lvIdx, first.length), 3);
        const gsBest = new GameSession(lvIdx);
        for (const m of first) assert.ok(gsBest.play(m));
        assert.equal(gsBest.status, 'won');
        assert.equal(gsBest.steps, sol.minSteps);
        const route = sol.getPath(Math.floor(sol.totalWays / 2));
        assert.ok(route && route.length >= sol.minSteps);
        const gs = new GameSession(lvIdx);
        for (const m of route) assert.ok(gs.play(m));
        assert.equal(gs.status, 'won');
    }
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
    const { CAMPAIGN, LEVEL_TIPS, LEVEL_TIPS_EN, ONBOARDING_TIPS, getLevelTip } = await import(
        '../assets/scripts/core/Campaign.ts'
    );
    assert.equal(detectSystemLang('en-US'), 'en');
    assert.equal(detectSystemLang('fr-FR'), 'en');
    assert.equal(detectSystemLang('zh-CN'), 'zh');
    assert.equal(detectSystemLang('zh-Hant-TW'), 'zh');
    assert.equal(getStrings('en').appName, 'Fruit Skewer');
    assert.equal(getStrings('zh').appName, '一串到底');
    assert.equal(LEVEL_TIPS.length, CAMPAIGN.length);
    assert.equal(LEVEL_TIPS_EN.length, CAMPAIGN.length);
    for (const idx of [0, 10, 20]) {
        assert.ok(ONBOARDING_TIPS[idx]);
        assert.ok(getLevelTip(idx, 'en').length > 0);
        assert.ok(getLevelTip(idx, 'zh').length > 0);
    }
    assert.equal(ONBOARDING_TIPS[30], undefined);
    assert.equal(getLevelTip(30, 'en'), '');
    assert.equal(getLevelTip(30, 'zh'), '');
    assert.equal(getLevelTip(1, 'en'), '');
    assert.equal(getLevelTip(1, 'zh'), '');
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

// ==================== Monetization policy (interstitial pacing, rewarded caps, remove_ads) ====================
{
    const {
        InterstitialPacer,
        RemoveAdsEntitlement,
        RewardedUsageTracker,
        rewardedOutcomeGrants,
        shouldUnlockAllLevels,
    } = await import('../assets/scripts/platform/AdPolicy.ts');
    const { APP_CONFIG } = await import('../assets/scripts/platform/AppConfig.ts');

    const S = 1000;
    const T0 = 1_000_000;
    // Level index 10 = Lv. 11 (first level of chapter 2).
    const ready = (pacer, now) => pacer.shouldShow(now, 10, false);

    // Config sanity
    assert.equal(APP_CONFIG.INTERSTITIAL.FREE_LEVEL_COUNT, 10);
    assert.equal(APP_CONFIG.INTERSTITIAL.LAUNCH_GRACE_MS, 60 * S);
    assert.equal(APP_CONFIG.INTERSTITIAL.MIN_INTERVAL_MS, 120 * S);
    assert.equal(APP_CONFIG.INTERSTITIAL.MIN_COMPLETED_LEVELS, 3);
    assert.equal(APP_CONFIG.INTERSTITIAL.LEVELS_AFTER_REWARDED, 2);
    assert.equal(APP_CONFIG.BILLING.REMOVE_ADS_PRODUCT_ID, 'remove_ads');

    // Needs >= 3 completed levels, and chapter 1 (levels 1-10) never shows.
    {
        const p = new InterstitialPacer(T0);
        p.noteLevelWon(); p.noteLevelWon();
        assert.equal(ready(p, T0 + 300 * S), false, 'only 2 completed levels');
        p.noteLevelWon();
        assert.equal(ready(p, T0 + 300 * S), true, '3 completed levels');
        for (let lvl = 0; lvl < 10; lvl++) assert.equal(p.shouldShow(T0 + 300 * S, lvl, false), false, 'chapter 1 blocked');
        assert.equal(p.shouldShow(T0 + 300 * S, 10, true), false, 'remove_ads blocks');
        assert.equal(p.shouldShow(T0 + 300 * S, 10, false, false), false, 'interstitial disabled');
    }

    // Launch grace: no interstitial in the first 60 s.
    {
        const p = new InterstitialPacer(T0);
        for (let i = 0; i < 5; i++) p.noteLevelWon();
        assert.equal(ready(p, T0 + 59 * S), false);
        assert.equal(ready(p, T0 + 60 * S), true);
    }

    // After an interstitial: >= 120 s AND >= 3 completed levels.
    {
        const p = new InterstitialPacer(T0);
        for (let i = 0; i < 3; i++) p.noteLevelWon();
        const shownAt = T0 + 100 * S;
        assert.equal(ready(p, shownAt), true);
        p.noteInterstitialShown(shownAt);
        for (let i = 0; i < 3; i++) p.noteLevelWon();
        assert.equal(ready(p, shownAt + 119 * S), false, 'interval not elapsed');
        assert.equal(ready(p, shownAt + 120 * S), true, 'interval elapsed and 3 levels');
        p.noteInterstitialShown(shownAt + 120 * S);
        p.noteLevelWon(); p.noteLevelWon();
        assert.equal(ready(p, shownAt + 600 * S), false, 'only 2 levels since last interstitial');
        p.noteLevelWon();
        assert.equal(ready(p, shownAt + 600 * S), true);
    }

    // Rewarded video resets the cooldown and skips the next 2 completed levels.
    {
        const p = new InterstitialPacer(T0);
        for (let i = 0; i < 4; i++) p.noteLevelWon();
        const adAt = T0 + 200 * S;
        assert.equal(ready(p, adAt), true);
        p.noteRewardedCompleted(adAt);
        p.noteLevelWon(); p.noteLevelWon();
        assert.equal(ready(p, adAt + 300 * S), false, 'skip window / level count reset');
        p.noteLevelWon();
        assert.equal(ready(p, adAt + 100 * S), false, 'cooldown restarted by rewarded');
        assert.equal(ready(p, adAt + 120 * S), true);
    }

    // Rewarded caps
    {
        const u = new RewardedUsageTracker();
        assert.equal(u.hintCapReached(5), false);
        u.noteAdHint(5); u.noteAdHint(5);
        assert.equal(u.hintCapReached(5), false);
        u.noteAdHint(5);
        assert.equal(u.hintCapReached(5), true, '3 ad hints per level');
        assert.equal(u.hintCapReached(6), false, 'cap is per level');

        u.startRound(5);
        assert.equal(u.rescueCapReached(5), false);
        u.noteAdRescue(5);
        assert.equal(u.rescueCapReached(5), false);
        u.noteAdRescue(5);
        assert.equal(u.rescueCapReached(5), true, '2 ad rescues per round');
        u.startRound(5);
        assert.equal(u.rescueCapReached(5), false, 'new round resets rescues');
        assert.equal(u.hintCapReached(5), true, 'hint cap survives restarts of the level');

        // Undo: 2 free per round, 1 ad unlocks 3 undos, max 2 ads per round
        u.startRound(5);
        assert.equal(u.undoNeedsAd(5), false);
        assert.equal(u.freeUndosRemaining(5), 2);
        u.consumeUndo(5);
        assert.equal(u.undoNeedsAd(5), false);
        u.consumeUndo(5);
        assert.equal(u.freeUndosRemaining(5), 0);
        assert.equal(u.undoNeedsAd(5), true, '3rd undo requires an ad');

        u.grantAdUndos(5, true);
        assert.equal(u.availableUnlockedUndos(5), 3);
        assert.equal(u.undoNeedsAd(5), false);
        u.consumeUndo(5); u.consumeUndo(5); u.consumeUndo(5);
        assert.equal(u.undoNeedsAd(5), true, 'ad required again after 3 unlocked undos');

        u.grantAdUndos(5, true);
        assert.equal(u.undoCapReached(5), true, '2 undo ads per round');
        u.consumeUndo(5); u.consumeUndo(5); u.consumeUndo(5);
        assert.equal(u.undoNeedsAd(5), false, 'cap reached -> further undos are free');

        u.startRound(5);
        assert.equal(u.freeUndosRemaining(5), 2, 'new round resets free undos');
        assert.equal(u.undoCapReached(5), false, 'new round resets undo ad cap');
    }

    // Rewarded outcomes: completed or unavailable grants; early close does not.
    assert.equal(rewardedOutcomeGrants('rewarded'), true);
    assert.equal(rewardedOutcomeGrants('unavailable'), true);
    assert.equal(rewardedOutcomeGrants('dismissed'), false);

    // remove_ads entitlement cache
    {
        const values = {};
        const store = memory(values);
        const e = new RemoveAdsEntitlement(store);
        assert.equal(e.adsRemoved, false);
        assert.equal(e.isPro, false);
        assert.equal(shouldUnlockAllLevels(false, e.isPro), false);
        assert.equal(shouldUnlockAllLevels(true, e.isPro), true, 'debug mode unlocks all levels');
        assert.equal(e.applyQuery({ owned: true, online: true }), true);
        assert.equal(e.isPro, true);
        assert.equal(shouldUnlockAllLevels(false, e.isPro), true, 'Pro (remove_ads) unlocks all levels');
        assert.equal(new RemoveAdsEntitlement(memory(values)).adsRemoved, true, 'cache persisted');
        assert.equal(new RemoveAdsEntitlement(memory(values)).isPro, true, 'Pro cache persisted');
        assert.equal(e.applyQuery({ owned: false, online: false }), true, 'offline keeps cache');
        assert.equal(e.applyQuery({ owned: false, online: true }), false, 'online not-owned clears cache');
        assert.equal(new RemoveAdsEntitlement(memory(values)).adsRemoved, false);
        assert.equal(e.isPro, false);
        assert.equal(shouldUnlockAllLevels(false, e.isPro), false, 'revoked Pro re-locks gated levels');
        e.markOwned();
        assert.equal(new RemoveAdsEntitlement(memory(values)).adsRemoved, true);
        assert.equal(e.isPro, true);
        assert.equal(values[key], undefined, 'entitlement does not touch the progress save');
        const corrupt = new RemoveAdsEntitlement(memory({ [APP_CONFIG.BILLING.ENTITLEMENT_STORAGE_KEY]: '{bad' }));
        assert.equal(corrupt.adsRemoved, false);
    }
}

console.log('Core gameplay, shaped trays, wooden obstacles, 50-level chapters, 3-star rating, resume, undo, rescue, i18n, platform, v1-v5->v6 migration, solution catalog, interstitial pacing, rewarded caps, remove_ads entitlement checks passed.');
