import { Graphics, Label, Node } from 'cc';
import { CAMPAIGN } from '../core/Campaign';
import { getDailyChallenge } from '../core/DailyChallenge';
import { boardFeatures } from '../core/GameEngine';
import { getStrings } from '../core/I18n';
import type { Lang } from '../core/I18n';
import {
    CHAPTER_COUNT,
    getChapterName,
    getChapterRange,
    getChapterStars,
    getLevelStars,
    getTotalStars,
} from '../core/LevelManager';
import type { DailyStats, SaveData } from '../core/SaveManager';
import type { AssetLoader } from './AssetLoader';
import {
    createLabel,
    createSprite,
    createStarRow,
    createUINode,
    drawActionButton,
    drawCirclePanel,
    drawPanel,
    drawStar,
    hex,
} from './DrawHelper';

const COLUMNS = 5;

export interface LevelPickerOptions {
    card: Node;
    assets: AssetLoader;
    save: SaveData;
    lang: Lang;
    todayKey: string;
    dailyStats: DailyStats;
    chapter: number;
    isPlayingDaily: boolean;
    upgraded: boolean;
    bindPress: (node: Node, action: () => void) => void;
    selectLevel: (level: number) => void;
    selectDaily: () => void;
    selectChapter: (chapter: number) => void;
    close: () => void;
}

