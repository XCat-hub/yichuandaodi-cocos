import { Graphics, Node } from 'cc';
import { CAMPAIGN } from '../core/Campaign';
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
import type { SaveData } from '../core/SaveManager';
import type { AssetLoader } from './AssetLoader';
import {
    createLabel,
    createSprite,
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
    chapter: number;
    upgraded: boolean;
    unlockAll?: boolean;
    onOpenPro?: () => void;
    bindPress: (node: Node, action: () => void) => void;
    selectLevel: (level: number) => void;
    selectChapter: (chapter: number) => void;
    close: () => void;
}

export function buildLevelPicker(opts: LevelPickerOptions): void {
    const {
        card,
        assets,
        save,
        lang,
        chapter,
        upgraded,
        unlockAll = false,
        onOpenPro,
        bindPress,
        selectLevel,
        selectChapter,
        close,
    } = opts;
    const { currentLevel, unlockedLevel } = save;
    const t = getStrings(lang);

    // Header
    createSprite('Skewer', card, assets.get('skewer'), 96, 96, -284, 362);
    createLabel('Title', card, { text: t.pickerTitle, size: 44, w: 420, y: 362, shrink: true });
    const dismiss = createUINode('Close', card, 86, 86, 284, 362);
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
        y: 300,
        color: '#934e25',
        shrink: true,
    });

    // Chapter tabs (1..CHAPTER_COUNT)
    const tabW = 86;
    const tabPitch = 96;
    const tabStartX = -((CHAPTER_COUNT - 1) * tabPitch) * 0.5;
    for (let ch = 0; ch < CHAPTER_COUNT; ch++) {
        const range = getChapterRange(ch);
        const active = ch === chapter;
        const chUnlocked = unlockAll || range.start <= unlockedLevel;
        const tab = createUINode(`ChapterTab_${ch + 1}`, card, tabW, 52, tabStartX + ch * tabPitch, 228);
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
        y: 166,
        shrink: true,
    });

    // Contextual hint or Pro upsell pill between tile grid and Continue CTA
    const showProPill = !unlockAll && Boolean(onOpenPro) && !upgraded;
    let lockedHintLabel: { string: string };
    if (showProPill) {
        const proPill = createUINode('ProBannerPill', card, 560, 50, 0, -244);
        drawPanel(proPill, {
            w: 560,
            h: 50,
            r: 25,
            fill: '#fff0b3',
            border: '#e39c25',
            borderWidth: 3,
            bottomShadow: '#c78318',
            bottomShadowH: 4,
            topHighlight: '#fffbe0',
        });
        const proText = createLabel('Text', proPill, {
            text: t.pickerProBanner,
            size: 24,
            w: 524,
            h: 38,
            color: '#8a4708',
            shrink: true,
        }).label;
        bindPress(proPill, () => onOpenPro?.());
        lockedHintLabel = proText;
    } else {
        lockedHintLabel = createLabel('Hint', card, {
            text: upgraded ? t.pickerHintUpgraded(CAMPAIGN.length) : '',
            size: 25,
            w: 666,
            h: 40,
            y: -246,
            color: '#934e25',
            shrink: true,
        }).label;
    }

    // 10 Level tiles in a 5 x 2 symmetrical grid
    const { start, end } = getChapterRange(chapter);
    for (let level = start; level < end; level++) {
        const localIdx = level - start;
        const col = localIdx % COLUMNS;
        const row = Math.floor(localIdx / COLUMNS);
        const current = level === currentLevel;
        const locked = !unlockAll && level > unlockedLevel;
        const best = save.bestMoves[level];
        const hasActiveResume = level === currentLevel && !!save.resume && save.resume.history.length > 0;
        const paused = Boolean(save.paused?.[level] || hasActiveResume);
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
                lockedHintLabel.string = !unlockAll && onOpenPro ? t.pickerLockedProHint(level) : t.pickerLockedHint(level);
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

    // Bottom Continue / Chase 3★ button
    let targetLevel = unlockedLevel;
    let ctaText = t.pickerContinue(unlockedLevel + 1);
    if (cleared >= CAMPAIGN.length) {
        let firstNonPerfect = -1;
        for (let i = 0; i < CAMPAIGN.length; i++) {
            const best = save.bestMoves[i];
            if (!best || getLevelStars(i, best) < 3) {
                firstNonPerfect = i;
                break;
            }
        }
        if (firstNonPerfect >= 0) {
            targetLevel = firstNonPerfect;
            ctaText = t.pickerChaseThreeStar(firstNonPerfect + 1);
        } else {
            targetLevel = CAMPAIGN.length - 1;
            ctaText = t.pickerAllPerfect(maxStars, CAMPAIGN.length);
        }
    }

    const latest = createUINode('Latest', card, 560, 96, 0, -336);
    drawActionButton(latest, 560, true);
    createLabel('Text', latest, {
        text: ctaText,
        size: 36,
        color: '#ffffff',
        w: 516,
        shrink: true,
    });
    bindPress(latest, () => selectLevel(targetLevel));
}
