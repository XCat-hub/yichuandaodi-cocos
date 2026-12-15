import { Node } from 'cc';
import { CAMPAIGN } from '../core/Campaign';
import { getStrings } from '../core/I18n';
import type { Lang } from '../core/I18n';
import type { SaveData } from '../core/SaveManager';
import type { AssetLoader } from './AssetLoader';
import { createLabel, createSprite, createUINode, drawActionButton, drawCirclePanel, drawPanel, hex } from './DrawHelper';

const COLUMNS = 4;

export function buildLevelPicker(
    card: Node,
    assets: AssetLoader,
    save: SaveData,
    lang: Lang,
    bindPress: (node: Node, action: () => void) => void,
    select: (level: number) => void,
    close: () => void,
    upgraded: boolean,
): void {
    const { currentLevel, unlockedLevel } = save;
    const t = getStrings(lang);

    createSprite('Skewer', card, assets.get('skewer'), 106, 106, -282, 470);
    createLabel('Title', card, { text: t.pickerTitle, size: 46, w: 420, y: 470, shrink: true });
    const dismiss = createUINode('Close', card, 92, 92, 282, 470);
    drawCirclePanel(dismiss, 38, '#fff2cf', '#d7874a', 4, '#bd7341', 5);
    createLabel('Cross', dismiss, { text: '×', size: 52, w: 74, y: 2 });
    bindPress(dismiss, close);

    const hint = createLabel('Hint', card, {
        text: upgraded ? t.pickerHintUpgraded(CAMPAIGN.length) : t.pickerHintNormal,
        size: 26,
        w: 666,
        h: 46,
        y: -350,
        color: '#934e25',
        shrink: true,
    }).label;
    const latest = createUINode('Latest', card, 560, 96, 0, -446);
    drawActionButton(latest, 560, true);
    createLabel('Text', latest, {
        text: t.pickerContinue(unlockedLevel + 1),
        size: 36,
        color: '#ffffff',
        w: 516,
        shrink: true,
    });
    bindPress(latest, () => select(unlockedLevel));

    const cleared = Object.keys(save.bestMoves).length;
    createLabel('Progress', card, {
        text: t.pickerProgress(cleared, CAMPAIGN.length, unlockedLevel + 1),
        size: 28,
        w: 644,
        h: 56,
        y: 372,
        color: '#934e25',
        shrink: true,
    });
    for (let level = 0; level < CAMPAIGN.length; level++) {
        const current = level === currentLevel;
        const locked = level > unlockedLevel;
        const best = save.bestMoves[level];
        const paused = save.paused?.[level];
        const x = (level % COLUMNS - 1.5) * 170;
        const y = 256 - Math.floor(level / COLUMNS) * 130;
        const tile = createUINode(`Level_${level + 1}`, card, 150, 108, x, y);
        const border = locked ? '#e0d4bb' : current ? '#d0442c' : best ? '#51a676' : '#bc7022';
        const g = drawPanel(tile, {
            w: 150, h: 108, r: 30, border, borderWidth: 3,
            fill: locked ? '#f3eddf' : current ? '#ff6546' : best ? '#d6f6cf' : '#ffd659',
            bottomShadow: locked ? undefined : border, bottomShadowH: 6,
        });
        createLabel('Number', tile, {
            text: String(level + 1), size: 40, w: 138, h: 54, y: 16, shrink: true,
            color: locked ? '#89765d' : current ? '#ffffff' : best ? '#246445' : '#713621',
        });
        if (locked) {
            g.strokeColor = g.fillColor = hex('#b1a187');
            g.lineWidth = 4;
            g.arc(0, -22, 8, 0, Math.PI, true);
            g.stroke();
            g.roundRect(-13, -37, 26, 17, 4);
            g.fill();
            bindPress(tile, () => { hint.string = t.pickerLockedHint(level, level + 1); });
            continue;
        }
        const status = current
            ? t.pickerStatusCurrent
            : paused
              ? t.pickerStatusPaused
              : best
                ? t.pickerStatusBest
                : t.pickerStatusOpen;
        createLabel('Status', tile, {
            text: best ? t.pickerStatusWithBest(status, best) : status,
            size: 22,
            w: 138,
            h: 36,
            y: -25,
            color: current ? '#ffffff' : best ? '#2f6a4c' : '#713621',
            shrink: true,
        });
        bindPress(tile, () => select(level));
    }
}