export function buildLevelPicker(opts: LevelPickerOptions): void {
    const {
        card,
        assets,
        save,
        lang,
        todayKey,
        dailyStats,
        chapter,
        isPlayingDaily,
        upgraded,
        bindPress,
        selectLevel,
        selectDaily,
        selectChapter,
        close,
    } = opts;
    const { currentLevel, unlockedLevel } = save;
    const t = getStrings(lang);

    // Header
    createSprite('Skewer', card, assets.get('skewer'), 96, 96, -284, 474);
    createLabel('Title', card, { text: t.pickerTitle, size: 44, w: 420, y: 474, shrink: true });
    const dismiss = createUINode('Close', card, 86, 86, 284, 474);
    drawCirclePanel(dismiss, 36, '#fff2cf', '#d7874a', 4, '#bd7341', 5);
    createLabel('Cross', dismiss, { text: '×', size: 48, w: 72, y: 2 });
    bindPress(dismiss, close);

    // Overall progress + total stars
    const cleared = Object.keys(save.bestMoves).length;
    const earnedStars = getTotalStars(save.bestMoves);
    const maxStars = CAMPAIGN.length * 3;
    createLabel('Progress', card, {
        text: t.pickerProgressStars(cleared, CAMPAIGN.length, earnedStars, maxStars),
        size: 26,
        w: 660,
        h: 40,
        y: 414,
        color: '#934e25',
        shrink: true,
    });

    // Daily Challenge banner card
    const dailyDone = dailyStats.todayRecord !== null;
    const dailyCard = createUINode('DailyBanner', card, 668, 112, 0, 324);
    drawPanel(dailyCard, {
        w: 668,
        h: 112,
        r: 30,
        fill: dailyDone ? '#ddf7e4' : '#fff3cd',
        border: isPlayingDaily ? '#d0442c' : dailyDone ? '#48a472' : '#df9436',
        borderWidth: isPlayingDaily ? 5 : 4,
        bottomShadow: isPlayingDaily ? '#b63e2a' : dailyDone ? '#3a865c' : '#c67d2a',
        bottomShadowH: 6,
        insetBottom: dailyDone ? '#c2efd0' : '#ffe39c',
        insetBottomH: 6,
    });

    const dailyInfo = getDailyChallenge(todayKey);
    const dailyFeat = boardFeatures(dailyInfo.board);
    const dailyTags: string[] = [];
    if (dailyFeat.hasWild) dailyTags.push(t.tagWild);
    if (dailyFeat.isShaped) dailyTags.push(t.tagShaped);
    if (dailyFeat.hasObstacle) dailyTags.push(t.tagObstacle);
    const dailyTagSuffix = dailyTags.length ? `  [${dailyTags.join('·')}]` : '';

    createLabel('DailyTitle', dailyCard, {
        text: t.pickerDailyTitle(todayKey) + (dailyDone ? '' : dailyTagSuffix),
        size: 27,
        color: dailyDone ? '#1f5e3f' : '#7a3c16',
        w: dailyDone ? 350 : 476,
        h: 40,
        x: dailyDone ? -136 : -74,
        y: 22,
        align: Label.HorizontalAlign.LEFT,
        shrink: true,
    });

    const dailySubText = dailyDone
        ? t.pickerDailySubDone(dailyStats.todayRecord!.bestMoves, dailyStats.streak, dailyStats.completedCount)
        : t.pickerDailySubOpen(dailyStats.streak, dailyStats.completedCount);
    createLabel('DailySub', dailyCard, {
        text: dailySubText,
        size: 22,
        color: dailyDone ? '#2f6d4d' : '#9b5826',
        bold: false,
        w: 476,
        h: 34,
        x: -74,
        y: -22,
        align: Label.HorizontalAlign.LEFT,
        shrink: true,
    });

    if (dailyDone) {
        createStarRow(dailyCard, dailyStats.todayRecord!.stars, 14, 32, 108, 22);
    }

    const dailyBtn = createUINode('DailyPlayBtn', dailyCard, 138, 66, 246, 0);
    drawPanel(dailyBtn, {
        w: 138,
        h: 66,
        r: 26,
        fill: dailyDone ? '#45b566' : '#ff6546',
        border: dailyDone ? '#2f8c4c' : '#cb4633',
        borderWidth: 3,
        bottomShadow: dailyDone ? '#287740' : '#b63e2a',
        bottomShadowH: 5,
    });
    createLabel('DailyBtnText', dailyBtn, {
        text: dailyDone ? t.pickerDailyReplay : t.pickerDailyPlay,
        size: 25,
        color: '#ffffff',
        w: 124,
        h: 42,
        shrink: true,
    });
    bindPress(dailyCard, selectDaily);

    // Chapter tabs (1..CHAPTER_COUNT)
    const tabW = 86;
    const tabPitch = 96;
    const tabStartX = -((CHAPTER_COUNT - 1) * tabPitch) * 0.5;
    for (let ch = 0; ch < CHAPTER_COUNT; ch++) {
        const range = getChapterRange(ch);
        const active = ch === chapter;
        const chUnlocked = range.start <= unlockedLevel;
        const tab = createUINode(`ChapterTab_${ch + 1}`, card, tabW, 52, tabStartX + ch * tabPitch, 224);
        drawPanel(tab, {
            w: tabW,
            h: 52,
            r: 20,
            fill: active ? '#ff6546' : chUnlocked ? '#fff1cb' : '#efe7d6',
            border: active ? '#cb4633' : chUnlocked ? '#d09257' : '#d8ccb4',
            borderWidth: 3,
            bottomShadow: active ? '#b63e2a' : chUnlocked ? '#ba7440' : undefined,
            bottomShadowH: 4,
        });
        createLabel('TabLabel', tab, {
            text: lang === 'en' ? `C${ch + 1}` : `${ch + 1}章`,
            size: 24,
            color: active ? '#ffffff' : chUnlocked ? '#713621' : '#9c8c72',
            w: tabW - 10,
            h: 38,
            shrink: true,
        });
        bindPress(tab, () => {
            if (ch !== chapter) selectChapter(ch);
        });
    }

    // Active chapter title & star progress
    const chStars = getChapterStars(chapter, save.bestMoves);
    createLabel('ChapterHeader', card, {
        text: t.pickerChapterHeader(chapter + 1, getChapterName(chapter, lang), chStars.earned, chStars.max),
        size: 27,
        color: '#713621',
        w: 660,
        h: 40,
        y: 164,
        shrink: true,
    });

    // Hint label (referenced by locked tiles)
    const hint = createLabel('Hint', card, {
        text: upgraded ? t.pickerHintUpgraded(CAMPAIGN.length) : t.pickerHintNormal,
        size: 25,
        w: 666,
        h: 40,
        y: -326,
        color: '#934e25',
        shrink: true,
    }).label;

    // 10 Level tiles in a 5 x 2 symmetrical grid
    const { start, end } = getChapterRange(chapter);
    for (let level = start; level < end; level++) {
        const localIdx = level - start;
        const col = localIdx % COLUMNS;
        const row = Math.floor(localIdx / COLUMNS);
        const current = !isPlayingDaily && level === currentLevel;
        const locked = level > unlockedLevel;
        const best = save.bestMoves[level];
        const paused = save.paused?.[level];
        const x = (col - 2) * 136;
        const y = 48 - row * 172;
        const tile = createUINode(`Level_${level + 1}`, card, 126, 150, x, y);
        const border = locked ? '#e0d4bb' : current ? '#d0442c' : best ? '#51a676' : '#bc7022';
        const g = drawPanel(tile, {
            w: 126,
            h: 150,
            r: 28,
            border,
            borderWidth: 3,
            fill: locked ? '#f3eddf' : current ? '#ff6546' : best ? '#d6f6cf' : '#ffd659',
            bottomShadow: locked ? undefined : border,
            bottomShadowH: 6,
        });

        createLabel('Number', tile, {
            text: String(level + 1),
            size: 38,
            w: 114,
            h: 48,
            y: 38,
            shrink: true,
            color: locked ? '#89765d' : current ? '#ffffff' : best ? '#246445' : '#713621',
        });

        // Subtle mechanic indicator pips in top-right corner of tile
        const feat = boardFeatures(CAMPAIGN[level]);
        const pipColors: string[] = [];
        if (feat.hasWild) pipColors.push('#f59e0b');     // Gold: Wild Starfruit
        if (feat.isShaped) pipColors.push('#14b8a6');    // Teal: Shaped Tray
        if (feat.hasObstacle) pipColors.push('#8b4513'); // Wood: Wooden Blocker
        if (pipColors.length > 0) {
            for (let p = 0; p < pipColors.length; p++) {
                const px = 46 - p * 14;
                const py = 58;
                g.fillColor = hex(locked ? '#cfc2aa' : pipColors[p]);
                g.circle(px, py, 5.2);
                g.fill();
                g.strokeColor = hex(locked ? '#efe7d6' : '#fffdf5');
                g.lineWidth = 1.6;
                g.circle(px, py, 5.2);
                g.stroke();
            }
        }

        if (locked) {
            g.strokeColor = g.fillColor = hex('#b1a187');
            g.lineWidth = 4;
            g.arc(0, -10, 9, 0, Math.PI, true);
            g.stroke();
            g.roundRect(-14, -27, 28, 19, 4);
            g.fill();
            bindPress(tile, () => {
                hint.string = t.pickerLockedHint(level, level + 1);
            });
            continue;
        }

        // 3 mini stars (filled for cleared levels, empty outlines for unlocked uncleared levels)
        const stars = best ? getLevelStars(level, best) : 0;
        const starG = createUINode('Stars', tile, 114, 34, 0, -6).addComponent(Graphics);
        for (let s = 0; s < 3; s++) {
            drawStar(starG, (s - 1) * 32, 0, 13, s < stars, 2);
        }

        const statusText = current
            ? best
                ? t.pickerStatusWithBest(t.pickerStatusCurrent, best)
                : t.pickerStatusCurrent
            : paused
              ? t.pickerStatusPaused
              : best
                ? t.pickerBestShort(best)
                : t.pickerStatusOpen;
        createLabel('Status', tile, {
            text: statusText,
            size: 20,
            w: 114,
            h: 32,
            y: -46,
            color: current ? '#ffffff' : best ? '#2f6a4c' : '#713621',
            shrink: true,
        });
        bindPress(tile, () => selectLevel(level));
    }

    // Star rule legend
    createLabel('StarRule', card, {
        text: t.pickerStarRule,
        size: 22,
        color: '#a36434',
        bold: false,
        w: 666,
        h: 36,
        y: -264,
        shrink: true,
    });

    // Bottom Continue button
    const latest = createUINode('Latest', card, 560, 96, 0, -436);
    drawActionButton(latest, 560, true);
    createLabel('Text', latest, {
        text: t.pickerContinue(unlockedLevel + 1),
        size: 36,
        color: '#ffffff',
        w: 516,
        shrink: true,
    });
    bindPress(latest, () => selectLevel(unlockedLevel));
}
