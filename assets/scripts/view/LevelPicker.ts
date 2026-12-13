import { Node } from 'cc';
import { CAMPAIGN } from '../core/Campaign';
import type { SaveData } from '../core/SaveManager';
import type { AssetLoader } from './AssetLoader';
import { createLabel, createSprite, createUINode, drawCirclePanel, drawPanel, hex } from './DrawHelper';

const COLUMNS = 4;

export function buildLevelPicker(
    card: Node,
    assets: AssetLoader,
    save: SaveData,
    bindPress: (node: Node, action: () => void) => void,
    select: (level: number) => void,
    close: () => void,
    upgraded: boolean,
): void {
    const { currentLevel, unlockedLevel } = save;

    createSprite('Strawberry', card, assets.get('S'), 92, 92, -282, 470);
    createLabel('Title', card, { text: '选择关卡', size: 48, w: 420, y: 470 });
    const dismiss = createUINode('Close', card, 92, 92, 282, 470);
    drawCirclePanel(dismiss, 38, '#ffe6ae', '#a85829', 4, '#ad5d32', 5);
    createLabel('Cross', dismiss, { text: '×', size: 52, w: 74, y: 2 });
    bindPress(dismiss, close);

    const hint = createLabel('Hint', card, {
        text: upgraded ? '新版共 20 关，建议从第 1 关重新体验' : '切换关卡会自动保留进度', size: 27, w: 666, h: 46, y: -350, color: '#934e25', shrink: true,
    }).label;
    const latest = createUINode('Latest', card, 560, 96, 0, -446);
    drawPanel(latest, {
        w: 560, h: 96, r: 40, fill: '#f56537', border: '#ac4216', borderWidth: 4,
        bottomShadow: '#ab4d21', bottomShadowH: 8, topHighlight: '#ff9d6b',
    });
    createLabel('Text', latest, {
        text: `继续第 ${unlockedLevel + 1} 关`, size: 36, color: '#ffffff', w: 516, shrink: true,
    });
    bindPress(latest, () => select(unlockedLevel));

    const cleared = Object.keys(save.bestMoves).length;
    createLabel('Progress', card, {
        text: `已通关 ${cleared} / ${CAMPAIGN.length}　·　已解锁至第 ${unlockedLevel + 1} 关`,
        size: 29, w: 644, h: 56, y: 372, color: '#934e25',
    });
    for (let level = 0; level < CAMPAIGN.length; level++) {
        const current = level === currentLevel;
        const locked = level > unlockedLevel;
        const best = save.bestMoves[level];
        const paused = save.paused?.[level];
        const x = (level % COLUMNS - 1.5) * 170;
        const y = 256 - Math.floor(level / COLUMNS) * 130;
        const tile = createUINode(`Level_${level + 1}`, card, 150, 108, x, y);
        const border = locked ? '#ddc6a4' : current ? '#b94217' : best ? '#628631' : '#bc7022';
        const g = drawPanel(tile, {
            w: 150, h: 108, r: 26, border, borderWidth: 3,
            fill: locked ? '#f1e5ce' : current ? '#f56537' : best ? '#e4f5bb' : '#ffd659',
            bottomShadow: locked ? undefined : border, bottomShadowH: 6,
        });
        createLabel('Number', tile, {
            text: String(level + 1), size: 40, w: 138, h: 54, y: 16, shrink: true,
            color: locked ? '#9f896a' : current ? '#ffffff' : best ? '#3e631e' : '#713621',
        });
        if (locked) {
            g.strokeColor = g.fillColor = hex('#ac9576');
            g.lineWidth = 4;
            g.arc(0, -22, 8, 0, Math.PI, true);
            g.stroke();
            g.roundRect(-13, -37, 26, 17, 4);
            g.fill();
            bindPress(tile, () => { hint.string = `通关第 ${level} 关即可解锁第 ${level + 1} 关`; });
            continue;
        }
        const status = current ? '当前' : paused ? '继续' : best ? '最佳' : '挑战';
        createLabel('Status', tile, {
            text: best ? `${status} · ${best}签` : status, size: 23, w: 140, h: 36, y: -25,
            color: current ? '#ffffff' : best ? '#476825' : '#713621', shrink: true,
        });
        bindPress(tile, () => select(level));
    }
}
