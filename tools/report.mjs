import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { analyze } from './difficulty.mjs';
import { engine } from './core.mjs';

const {
    CAMPAIGN,
    CHAPTER_COUNT,
    CHAPTER_SIZE,
    LEVEL_MIN_STEPS,
    LEVEL_TIPS,
    LEVEL_TIPS_EN,
} = await import('../assets/scripts/core/Campaign.ts');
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
    assert.equal(CAMPAIGN.length, 70);
    assert.equal(CHAPTER_COUNT, 7);
    assert.equal(CHAPTER_SIZE, 10);
    assert.equal(LEVEL_MIN_STEPS.length, CAMPAIGN.length);
    assert.equal(LEVEL_TIPS.length, CAMPAIGN.length);
    assert.equal(LEVEL_TIPS_EN.length, CAMPAIGN.length);
    for (const idx of [0, 20, 30]) {
        assert.ok(LEVEL_TIPS[idx].length > 0);
        assert.ok(LEVEL_TIPS_EN[idx].length > 0);
    }
    assert.equal(new Set(CAMPAIGN).size, CAMPAIGN.length);
}

console.log('章节,关卡,难度分,可通关开局,可双消开局,最少步数,最少横竖切换,最少留果步数,最低峰值,最少无消除步数,提示路线峰值,连消步数,搜索状态数,耗时毫秒,提示路线');
let previous;
let maxIntraGap = 0;
let minIntraGap = Infinity;
let prevChapterStart = -Infinity;
let prevChapterPeak = -Infinity;
let prevChapterAvg = -Infinity;
let chapterStart = 0;
let chapterScoreSum = 0;

for (const level of selection) {
    const idx = level - 1;
    const chapter = Math.floor(idx / CHAPTER_SIZE);
    const offsetInChapter = idx % CHAPTER_SIZE;
    const start = performance.now();
    const r = analyze(getLevelBoard(idx));
    const ms = (performance.now() - start).toFixed(1);
    console.log([
        chapter + 1, level, r.score.toFixed(5), r.openings.length, r.doubles.length, r.min,
        r.turns, r.carry, r.minPeak, r.blanks, r.peak, r.chain, r.states, ms,
        r.route?.map(engine.describeMove).join(' → '),
    ].join(','));
    if (!check) continue;

    assert.ok(Number.isFinite(r.score), 'Unsolvable level ' + level);
    assert.equal(r.min, LEVEL_MIN_STEPS[idx], 'Mismatched minSteps at level ' + level);

    if (offsetInChapter === 0) {
        chapterStart = r.score;
        chapterScoreSum = r.score;
        if (chapter > 0) {
            // Sawtooth relief at chapter start: drops back from previous chapter peak, yet stays above prev chapter start.
            assert.ok(r.score <= prevChapterPeak - 0.5, `Expected chapter-start relief drop at level ${level}`);
            assert.ok(r.score > prevChapterStart, `Expected chapter-start macro climb at level ${level}`);
        }
    } else {
        chapterScoreSum += r.score;
        const gap = r.score - previous.score;
        maxIntraGap = Math.max(maxIntraGap, gap);
        minIntraGap = Math.min(minIntraGap, gap);
        assert.ok(gap >= 0.10, `Insufficient intra-chapter difficulty increase at level ${level} (${gap.toFixed(4)})`);
        assert.ok(gap <= 0.70, `Intra-chapter difficulty spike at level ${level} (${gap.toFixed(4)})`);
    }

    if (offsetInChapter === CHAPTER_SIZE - 1) {
        const chapterAvg = chapterScoreSum / CHAPTER_SIZE;
        if (chapter > 0) {
            assert.ok(r.score > prevChapterPeak, `Expected chapter peak progression at level ${level}`);
            assert.ok(chapterAvg > prevChapterAvg, `Expected chapter average progression at chapter ${chapter + 1}`);
        }
        prevChapterStart = chapterStart;
        prevChapterPeak = r.score;
        prevChapterAvg = chapterAvg;
    }

    previous = r;
    assert.ok(r.openings.length >= (chapter === 0 ? 6 : chapter <= 2 ? 4 : 2), 'Too few openings at level ' + level);
    if (level >= 4) assert.ok(r.turns >= 1, 'Expected turns >= 1 at level ' + level);
    if (chapter >= 2) assert.ok(r.turns >= 2, 'Expected turns >= 2 at level ' + level);
    if (level === CAMPAIGN.length) {
        assert.ok(r.turns >= 6 && r.min >= 10 && r.blanks >= 2);
        assert.ok(
            r.features.isShaped && r.features.hasObstacle,
            'Expected finale level 70 to combine shaped tray and wooden blockers',
        );
    }
    if (chapter === 2) assert.ok(r.features.isShaped, 'Expected shaped tray in Chapter 3 at level ' + level);
    if (chapter === 3) assert.ok(r.features.hasObstacle, 'Expected wooden blocker in Chapter 4 at level ' + level);
    if (chapter === 4) assert.ok(r.features.isShaped && !r.features.hasObstacle, 'Expected shaped tray in Chapter 5 at level ' + level);
    if (chapter >= 5) assert.ok(r.features.isShaped && r.features.hasObstacle, 'Expected shaped tray and wooden blocker at level ' + level);

    const game = new GameSession(idx);
    while (game.status === 'playing') {
        const frames = [];
        assert.ok(game.play(game.hint(), frames), 'Broken hint at ' + level);
        assert.equal(frames.at(-1).board, game.position.board);
        assert.equal(frames.at(-1).stack, game.position.stack);
        if (game.status === 'playing') assert.ok(validResume(game.checkpoint(), idx));
        assert.ok(game.steps <= 18);
    }
    assert.equal(game.status, 'won');
}

if (check) {
    console.error(
        `Verified ${selection.length} campaign levels (${CHAPTER_COUNT} chapters, intra-chapter gap ${minIntraGap.toFixed(4)}..${maxIntraGap.toFixed(4)}).`,
    );
}
