import {
    _decorator,
    BlockInputEvents,
    Component,
    EventKeyboard,
    EventTouch,
    Game,
    game,
    Graphics,
    Input,
    input,
    KeyCode,
    Label,
    Node,
    profiler,
    Sprite,
    sys,
    Tween,
    tween,
    UIOpacity,
    UITransform,
    Vec2,
    Vec3,
    view,
} from 'cc';
import { DEBUG } from 'cc/env';
import {
    clearedCount,
    describeMove,
    FruitCode,
    getLineIndices,
    MAX_STACK,
    TOTAL_CELLS,
    TOTAL_MOVES,
} from './core/GameEngine';
import type { Pickup } from './core/GameEngine';
import { LEVEL_TIPS } from './core/Campaign';
import { GameSession } from './core/GameSession';
import { getLevelBoard, LEVEL_COUNT } from './core/LevelManager';
import { SaveManager } from './core/SaveManager';
import {
    formatMoveShort,
    formatRouteShort,
    formatWayCount,
    LevelSolutions,
    randomIntInRange,
    SolutionBuilder,
} from './core/SolutionCatalog';
import { AudioManager } from './platform/AudioManager';
import { NativeBridge } from './platform/NativeBridge';
import { AssetLoader } from './view/AssetLoader';
import { buildLevelPicker } from './view/LevelPicker';
import {
    createLabel,
    createSprite,
    createUINode,
    drawBambooStick,
    drawCirclePanel,
    drawSlot,
    drawActionButton,
    drawPanel,
    drawStall,
    hex,
} from './view/DrawHelper';

const { ccclass } = _decorator;

// Design canvas is 2x of the original 420x786 HTML layout
const DESIGN_W = 840;
const DESIGN_H = 1572;
const DEBUG_BAR_EXTRA_H = 88;
const DEBUG_PAGE_SIZE = 5;

const FRUIT_JUICE_COLORS: Record<FruitCode, string> = {
    S: '#ff4848',
    O: '#ff9c1a',
    P: '#a3dc2c',
    B: '#3878ff',
    G: '#a84aff',
};

/** Convert original 420x786 top-left CSS coordinates to centered 840x1572 Cocos coordinates. */
function cssToCocos(cx: number, cy: number): Vec3 {
    return new Vec3((cx - 210) * 2, (393 - cy) * 2, 0);
}

interface CellRef {
    node: Node;
    bg: Graphics;
    fruitNode: Node;
    fruitSprite: Sprite;
    isAlt: boolean;
    lit: boolean;
}

interface ArrowRef {
    node: Node;
    bg: Graphics;
    icon: Sprite;
    opacity: UIOpacity;
    disabled: boolean;
    hot: boolean;
    move: number;
}

interface SlotRef {
    node: Node;
    fruitNode: Node;
    fruitSprite: Sprite;
}

interface ToolBtnRef {
    node: Node;
    opacity: UIOpacity;
    disabled: boolean;
}

@ccclass('GameApp')
export class GameApp extends Component {
    private assets = new AssetLoader();
    private audio!: AudioManager;

    private bgNode!: Node;
    private decorNode!: Node;
    private gameContainer!: Node;
    private fxLayer!: Node;
    private dialogLayer!: Node;
    private dialogBackdrop!: Graphics;
    private dialogCard!: Node;

    // HUD refs
    private header!: Node;
    private soundIcon!: Sprite;
    private levelLabel!: Label;
    private scoreLabel!: Label;
    private barFill!: Node;
    private readonly barMaxW = 252;
    private feedbackLabel!: Label;
    private countBg!: Node;
    private countLabel!: Label;
    private tipLabel!: Label;

    // Board & Rack refs
    private gridNode!: Node;
    private cells: CellRef[] = [];
    private arrows: ArrowRef[] = [];
    private slots: SlotRef[] = [];
    private selectBtn!: ToolBtnRef;
    private undoBtn!: ToolBtnRef;
    private resetBtn!: ToolBtnRef;
    private hintBtn!: ToolBtnRef;

    // Game state
    private saves!: SaveManager;
    private session!: GameSession;
    private get level(): number { return this.session.level; }
    private get board(): string { return this.session.position.board; }
    private get stack(): string { return this.session.position.stack; }
    private busy = false;
    private guide = -1;
    private dialogOpen = false;
    private backExitArmed = false;

    // Debug mode state (enabled in Cocos DEBUG builds or Android assembleDebug APKs)
    private debugMode = false;
    private debugInfoLabel: Label | null = null;
    private debugActionNode: Node | null = null;
    private debugActionLabel: Label | null = null;
    private debugActionOpacity: UIOpacity | null = null;
    private debugActionDisabled = true;
    private debugSolutions: LevelSolutions | null = null;
    private debugBuilder: SolutionBuilder | null = null;
    private debugOpeningFilter = -1;
    private debugPage = 0;
    private autoPlaying = false;
    private autoPlayToken = 0;
    private autoPlayLabel = '';
    private autoPlayStep = 0;
    private autoPlayTotal = 0;

    // Swipe gesture state
    private gestureStart: Vec2 | null = null;
    private gestureRow = -1;
    private gestureCol = -1;
    private gestureTouchId = -1;

    onLoad(): void {
        // Hide Cocos built-in FPS / GFX profiler overlay while keeping profiler & debug mode intact.
        profiler?.hideStats();
    }

    async start(): Promise<void> {
        this.debugMode = DEBUG || NativeBridge.isDebugBuild();
        this.saves = new SaveManager(sys.localStorage);
        const save = this.saves.data;
        this.audio = new AudioManager(this.node, save.soundEnabled);

        await Promise.all([this.assets.loadAll(), this.audio.loadAll()]);
        if (!this.isValid) return;

        this.buildSceneTree();
        this.updateResponsiveLayout();

        view.on('canvas-resize', this.updateResponsiveLayout, this);
        game.on(Game.EVENT_HIDE, this.onAppHide, this);
        input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);

        this.session = new GameSession(save.currentLevel, save.resume);
        this.updateGuide();
        this.renderAll();
        if (this.debugMode) this.scheduleDebugAnalysis();
        if (this.saves.migrated) this.showLevelPicker(true);
    }

    update(): void {
        if (!this.debugMode || !this.debugBuilder) return;
        const deadline = Date.now() + 8;
        while (this.debugBuilder && !this.debugBuilder.done) {
            this.debugBuilder.step(250);
            if (Date.now() >= deadline) break;
        }
        if (this.debugBuilder && this.debugBuilder.done) {
            this.debugSolutions = this.debugBuilder.result;
            this.debugBuilder = null;
            this.updateDebugBar();
        }
    }

    onDestroy(): void {
        this.stopAutoPlay();
        this.debugBuilder = null;
        view.off('canvas-resize', this.updateResponsiveLayout, this);
        game.off(Game.EVENT_HIDE, this.onAppHide, this);
        input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    }

    private onAppHide(): void {
        this.gestureTouchId = -1;
        this.gestureStart = null;
        this.saves.flush();
    }

    private onKeyDown(e: EventKeyboard): void {
        if (e.keyCode !== KeyCode.MOBILE_BACK && e.keyCode !== KeyCode.ESCAPE) return;
        if (this.autoPlaying) {
            this.stopAutoPlay();
            return;
        }
        if (this.busy) return;
        if (this.dialogOpen) {
            this.closeDialog();
            if (this.session.status === 'won') this.continueAfterWin();
            else if (this.session.status === 'lost') this.undoMove();
            return;
        }
        if (this.backExitArmed) {
            game.end();
        } else {
            this.backExitArmed = true;
            this.tipLabel.string = '再按一次返回键退出游戏';
            this.scheduleOnce(() => {
                this.backExitArmed = false;
            }, 2.0);
        }
    }

    private buildSceneTree(): void {
        this.bgNode = createUINode('FruitStall', this.node, DESIGN_W, DESIGN_H);

        // 2. Wide-screen side decorations (shown on tablets/desktops)
        this.decorNode = createUINode('DecorLayer', this.node, 1600, 1600, 0, 0);

        // 3. Scaled main game container (840x1572)
        this.gameContainer = createUINode('GameContainer', this.node, DESIGN_W, DESIGN_H, 0, 0);

        this.buildHeader();
        this.buildProgressRow();
        this.buildBoard();
        this.buildRack();
        this.buildToolbar();

        // Tip text (CSS y = 765)
        const tipPos = cssToCocos(210, 766);
        this.tipLabel = createLabel('TipLabel', this.gameContainer, {
            text: '点击周围箭头，或在果盘上横滑、竖滑',
            size: 30,
            color: '#326655',
            shrink: true,
            bold: true,
            w: 790,
            h: 44,
            x: tipPos.x,
            y: tipPos.y,
        }).label;

        if (this.debugMode) {
            this.buildDebugBar();
        }

        // 4. FX overlay (flying fruits, pop particles, combo labels)
        this.fxLayer = createUINode('FxLayer', this.gameContainer, DESIGN_W, DESIGN_H, 0, 0);

        // 5. Modal dialog overlay (covers full screen so backdrop dims everything)
        this.buildDialogLayer();
    }

    private buildHeader(): void {
        this.header = createUINode('Header', this.gameContainer, DESIGN_W, DESIGN_H);
        // Help round button (CSS center 30.5, 45)
        const helpPos = cssToCocos(31, 45);
        const helpBtn = createUINode('HelpBtn', this.header, 82, 82, helpPos.x, helpPos.y);
        drawCirclePanel(helpBtn, 40, '#fffdf0', '#ce8751', 4, '#af643e', 6);
        createSprite('Icon', helpBtn, this.assets.get('icon_help'), 50, 50);
        this.bindPress(helpBtn, () => {
            if (!this.busy && !this.autoPlaying && !this.dialogOpen) this.showHelpDialog();
        });

        const logoPos = cssToCocos(210, 44);
        createSprite('Logo', this.header, this.assets.get('logo'), 432, 144, 56, logoPos.y);
        const skewer = createSprite('Skewer', this.header, this.assets.get('skewer'), 150, 150, -220, logoPos.y);
        skewer.node.setRotationFromEuler(0, 0, 9);
        createSprite('Glint', this.header, this.assets.get('spark'), 44, 44, -272, logoPos.y + 34);

        // Sound round button (CSS center 389.5, 45)
        const soundPos = cssToCocos(389, 45);
        const soundBtn = createUINode('SoundBtn', this.header, 82, 82, soundPos.x, soundPos.y);
        drawCirclePanel(soundBtn, 40, '#fffdf0', '#ce8751', 4, '#af643e', 6);
        const iconName = this.audio.enabled ? 'icon_sound_on' : 'icon_sound_off';
        this.soundIcon = createSprite('Icon', soundBtn, this.assets.get(iconName), 50, 50).sprite;
        this.bindPress(soundBtn, () => {
            const next = !this.audio.enabled;
            this.audio.enabled = next;
            this.saves.setSound(next);
            const sf = this.assets.get(next ? 'icon_sound_on' : 'icon_sound_off');
            if (sf) this.soundIcon.spriteFrame = sf;
            if (next) this.audio.playHint();
            NativeBridge.haptic('light');
        });
    }

    private buildProgressRow(): void {
        const pos = cssToCocos(210, 111.5);
        const row = createUINode('ProgressRow', this.gameContainer, 792, 86, pos.x, pos.y);
        drawPanel(row, {
            w: 792, h: 82, r: 38, fill: '#fffcef', border: '#e2a261',
            borderWidth: 4, bottomShadow: '#47876540', bottomShadowH: 7,
            insetBottom: '#ffe6b6', insetBottomH: 5,
        });

        const pill = createUINode('LevelPill', row, 212, 86, -286, 0);
        drawPanel(pill, {
            w: 198, h: 66, r: 33, fill: '#ff6748',
            insetBottom: '#de4933', insetBottomH: 6, topHighlight: '#ffa27a',
        });
        this.levelLabel = createLabel('LevelText', pill, {
            text: '第 1 关', size: 34, color: '#ffffff', x: -14, w: 142, h: 50,
            shrink: true, outlineColor: '#cb4026', outlineWidth: 2,
        }).label;
        createSprite('ChooseLevel', pill, this.assets.get('icon_arrow'), 26, 26, 64, 0)
            .node.setRotationFromEuler(0, 0, -90);
        this.bindPress(pill, () => {
            if (!this.busy && !this.autoPlaying && !this.dialogOpen) this.showLevelPicker();
        });

        // "清空果盘" label
        createLabel('GoalLabel', row, {
            text: '清空果盘',
            size: 30,
            color: '#713621',
            w: 140,
            h: 50,
            x: -98,
        });

        // Track + green fill bar
        const trackX = 114;
        const track = createUINode('Track', row, this.barMaxW, 30, trackX, 0);
        drawPanel(track, { w: this.barMaxW, h: 30, r: 15, fill: '#f3dab0', border: '#e2b97d', borderWidth: 2 });

        this.barFill = createUINode('BarFill', track, 0, 26, -this.barMaxW * 0.5, 0);
        this.barFill.getComponent(UITransform)!.setAnchorPoint(0, 0.5);

        // Score label on right
        this.scoreLabel = createLabel('ScoreLabel', row, {
            text: '0 / 36',
            size: 32,
            color: '#713621',
            w: 120,
            h: 50,
            x: 316,
        }).label;
    }

    private buildBoard(): void {
        const boardPos = cssToCocos(210, 342);
        const boardNode = createUINode('Board', this.gameContainer, 800, 800, boardPos.x, boardPos.y);
        const tray = this.assets.get('tray');
        if (tray) {
            createSprite('WoodTray', boardNode, tray, 832, 848, 0, -8);
        } else {
            drawPanel(boardNode, { w: 800, h: 800, r: 86, fill: '#ffcc84' });
        }
        this.gridNode = createUINode('Grid', boardNode, 672, 672);

        // 36 cells (6x6, each 112x112)
        this.cells = [];
        for (let i = 0; i < TOTAL_CELLS; i++) {
            const col = i % 6;
            const row = Math.floor(i / 6);
            const x = -280 + col * 112;
            const y = 280 - row * 112;
            const isAlt = (col + row) % 2 === 1;

            const cellNode = createUINode(`Cell_${i}`, this.gridNode, 112, 112, x, y);
            const bg = cellNode.addComponent(Graphics);

            const { node: fruitNode, sprite: fruitSprite } = createSprite('Fruit', cellNode, null, 98, 98);
            const ref: CellRef = { node: cellNode, bg, fruitNode, fruitSprite, isAlt, lit: false };
            this.drawCellBg(ref);
            this.cells.push(ref);
        }

        // Swipe gestures directly on the 6x6 grid
        this.gridNode.on(Node.EventType.TOUCH_START, this.onGridTouchStart, this);
        this.gridNode.on(Node.EventType.TOUCH_MOVE, this.onGridTouchMove, this);
        this.gridNode.on(Node.EventType.TOUCH_END, this.onGridTouchEnd, this);
        this.gridNode.on(Node.EventType.TOUCH_CANCEL, this.onGridTouchCancel, this);

        // 24 edge arrow buttons
        this.arrows = [];
        const rotations = [0, 180, -90, 90]; // right, left, down, up (Cocos CCW)
        for (let m = 0; m < TOTAL_MOVES; m++) {
            const d = Math.floor(m / 6);
            const offset = -280 + (m % 6) * 112;
            const x = [-370, 370, offset, offset][d];
            const y = [-offset, -offset, 370, -370][d];

            const arrowNode = createUINode(`Arrow_${m}`, boardNode, 80, 80, x, y);
            const bg = arrowNode.addComponent(Graphics);
            const opacity = arrowNode.addComponent(UIOpacity);
            const { node: iconNode, sprite: icon } = createSprite(
                'Icon',
                arrowNode,
                this.assets.get('icon_arrow'),
                40,
                40,
                0,
                0,
                '#b55d2c',
            );
            iconNode.setRotationFromEuler(0, 0, rotations[d]);

            const arrowRef: ArrowRef = {
                node: arrowNode,
                bg,
                icon,
                opacity,
                disabled: false,
                hot: false,
                move: m,
            };
            arrowNode.on(Node.EventType.TOUCH_END, () => {
                if (!arrowRef.disabled && !this.busy && !this.autoPlaying && !this.dialogOpen) {
                    this.playMove(m);
                }
            });
            this.arrows.push(arrowRef);
        }
    }

    private drawCellBg(cell: CellRef): void {
        const g = cell.bg;
        g.clear();
        if (cell.lit) {
            g.fillColor = hex('#ffb838');
            g.roundRect(-56, -55, 112, 110, 24);
            g.fill();
            g.fillColor = hex('#ffef7f');
            g.roundRect(-51, -50, 102, 100, 21);
            g.fill();
        } else if (cell.isAlt) {
            g.fillColor = hex('#ffdda87d');
            g.roundRect(-55, -55, 110, 110, 24);
            g.fill();
        }
        if (cell.fruitNode.active) {
            g.fillColor = hex('#a14c1926');
            g.ellipse(0, -39, 32, 9);
        } else {
            g.fillColor = hex('#eac994');
            g.circle(0, 0, 6);
        }
        g.fill();
    }

    private buildRack(): void {
        const pos = cssToCocos(210, 622.5);
        const rack = createUINode('Rack', this.gameContainer, 800, 218, pos.x, pos.y);
        drawPanel(rack, {
            w: 800, h: 218, r: 52, fill: '#fffdf0', border: '#cd8248', borderWidth: 5,
            bottomShadow: '#b97343', bottomShadowH: 8, dropShadow: '#45846742', dropShadowY: 15,
            insetBottom: '#ffdf9f', insetBottomH: 10,
        });

        createSprite('SkewerIcon', rack, this.assets.get('skewer'), 64, 64, -332, 62);
        createLabel('RackTitle', rack, {
            text: '竹签', size: 34, w: 100, h: 46, x: -249, y: 62,
        });

        this.feedbackLabel = createLabel('Feedback', rack, {
            text: '连续 3 个相同就消除',
            size: 28,
            color: '#93532c',
            w: 390,
            h: 44,
            x: 6,
            y: 62,
        }).label;

        this.countBg = createUINode('CountBadge', rack, 128, 48, 298, 62);
        this.countLabel = createLabel('CountText', this.countBg, {
            text: '0 / 7',
            size: 32,
            color: '#713621',
            w: 120,
            h: 42,
        }).label;

        // Bamboo stick + 7 slots
        const stickArea = createUINode('StickArea', rack, 748, 124, 0, -28);
        const stickArt = createUINode('StickGraphic', stickArea, 748, 40, 0, 0);
        drawBambooStick(stickArt, 748);

        this.slots = [];
        for (let i = 0; i < MAX_STACK; i++) {
            const x = -270 + i * 96;
            const slotNode = createUINode(`Slot_${i}`, stickArea, 86, 86, x, 0);
            const { node: fruitNode, sprite: fruitSprite } = createSprite('Fruit', slotNode, null, 96, 96);
            this.slots.push({ node: slotNode, fruitNode, fruitSprite });
        }
    }

    private buildToolbar(): void {
        const y = cssToCocos(210, 722).y;
        const defs: [string, string, string, () => void][] = [
            ['SelectLevelBtn', '选关', 'icon_grid', () => this.showLevelPicker()],
            ['UndoBtn', '撤销', 'icon_undo', () => this.undoMove()],
            ['ResetBtn', '重来', 'icon_reset', () => this.startLevel(this.level)],
            ['HintBtn', '提示', 'icon_hint', () => this.showHint()],
        ];

        const refs: ToolBtnRef[] = [];
        for (const [id, label, icon, action] of defs) {
            const btn = createUINode(id, this.gameContainer, 186, 96, (refs.length - 1.5) * 202, y);
            const opacity = btn.addComponent(UIOpacity);
            const hint = id === 'HintBtn';
            drawPanel(btn, {
                w: 186, h: 94, r: 38, borderWidth: 4,
                fill: hint ? '#ffdb58' : '#fffdf0', border: hint ? '#ca7026' : '#cb844d',
                bottomShadow: hint ? '#b85e22' : '#ad6c41', bottomShadowH: 6,
                dropShadow: '#45846742', dropShadowY: 13,
                insetBottom: hint ? '#ffac2a' : '#ffdfab', insetBottomH: 8,
                topHighlight: hint ? '#fff6b3' : undefined,
            });
            createSprite('Icon', btn, this.assets.get(icon), 52, 52, -48, 2);
            createLabel('Text', btn, {
                text: label,
                size: 34,
                color: '#713621',
                w: 110,
                h: 50,
                x: 26,
                y: 2,
            });
            const ref: ToolBtnRef = { node: btn, opacity, disabled: false };
            this.bindPress(btn, () => {
                if (!ref.disabled && !this.dialogOpen) action();
            });
            refs.push(ref);
        }
        [this.selectBtn, this.undoBtn, this.resetBtn, this.hintBtn] = refs;
    }

    private buildDialogLayer(): void {
        this.dialogLayer = createUINode('DialogLayer', this.node, 2600, 3200, 0, 0);
        this.dialogLayer.addComponent(BlockInputEvents);

        const backdropNode = createUINode('DialogBackdrop', this.dialogLayer, 2600, 3200, 0, 0);
        this.dialogBackdrop = backdropNode.addComponent(Graphics);

        this.dialogCard = createUINode('DialogCard', this.dialogLayer, 704, 620, 0, 0);
        this.dialogLayer.active = false;
    }

    private bindPress(node: Node, onClick: () => void): void {
        const originY = node.position.y;
        node.on(Node.EventType.TOUCH_START, () => {
            node.setPosition(node.position.x, originY - 5, 0);
        });
        node.on(Node.EventType.TOUCH_CANCEL, () => {
            node.setPosition(node.position.x, originY, 0);
        });
        node.on(Node.EventType.TOUCH_END, () => {
            node.setPosition(node.position.x, originY, 0);
            onClick();
        });
    }

    /** Scale GameContainer into SafeArea and populate wide-screen decorations if space allows. */
    private updateResponsiveLayout(): void {
        const vis = view.getVisibleSize();
        const safe = sys.getSafeAreaRect();
        const availW = safe.width > 0 ? safe.width : vis.width;
        const availH = safe.height > 0 ? safe.height : vis.height;

        if (availW <= 12 || availH <= 12) return;
        const designH = this.debugMode ? DESIGN_H + DEBUG_BAR_EXTRA_H : DESIGN_H;
        const scale = Math.min((availW - 12) / DESIGN_W, (availH - 12) / designH, 1.32);
        const centerOffsetX = safe.width > 0 ? safe.x + safe.width * 0.5 - vis.width * 0.5 : 0;
        const centerOffsetY = safe.height > 0 ? safe.y + safe.height * 0.5 - vis.height * 0.5 : 0;
        const debugShiftY = this.debugMode ? DEBUG_BAR_EXTRA_H * 0.5 * scale : 0;

        this.gameContainer.setScale(scale, scale, 1);
        this.gameContainer.setPosition(centerOffsetX, centerOffsetY + debugShiftY, 0);
        this.dialogCard.setScale(scale, scale, 1);
        this.dialogCard.setPosition(centerOffsetX, centerOffsetY, 0);

        const top = this.gameContainer.position.y + DESIGN_H * scale / 2;
        const hem = Math.min(top + 72 * scale, vis.height / 2 - 52 * scale);
        drawStall(this.bgNode, vis.width, vis.height, scale, hem);

        const spare = Math.max(0, availH / scale - designH);
        this.header.setPosition(0, Math.min(30, spare * 0.1), 0);

        this.decorNode.destroyAllChildren();
        this.decorNode.removeAllChildren();
        // Only use free space below the controls, including the debug bar on test builds.
        const bottomGap = vis.height / 2 + centerOffsetY - designH * scale / 2;
        const flowerHeight = Math.min(128 * scale, bottomGap * 0.9);
        if (flowerHeight > 38 * scale) {
            const width = flowerHeight * 16 / 9;
            for (const side of [-1, 1]) {
                const x = side * (vis.width - width) / 2;
                const y = (flowerHeight - vis.height) / 2;
                createSprite('Blossom', this.decorNode, this.assets.get('blossom'), width, flowerHeight, x, y)
                    .node.setScale(-side, 1, 1);
            }
        }

        // Rebuild side floating fruit decorations on wide screens (iPad / desktop preview)
        if (vis.width / scale < 1220) return;

        const items: Array<[string, number, number, number, number]> = [
            ['S', 11, 22, 220, 28],
            ['leaf', 23, 14, 90, -13],
            ['O', 87, 79, 232, -22],
            ['G', 92, 19, 206, -26],
            ['P', 7, 82, 226, 20],
            ['spark', 19, 28, 72, -10],
            ['spark', 82, 15, 80, 10],
            ['spark', 81, 69, 70, 0],
            ['spark', 15, 76, 84, -10],
            ['leaf', 91, 52, 96, -58],
            ['leaf', 21, 62, 96, -198],
            ['leaf', 76, 90, 80, -45],
        ];
        for (const [key, xp, yp, size, rot] of items) {
            const x = ((xp - 50) / 100) * vis.width;
            const y = ((50 - yp) / 100) * vis.height;
            const w = Math.min(vis.width / 2600, 1.2) * size;
            if (Math.abs(x) < 450 * scale + w * 0.5) continue;
            const { node } = createSprite(`Deco_${key}`, this.decorNode, this.assets.get(key), w, w, x, y);
            node.setRotationFromEuler(0, 0, rot);
            const op = node.addComponent(UIOpacity);
            op.opacity = key.length === 1 ? 200 : 214;
        }
    }

    // ==================== GAMEPLAY LOGIC ====================

    private startLevel(levelIdx: number): void {
        const next = levelIdx === this.level ? new GameSession(levelIdx) : this.saves.sessionForLevel(levelIdx);
        if (!next) return;
        this.stopAutoPlay();
        this.session = next;
        this.saves.commit(this.session);
        this.debugOpeningFilter = -1;
        this.debugPage = 0;
        this.updateGuide();
        this.renderAll();
        if (this.debugMode) this.scheduleDebugAnalysis();
    }

    private undoMove(): void {
        if (this.busy || this.autoPlaying || !this.session.undo()) return;
        this.saves.commit(this.session);
        this.audio.playUndo();
        NativeBridge.haptic('light');
        this.updateGuide();
        this.renderAll();
    }

    // Fade guidance from a complete demonstration to one suggested opening.
    private updateGuide(): void {
        const guided = this.level === 0 || (this.level === 1 && this.session.steps === 0);
        this.guide = guided && this.session.status === 'playing' ? this.session.hint() : -1;
    }

    private showHint(): void {
        if (this.busy || this.autoPlaying) return;
        this.guide = this.session.hint();
        this.highlightMove(this.guide);
        if (this.guide < 0) {
            this.tipLabel.string = '暂时没找到清盘路线，试试撤销上一步';
            NativeBridge.haptic('error');
            return;
        }
        this.tipLabel.string = `点亮起的箭头，${describeMove(this.guide)}`;
        this.audio.playHint();
        NativeBridge.haptic('light');
    }

    private renderAll(): void {
        this.levelLabel.string = `第 ${this.level + 1} 关`;

        for (let i = 0; i < TOTAL_CELLS; i++) {
            const ch = this.board[i];
            const cell = this.cells[i];
            const occupied = ch !== '.';
            if (cell.fruitNode.active !== occupied) {
                cell.fruitNode.active = occupied;
                this.drawCellBg(cell);
            }
            if (occupied) {
                cell.fruitSprite.spriteFrame = this.assets.get(ch);
                cell.fruitNode.setScale(1, 1, 1);
            }
        }

        this.renderRack();

        for (let m = 0; m < TOTAL_MOVES; m++) {
            const arr = this.arrows[m];
            arr.disabled = getLineIndices(this.board, m).length === 0;
            arr.opacity.opacity = arr.disabled ? 60 : 255;
        }

        const locked = this.busy || this.autoPlaying;
        this.setToolDisabled(this.selectBtn, locked);
        this.setToolDisabled(this.undoBtn, this.session.steps === 0 || locked);
        this.setToolDisabled(this.resetBtn, locked);
        this.setToolDisabled(this.hintBtn, locked);

        this.feedbackLabel.string = this.stack.length >= 5 ? '小心，竹签快满了！' : '连续 3 个相同就消除';
        if (!this.autoPlaying) {
            this.tipLabel.string = '点击周围箭头，或在果盘上横滑、竖滑';
            if (!this.session.steps) {
                this.tipLabel.string = LEVEL_TIPS[this.level];
            } else if (this.guide >= 0) {
                this.tipLabel.string = `试试${describeMove(this.guide)}，也可以自己选方向`;
            } else if (this.level === 0 && !this.busy && this.session.status === 'playing') {
                this.tipLabel.string = '没找到清盘路线，撤销后换个方向试试';
            }
        }
        this.highlightMove(this.guide);
        if (this.debugMode) this.updateDebugBar();
    }

    private renderRack(board = this.board, stack = this.stack): void {
        for (let i = 0; i < MAX_STACK; i++) {
            const slot = this.slots[i];
            const ch = stack[i];
            drawSlot(slot.node, !!ch);
            Tween.stopAllByTarget(slot.fruitNode);
            if (ch) {
                slot.fruitNode.active = true;
                slot.fruitNode.setScale(1, 1, 1);
                slot.fruitNode.angle = 0;
                slot.fruitSprite.spriteFrame = this.assets.getSkewered(ch);
            } else {
                slot.fruitNode.active = false;
            }
        }

        this.countLabel.string = `${stack.length} / ${MAX_STACK}`;
        const warn = stack.length >= 5;
        drawPanel(this.countBg, { w: 128, h: 46, r: 23, fill: warn ? '#e94839' : '#d9f4d7' });
        this.countLabel.color = hex(warn ? '#ffffff' : '#317148');

        // Progress bar
        const cleared = clearedCount(board, stack);
        this.scoreLabel.string = `${cleared} / ${TOTAL_CELLS}`;
        const fillW = Math.round((cleared / TOTAL_CELLS) * this.barMaxW);
        const g = this.barFill.getComponent(Graphics) || this.barFill.addComponent(Graphics);
        g.clear();
        if (fillW > 4) {
            const r = Math.min(13, fillW * 0.5);
            g.fillColor = hex('#45b566');
            g.roundRect(0, -13, fillW, 26, r);
            g.fill();
            g.fillColor = hex('#91df64');
            g.roundRect(2, 0, Math.max(0, fillW - 4), 10, Math.min(5, r));
            g.fill();
        }
    }

    private setToolDisabled(btn: ToolBtnRef, disabled: boolean): void {
        btn.disabled = disabled;
        btn.opacity.opacity = disabled ? 155 : 255;
    }

    private highlightMove(move: number): void {
        const indices = move >= 0 ? getLineIndices(this.board, move) : [];
        const litSet = new Set(indices);

        for (let i = 0; i < TOTAL_CELLS; i++) {
            const cell = this.cells[i];
            const shouldLit = litSet.has(i);
            if (cell.lit !== shouldLit) {
                cell.lit = shouldLit;
                this.drawCellBg(cell);
                Tween.stopAllByTarget(cell.fruitNode);
                if (shouldLit) {
                    tween(cell.fruitNode)
                        .to(0.12, { position: new Vec3(0, 6, 0), scale: new Vec3(1.04, 1.04, 1) })
                        .start();
                } else {
                    tween(cell.fruitNode)
                        .to(0.12, { position: new Vec3(0, 0, 0), scale: new Vec3(1, 1, 1) })
                        .start();
                }
            }
        }

        for (let m = 0; m < TOTAL_MOVES; m++) {
            const arr = this.arrows[m];
            const isHot = move === m && !arr.disabled;
            if (arr.hot !== isHot) {
                arr.hot = isHot;
                arr.bg.clear();
                Tween.stopAllByTarget(arr.node);
                arr.node.setScale(1, 1, 1);
                if (isHot) {
                    drawCirclePanel(arr.node, 34, '#ff5339', '#fffcef', 5, '#bd512d', 5);
                    arr.icon.color = hex('#ffffff');
                    tween(arr.node)
                        .repeatForever(
                            tween()
                                .to(0.45, { scale: new Vec3(0.86, 0.86, 1) }, { easing: 'sineInOut' })
                                .to(0.45, { scale: new Vec3(1.0, 1.0, 1) }, { easing: 'sineInOut' }),
                        )
                        .start();
                } else {
                    arr.icon.color = hex('#b55d2c');
                }
            }
        }
    }

    private async playMove(move: number, fromAutoPlay = false): Promise<void> {
        if (this.busy || this.dialogOpen || (this.autoPlaying && !fromAutoPlay)) return;
        if (this.session.status !== 'playing' || !getLineIndices(this.board, move).length) return;

        this.busy = true;
        this.guide = -1;
        this.renderAll();
        this.highlightMove(move);

        const frames: Pickup[] = [];
        this.session.play(move, frames);
        this.saves.commit(this.session);
        let combo = 0;
        for (const { idx, fruit, board, before, stack } of frames) {
            if (!this.isValid) return;
            this.audio.playPick(before.length);
            NativeBridge.haptic('light');
            await this.animateFly(idx, fruit, before.length);
            if (!this.isValid) return;

            const occupied = before + fruit;
            this.audio.playSkewer(before.length);
            this.renderRack(board, occupied);
            this.animateSkewerImpact(before.length, fruit);

            // Unlight cleared cell immediately
            const cell = this.cells[idx];
            cell.lit = false;
            this.drawCellBg(cell);

            if (stack.length < occupied.length) {
                await this.waitSec(0.065);
                if (!this.isValid) return;
                combo++;
                this.audio.playPop(combo);
                NativeBridge.haptic(combo > 1 ? 'heavy' : 'medium');
                this.animatePop(combo, occupied.length);
                await this.waitSec(0.19);
                if (!this.isValid) return;
                this.renderRack(board, stack);
            }
        }

        if (this.session.status === 'lost') {
            await this.waitSec(0.18);
            if (!this.isValid) return;
        } else if (this.session.status === 'won') {
            await this.waitSec(0.08);
            if (!this.isValid) return;
        }

        this.finishMove(combo);
    }

    private finishMove(combo: number): void {
        this.busy = false;
        if (!this.autoPlaying) {
            this.updateGuide();
        }
        this.renderAll();

        if (this.session.status === 'lost') {
            this.autoPlaying = false;
            this.updateDebugBar();
            this.audio.playFail();
            NativeBridge.haptic('error');
            this.showDialog(
                this.stack.length >= MAX_STACK ? '竹签装满啦' : '还差一点',
                '撤销后换个方向试试，\n先把签尾的水果凑成三个。',
                [
                    { label: '重来', primary: false, onClick: () => this.startLevel(this.level) },
                    { label: '撤销一步', primary: true, onClick: () => this.undoMove() },
                ],
                'B',
                false,
                true,
            );
        } else if (this.session.status === 'won') {
            this.autoPlaying = false;
            this.updateDebugBar();
            this.audio.playWin();
            NativeBridge.haptic('success');
            const best = this.saves.data.bestMoves[this.level];
            const last = this.level === LEVEL_COUNT - 1;
            this.showDialog(
                last ? '最后一关通过啦！' : '果盘清空啦！',
                `第 ${this.level + 1} 关用了 ${this.session.steps} 签（最佳 ${best} 签），\n消除了 ${TOTAL_CELLS} 颗水果！`,
                [
                    { label: '再玩本关', primary: false, onClick: () => this.startLevel(this.level) },
                    { label: last ? '选择关卡' : '下一关', primary: true, onClick: () => this.continueAfterWin() },
                ],
                'POS',
            );
        } else if (!this.autoPlaying) {
            if (combo > 1 && this.level >= 3) {
                this.tipLabel.string = `一串 ${combo} 连消！这次消除了 ${3 * combo} 颗水果`;
            }
        }
    }

    // ==================== ANIMATIONS ====================

    private worldToFx(target: Node): Vec3 {
        const fxTf = this.fxLayer.getComponent(UITransform)!;
        const worldPos = target.getWorldPosition();
        return fxTf.convertToNodeSpaceAR(worldPos);
    }

    private animateFly(cellIdx: number, fruit: FruitCode, slotIdx: number): Promise<void> {
        const cell = this.cells[cellIdx];
        const slot = this.slots[slotIdx];
        const p0 = this.worldToFx(cell.node);
        const p2 = this.worldToFx(slot.node);
        const p1 = new Vec3((p0.x + p2.x) * 0.5, (p0.y + p2.y) * 0.5 + 88, 0);

        cell.fruitNode.active = false;
        this.drawCellBg(cell);
        const { node: flyNode } = createSprite('FlyFruit', this.fxLayer, this.assets.get(fruit), 104, 104, p0.x, p0.y);

        return new Promise((resolve) => {
            const state = { t: 0 };
            tween(state)
                .to(
                    0.155,
                    { t: 1 },
                    {
                        easing: 'quadIn',
                        onUpdate: () => {
                            const t = state.t;
                            const omt = 1 - t;
                            const x = omt * omt * p0.x + 2 * omt * t * p1.x + t * t * p2.x;
                            const y = omt * omt * p0.y + 2 * omt * t * p1.y + t * t * p2.y;
                            const sc = t < 0.5 ? 1 + 0.36 * t : 1.18 - 0.56 * (t - 0.5);
                            flyNode.setPosition(x, y, 0);
                            flyNode.setScale(sc, sc, 1);
                        },
                    },
                )
                .call(() => {
                    flyNode.destroy();
                    resolve();
                })
                .start();
        });
    }

    private animateSkewerImpact(slotIdx: number, fruit: FruitCode): void {
        const slot = this.slots[slotIdx];
        if (!slot) return;
        const tilt = slotIdx % 2 === 0 ? -11 : 11;
        Tween.stopAllByTarget(slot.fruitNode);
        slot.fruitNode.setScale(1.26, 0.76, 1);
        slot.fruitNode.angle = tilt;
        tween(slot.fruitNode)
            .to(0.055, { scale: new Vec3(0.9, 1.14, 1), angle: -tilt * 0.65 }, { easing: 'quadOut' })
            .to(0.055, { scale: new Vec3(1.04, 0.97, 1), angle: tilt * 0.25 }, { easing: 'quadInOut' })
            .to(0.045, { scale: new Vec3(1, 1, 1), angle: 0 }, { easing: 'quadOut' })
            .start();

        const dotSf = this.assets.get('dot');
        if (!dotSf) return;
        const center = this.worldToFx(slot.node);
        const color = FRUIT_JUICE_COLORS[fruit] ?? '#ff9c1a';
        const baseAngle = (slotIdx % 2 === 0 ? 0.35 : 0.7);
        for (let j = 0; j < 5; j++) {
            const angle = baseAngle + (j * Math.PI * 2) / 5;
            const dist = 46 + (j % 2) * 14;
            const size = j % 2 === 0 ? 15 : 11;
            const { node: drop } = createSprite('JuiceDrop', this.fxLayer, dotSf, size, size, center.x, center.y, color);
            const op = drop.addComponent(UIOpacity);
            drop.setScale(0.7, 0.7, 1);
            tween(drop)
                .to(
                    0.26,
                    {
                        position: new Vec3(center.x + Math.cos(angle) * dist, center.y + Math.sin(angle) * dist, 0),
                        scale: new Vec3(0.35, 0.35, 1),
                    },
                    { easing: 'quadOut' },
                )
                .call(() => drop.destroy())
                .start();
            tween(op).to(0.26, { opacity: 0 }).start();
        }
    }

    private animatePop(combo: number, occupied: number): void {
        const popPos = cssToCocos(210, 519);
        const { node: popNode } = createLabel('PopText', this.fxLayer, {
            text: combo > 1 ? `${combo} 连消！` : '消除 +3',
            size: 54,
            color: '#f34e1d',
            w: 500,
            h: 80,
            x: popPos.x,
            y: popPos.y,
            outlineColor: '#fff7dc',
            outlineWidth: 10,
        });
        const popOp = popNode.addComponent(UIOpacity);
        popNode.setScale(0.65, 0.65, 1);

        tween(popNode)
            .to(0.2, { position: new Vec3(popPos.x, popPos.y + 30, 0), scale: new Vec3(1.12, 1.12, 1) }, { easing: 'backOut' })
            .to(0.52, { position: new Vec3(popPos.x, popPos.y + 88, 0) }, { easing: 'quadOut' })
            .call(() => popNode.destroy())
            .start();
        tween(popOp).delay(0.28).to(0.44, { opacity: 0 }).start();

        const dotColors = ['#ffa020', '#ff6b58', '#a6d832'];
        const spark = this.assets.get('spark');
        const dotSf = this.assets.get('dot');
        for (let n = occupied - 3; n < occupied; n++) {
            const slot = this.slots[n];
            if (!slot) continue;
            Tween.stopAllByTarget(slot.fruitNode);
            slot.fruitNode.angle = 0;
            tween(slot.fruitNode)
                .to(0.08, { scale: new Vec3(1.25, 1.25, 1) })
                .to(0.105, { scale: new Vec3(0, 0, 1) })
                .start();

            const center = this.worldToFx(slot.node);
            for (let j = 0; j < 7; j++) {
                const angle = (j * Math.PI * 2) / 7;
                const { node: dot } = j % 3 === 0
                    ? createSprite('BurstStar', this.fxLayer, spark, 40, 40, center.x, center.y)
                    : createSprite('BurstDot', this.fxLayer, dotSf, 18, 18, center.x, center.y, dotColors[(n + j) % dotColors.length]);
                const op = dot.addComponent(UIOpacity);
                dot.setScale(0.6, 0.6, 1);
                tween(dot)
                    .to(
                        0.41,
                        {
                            position: new Vec3(center.x + Math.cos(angle) * 82, center.y + Math.sin(angle) * 82, 0),
                            scale: new Vec3(1, 1, 1),
                        },
                        { easing: 'quadOut' },
                    )
                    .call(() => dot.destroy())
                    .start();
                tween(op).to(0.41, { opacity: 0 }).start();
            }
        }
    }

    private waitSec(sec: number): Promise<void> {
        return new Promise((resolve) => this.scheduleOnce(() => resolve(), sec));
    }

    // ==================== SWIPE GESTURES ====================

    private onGridTouchStart(e: EventTouch): void {
        if (this.busy || this.autoPlaying || this.dialogOpen || this.gestureTouchId !== -1) return;
        const uiLoc = e.getUILocation();
        const tf = this.gridNode.getComponent(UITransform)!;
        const local = tf.convertToNodeSpaceAR(new Vec3(uiLoc.x, uiLoc.y, 0));

        const col = Math.floor((local.x + 336) / 112);
        const row = Math.floor((336 - local.y) / 112);
        if (col < 0 || col > 5 || row < 0 || row > 5) return;

        this.gestureTouchId = e.getID();
        this.gestureStart = uiLoc.clone();
        this.gestureCol = col;
        this.gestureRow = row;
    }

    private computeSwipeMove(curLoc: Vec2): number {
        if (!this.gestureStart) return -1;
        const dx = curLoc.x - this.gestureStart.x;
        const dy = curLoc.y - this.gestureStart.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return -1;
        // Cocos Y grows upward: dy < 0 is downward (12..17), dy > 0 is upward (18..23)
        if (Math.abs(dx) > Math.abs(dy)) {
            return this.gestureRow + (dx > 0 ? 0 : 6);
        }
        return this.gestureCol + (dy < 0 ? 12 : 18);
    }

    private onGridTouchMove(e: EventTouch): void {
        if (e.getID() !== this.gestureTouchId || this.busy || this.autoPlaying || this.dialogOpen) return;
        const m = this.computeSwipeMove(e.getUILocation());
        this.highlightMove(m);
    }

    private onGridTouchEnd(e: EventTouch): void {
        if (e.getID() !== this.gestureTouchId) return;
        const m = this.computeSwipeMove(e.getUILocation());
        this.gestureTouchId = -1;
        this.gestureStart = null;
        if (this.busy || this.autoPlaying || this.dialogOpen) return;

        this.highlightMove(this.guide);
        if (m >= 0) {
            this.playMove(m);
        } else {
            this.tipLabel.string = '从水果上滑动，或点击果盘四边的箭头';
        }
    }

    private onGridTouchCancel(e: EventTouch): void {
        if (e.getID() !== this.gestureTouchId) return;
        this.gestureTouchId = -1;
        this.gestureStart = null;
        if (!this.busy) this.highlightMove(this.guide);
    }

    // ==================== DIALOGS ====================

    private prepareDialog(cardW: number, cardH: number, radius: number): void {
        this.backExitArmed = false;
        this.gestureTouchId = -1;
        this.gestureStart = null;
        this.dialogOpen = true;
        this.dialogLayer.active = true;

        // Redraw full-screen dimmed backdrop while layer is active so Graphics always flushes
        const vis = view.getVisibleSize();
        const bw = Math.max(2600, vis.width + 400);
        const bh = Math.max(3200, vis.height + 400);
        this.dialogBackdrop.clear();
        this.dialogBackdrop.fillColor = hex('#253b36a6');
        this.dialogBackdrop.rect(-bw * 0.5, -bh * 0.5, bw, bh);
        this.dialogBackdrop.fill();

        this.dialogCard.destroyAllChildren();
        this.dialogCard.removeAllChildren();

        this.dialogCard.getComponent(UITransform)!.setContentSize(cardW, cardH);
        drawPanel(this.dialogCard, {
            w: cardW,
            h: cardH,
            r: radius,
            fill: '#fffbed',
            border: '#cf8248',
            borderWidth: 6,
            bottomShadow: '#ad5d32',
            bottomShadowH: 12,
            insetBottom: '#ffdda3',
            insetBottomH: 12,
        });
    }

    private continueAfterWin(): void {
        const last = this.level === LEVEL_COUNT - 1;
        this.startLevel(this.saves.data.currentLevel);
        if (last) this.showLevelPicker();
    }

    private showLevelPicker(upgraded = false): void {
        this.highlightMove(this.guide);
        this.prepareDialog(744, 1080, 56);
        buildLevelPicker(this.dialogCard, this.assets, this.saves.data, this.bindPress.bind(this), level => {
            this.closeDialog();
            if (level !== this.level) {
                NativeBridge.haptic('light');
                this.startLevel(level);
            }
        }, () => this.closeDialog(), upgraded);
        this.animateDialog();
    }

    private showHelpDialog(): void {
        const msg =
            '① 点击箭头或滑动，一次串起整行或整列，跳过空位。\n\n' +
            '② 水果依次上签。连续三个相同的立即消除，剩下的留到下一签。\n\n' +
            '③ 竹签装满 7 颗还没消掉就会失败。清空果盘和竹签即可过关。';
        this.showDialog('怎么玩？', msg, [{ label: '知道了', primary: true, onClick: () => {} }], 'SSS', true);
    }

    private showDialog(
        title: string,
        message: string,
        buttons: Array<{ label: string; primary: boolean; onClick: () => void }>,
        artCodes: string,
        leftAlign = false,
        useSkewered = false,
    ): void {
        const cardW = 704;
        const cardH = leftAlign ? 760 : 560;
        this.prepareDialog(cardW, cardH, 66);

        // Decorative fruits at top
        const chars = artCodes.split('');
        const artSize = leftAlign ? 116 : 124;
        const artY = cardH * 0.5 - (leftAlign ? 96 : 98);
        const gap = leftAlign ? 128 : 134;
        chars.forEach((ch, idx) => {
            const x = (idx - (chars.length - 1) * 0.5) * gap;
            const side = Math.sign(x);
            const sf = useSkewered ? this.assets.getSkewered(ch) : this.assets.get(ch);
            const art = createSprite(`Art_${idx}`, this.dialogCard, sf, artSize, artSize, x, artY - Math.abs(side) * 12);
            art.node.setRotationFromEuler(0, 0, -side * 12);
        });

        for (const dir of [-1, 1]) {
            const x = dir * ((chars.length - 1) * gap / 2 + 100);
            createSprite('Glint', this.dialogCard, this.assets.get('spark'), 50, 50, x, artY + 22);
            createSprite('Twinkle', this.dialogCard, this.assets.get('spark'), 30, 30, x + dir * 22, artY - 18);
        }

        // Heading
        const headingY = artY - (leftAlign ? 104 : 108);
        createLabel('Heading', this.dialogCard, {
            text: title,
            size: leftAlign ? 48 : 50,
            color: '#713621',
            w: cardW - 80,
            h: 66,
            y: headingY,
        });

        // Body message
        const msgOpts = leftAlign
            ? {
                  text: message,
                  size: 28,
                  color: '#713621',
                  bold: false,
                  w: cardW - 96,
                  h: 340,
                  y: headingY - 56,
                  align: Label.HorizontalAlign.LEFT,
                  wrap: true,
                  lineHeight: 40,
              }
            : {
                  text: message,
                  size: 32,
                  color: '#713621',
                  bold: false,
                  w: cardW - 96,
                  h: 120,
                  y: headingY - 112,
                  align: Label.HorizontalAlign.CENTER,
                  wrap: true,
                  lineHeight: 48,
              };
        const { node: msgNode, label: msgLabel } = createLabel('Message', this.dialogCard, msgOpts);
        if (leftAlign) {
            msgNode.getComponent(UITransform)!.setAnchorPoint(0.5, 1);
            msgLabel.verticalAlign = Label.VerticalAlign.TOP;
        }

        // Action buttons
        const btnY = -cardH * 0.5 + 86;
        const btnW = buttons.length === 1 ? 560 : 292;
        buttons.forEach((b, idx) => {
            const x = buttons.length === 1 ? 0 : idx === 0 ? -158 : 158;
            const btnNode = createUINode(`Option_${idx}`, this.dialogCard, btnW, 96, x, btnY);
            drawActionButton(btnNode, btnW, b.primary);
            createLabel('Text', btnNode, {
                text: b.label,
                size: 36,
                color: b.primary ? '#ffffff' : '#81411d',
                w: btnW - 20,
                h: 60,
            });
            this.bindPress(btnNode, () => {
                this.closeDialog();
                b.onClick();
            });
        });

        this.animateDialog();
    }

    private animateDialog(): void {
        Tween.stopAllByTarget(this.dialogCard);
        const baseScale = this.gameContainer.scale.x;
        this.dialogCard.setScale(baseScale * 0.84, baseScale * 0.84, 1);
        tween(this.dialogCard)
            .to(0.18, { scale: new Vec3(baseScale, baseScale, 1) }, { easing: 'backOut' })
            .start();
    }

    private closeDialog(): void {
        this.dialogOpen = false;
        this.dialogLayer.active = false;
    }

    // ==================== DEBUG MODE ====================

    private buildDebugBar(): void {
        const barY = -DESIGN_H * 0.5 - DEBUG_BAR_EXTRA_H * 0.5 + 8;
        const bar = createUINode('DebugBar', this.gameContainer, 792, 68, 0, barY);
        drawPanel(bar, {
            w: 792,
            h: 68,
            r: 24,
            fill: '#4c2614',
            border: '#f6a244',
            borderWidth: 3,
            bottomShadow: '#2f1408',
            bottomShadowH: 4,
        });

        const badge = createUINode('DebugBadge', bar, 108, 42, -326, 0);
        drawPanel(badge, { w: 108, h: 42, r: 16, fill: '#f56537' });
        createLabel('BadgeText', badge, {
            text: 'DEBUG',
            size: 22,
            color: '#ffffff',
            w: 100,
            h: 36,
        });

        this.debugInfoLabel = createLabel('DebugInfo', bar, {
            text: '通关方式: 计算中...',
            size: 25,
            color: '#fff4d4',
            w: 446,
            h: 44,
            x: -36,
            align: Label.HorizontalAlign.LEFT,
            shrink: true,
        }).label;

        const btnNode = createUINode('DebugActionBtn', bar, 182, 48, 290, 0);
        const opacity = btnNode.addComponent(UIOpacity);
        drawPanel(btnNode, {
            w: 182,
            h: 48,
            r: 18,
            fill: '#ffd659',
            border: '#9d4923',
            borderWidth: 3,
            insetBottom: '#ffac2a',
            insetBottomH: 4,
        });
        const btnLabel = createLabel('Text', btnNode, {
            text: '选择方式',
            size: 24,
            color: '#6b3019',
            w: 168,
            h: 40,
            shrink: true,
        }).label;
        this.bindPress(btnNode, () => {
            if (this.debugActionDisabled || this.dialogOpen) return;
            if (this.autoPlaying) {
                this.stopAutoPlay();
            } else if (!this.busy && this.debugSolutions) {
                this.showDebugSolutionsDialog(true);
            }
        });

        this.debugActionNode = btnNode;
        this.debugActionLabel = btnLabel;
        this.debugActionOpacity = opacity;
        this.updateDebugBar();
    }

    private scheduleDebugAnalysis(): void {
        if (!this.debugMode) return;
        const initialBoard = getLevelBoard(this.level);
        if (this.debugSolutions && this.debugSolutions.board === initialBoard) {
            this.debugBuilder = null;
            this.updateDebugBar();
            return;
        }
        this.debugSolutions = null;
        this.debugBuilder = new SolutionBuilder(initialBoard);
        this.updateDebugBar();
    }

    private updateDebugBar(): void {
        if (!this.debugMode || !this.debugInfoLabel || !this.debugActionNode || !this.debugActionLabel || !this.debugActionOpacity) {
            return;
        }

        if (this.autoPlaying) {
            this.debugInfoLabel.string = `演示方式 ${this.autoPlayLabel} · 步骤 ${this.autoPlayStep}/${this.autoPlayTotal}`;
            this.debugActionDisabled = false;
            this.debugActionOpacity.opacity = 255;
            this.debugActionLabel.string = '停止演示';
            this.debugActionLabel.color = hex('#ffffff');
            drawPanel(this.debugActionNode, {
                w: 182,
                h: 48,
                r: 18,
                fill: '#e64d2b',
                border: '#8f2511',
                borderWidth: 3,
                insetBottom: '#c23619',
                insetBottomH: 4,
            });
            return;
        }

        drawPanel(this.debugActionNode, {
            w: 182,
            h: 48,
            r: 18,
            fill: '#ffd659',
            border: '#9d4923',
            borderWidth: 3,
            insetBottom: '#ffac2a',
            insetBottomH: 4,
        });
        this.debugActionLabel.color = hex('#6b3019');

        if (!this.debugSolutions) {
            this.debugInfoLabel.string = '通关方式: 统计中...';
            this.debugActionDisabled = true;
            this.debugActionOpacity.opacity = 140;
            this.debugActionLabel.string = '统计中';
            return;
        }

        const totalStr = formatWayCount(this.debugSolutions.totalWays);
        if (this.session.steps > 0 && this.session.status === 'playing') {
            const rem = this.debugSolutions.countFrom(this.board, this.stack);
            this.debugInfoLabel.string = `本关 ${totalStr} 种 · 当前剩 ${formatWayCount(rem)} 种`;
        } else {
            this.debugInfoLabel.string = `本关共 ${totalStr} 种通关方式`;
        }

        const canOpen = !this.busy && this.debugSolutions.totalWays > 0;
        this.debugActionDisabled = !canOpen;
        this.debugActionOpacity.opacity = canOpen ? 255 : 140;
        this.debugActionLabel.string = '选择方式';
    }

    private showDebugSolutionsDialog(animate: boolean): void {
        if (!this.debugMode || !this.debugSolutions) return;
        const solutions = this.debugSolutions;
        const openings = solutions.getOpenings();
        if (this.debugOpeningFilter >= openings.length) {
            this.debugOpeningFilter = -1;
        }

        const activeOpening = this.debugOpeningFilter >= 0 ? openings[this.debugOpeningFilter] : null;
        const rangeStart = activeOpening ? activeOpening.startIndex : 0;
        const rangeEnd = activeOpening ? activeOpening.endIndex : solutions.totalWays;
        const rangeCount = rangeEnd - rangeStart;
        const totalPages = rangeCount > 0 ? Math.ceil(rangeCount / DEBUG_PAGE_SIZE) : 1;
        if (this.debugPage < 0) this.debugPage = 0;
        if (this.debugPage >= totalPages) this.debugPage = totalPages - 1;

        const pageStart = rangeStart + this.debugPage * DEBUG_PAGE_SIZE;
        const entries = solutions.getPage(pageStart, DEBUG_PAGE_SIZE, rangeEnd);

        const cardW = 736;
        const cardH = 980;
        this.prepareDialog(cardW, cardH, 56);

        // Header
        createLabel('DebugTitle', this.dialogCard, {
            text: `第 ${this.level + 1} 关 · 通关方式选择`,
            size: 40,
            color: '#713621',
            w: cardW - 72,
            h: 54,
            y: cardH * 0.5 - 54,
            shrink: true,
        });

        createLabel('DebugSubtitle', this.dialogCard, {
            text: `共 ${formatWayCount(solutions.totalWays)} 种完成方式 · 最少 ${solutions.minSteps} 步 · ${openings.length} 个可通关开局`,
            size: 24,
            color: '#a3572c',
            bold: false,
            w: cardW - 72,
            h: 36,
            y: cardH * 0.5 - 100,
            shrink: true,
        });

        // Filter & quick action row
        const filterY = cardH * 0.5 - 164;
        const filterBtn = createUINode('FilterBtn', this.dialogCard, 354, 58, -156, filterY);
        drawPanel(filterBtn, {
            w: 354,
            h: 58,
            r: 20,
            fill: '#ffe6ae',
            border: '#b56330',
            borderWidth: 3,
            bottomShadow: '#c77a42',
            bottomShadowH: 4,
        });
        const filterText = activeOpening
            ? `开局: ${formatMoveShort(activeOpening.move)} (${formatWayCount(activeOpening.ways)}种) ▾`
            : `开局筛选: 全部 (${openings.length}个) ▾`;
        createLabel('FilterText', filterBtn, {
            text: filterText,
            size: 23,
            color: '#713621',
            w: 330,
            h: 44,
            shrink: true,
        });
        this.bindPress(filterBtn, () => {
            if (!openings.length) return;
            this.debugOpeningFilter = this.debugOpeningFilter + 1 >= openings.length ? -1 : this.debugOpeningFilter + 1;
            this.debugPage = 0;
            this.showDebugSolutionsDialog(false);
        });

        const randPageBtn = createUINode('RandPageBtn', this.dialogCard, 134, 58, 102, filterY);
        drawPanel(randPageBtn, {
            w: 134,
            h: 58,
            r: 20,
            fill: '#fff9eb',
            border: '#b56330',
            borderWidth: 3,
            bottomShadow: '#c77a42',
            bottomShadowH: 4,
        });
        createLabel('RandPageText', randPageBtn, {
            text: '随机换页',
            size: 22,
            color: '#713621',
            w: 120,
            h: 40,
            shrink: true,
        });
        this.bindPress(randPageBtn, () => {
            if (totalPages <= 1) return;
            this.debugPage = randomIntInRange(0, totalPages);
            this.showDebugSolutionsDialog(false);
        });

        const randRunBtn = createUINode('RandRunBtn', this.dialogCard, 150, 58, 258, filterY);
        drawPanel(randRunBtn, {
            w: 150,
            h: 58,
            r: 20,
            fill: '#f56537',
            border: '#ac4216',
            borderWidth: 3,
            bottomShadow: '#ab4d21',
            bottomShadowH: 4,
        });
        createLabel('RandRunText', randRunBtn, {
            text: '随机执行',
            size: 23,
            color: '#ffffff',
            w: 136,
            h: 40,
            shrink: true,
        });
        this.bindPress(randRunBtn, () => {
            if (rangeCount <= 0) return;
            const pickedIdx = randomIntInRange(rangeStart, rangeEnd);
            const moves = solutions.getPath(pickedIdx);
            if (!moves) return;
            this.closeDialog();
            this.runDebugSolution(pickedIdx, moves);
        });

        // Solution cards (5 per page)
        const listTopY = filterY - 98;
        const rowStep = 114;
        entries.forEach((entry, i) => {
            const y = listTopY - i * rowStep;
            const itemNode = createUINode(`Solution_${i}`, this.dialogCard, 666, 98, 0, y);
            drawPanel(itemNode, {
                w: 666,
                h: 98,
                r: 24,
                fill: '#fffdf5',
                border: '#d99553',
                borderWidth: 3,
                bottomShadow: '#e2b178',
                bottomShadowH: 5,
            });

            createLabel('Idx', itemNode, {
                text: `方式 #${formatWayCount(entry.index + 1)}  ·  ${entry.moves.length} 步`,
                size: 24,
                color: '#713621',
                w: 440,
                h: 34,
                x: -92,
                y: 22,
                align: Label.HorizontalAlign.LEFT,
                shrink: true,
            });

            const goBadge = createUINode('GoBadge', itemNode, 144, 38, 240, 22);
            drawPanel(goBadge, { w: 144, h: 38, r: 16, fill: '#ffd659', border: '#c46c2b', borderWidth: 2 });
            createLabel('GoText', goBadge, {
                text: '按此完成 ▶',
                size: 21,
                color: '#713621',
                w: 132,
                h: 32,
                shrink: true,
            });

            createLabel('Route', itemNode, {
                text: formatRouteShort(entry.moves),
                size: 22,
                color: '#a3572c',
                bold: false,
                w: 626,
                h: 34,
                x: 0,
                y: -22,
                align: Label.HorizontalAlign.LEFT,
                shrink: true,
            });

            this.bindPress(itemNode, () => {
                this.closeDialog();
                this.runDebugSolution(entry.index, entry.moves);
            });
        });

        // Pagination row
        const pagerY = -cardH * 0.5 + 150;
        const canPrev = this.debugPage > 0;
        const canNext = this.debugPage + 1 < totalPages;

        const addSmallBtn = (name: string, label: string, x: number, w: number, enabled: boolean, onClick: () => void) => {
            const node = createUINode(name, this.dialogCard, w, 54, x, pagerY);
            const op = node.addComponent(UIOpacity);
            op.opacity = enabled ? 255 : 120;
            drawPanel(node, {
                w,
                h: 54,
                r: 18,
                fill: '#ffe6ae',
                border: '#b56330',
                borderWidth: 3,
                bottomShadow: '#c77a42',
                bottomShadowH: 4,
            });
            createLabel('Text', node, { text: label, size: 22, color: '#713621', w: w - 12, h: 36, shrink: true });
            this.bindPress(node, () => {
                if (enabled) onClick();
            });
        };

        addSmallBtn('FirstPageBtn', '首页', -280, 96, canPrev, () => {
            this.debugPage = 0;
            this.showDebugSolutionsDialog(false);
        });
        addSmallBtn('PrevPageBtn', '◀ 上页', -164, 114, canPrev, () => {
            this.debugPage -= 1;
            this.showDebugSolutionsDialog(false);
        });

        createLabel('PageIndicator', this.dialogCard, {
            text: `${formatWayCount(this.debugPage + 1)} / ${formatWayCount(totalPages)} 页`,
            size: 22,
            color: '#713621',
            w: 204,
            h: 40,
            x: 0,
            y: pagerY,
            shrink: true,
        });

        addSmallBtn('NextPageBtn', '下页 ▶', 164, 114, canNext, () => {
            this.debugPage += 1;
            this.showDebugSolutionsDialog(false);
        });
        addSmallBtn('LastPageBtn', '末页', 280, 96, canNext, () => {
            this.debugPage = totalPages - 1;
            this.showDebugSolutionsDialog(false);
        });

        // Close button
        const closeBtn = createUINode('CloseDebugBtn', this.dialogCard, 340, 74, 0, -cardH * 0.5 + 68);
        drawPanel(closeBtn, {
            w: 340,
            h: 74,
            r: 28,
            fill: '#ffe6ae',
            border: '#ac4216',
            borderWidth: 4,
            bottomShadow: '#ab4d21',
            bottomShadowH: 6,
        });
        createLabel('CloseText', closeBtn, {
            text: '关闭',
            size: 32,
            color: '#81411d',
            w: 300,
            h: 48,
        });
        this.bindPress(closeBtn, () => this.closeDialog());

        if (animate) this.animateDialog();
    }

    private stopAutoPlay(): void {
        if (!this.autoPlaying) return;
        this.autoPlayToken++;
        this.autoPlaying = false;
        this.updateDebugBar();
        if (!this.busy && this.isValid && this.session && this.session.status === 'playing') {
            this.updateGuide();
            this.renderAll();
        }
    }

    private async runDebugSolution(solutionIndex: number, moves: number[]): Promise<void> {
        if (!this.debugMode || this.busy || this.autoPlaying || !moves.length) return;

        // Always start cleanly from the level's initial board so the full chosen solution plays out faithfully.
        if (this.session.steps > 0 || this.session.status !== 'playing') {
            this.session = new GameSession(this.level);
            this.saves.commit(this.session);
        }

        this.autoPlaying = true;
        const token = ++this.autoPlayToken;
        this.autoPlayLabel = `#${formatWayCount(solutionIndex + 1)}`;
        this.autoPlayStep = 0;
        this.autoPlayTotal = moves.length;
        this.guide = -1;
        this.renderAll();

        try {
            for (let i = 0; i < moves.length; i++) {
                if (!this.isValid || !this.autoPlaying || token !== this.autoPlayToken) return;
                const move = moves[i];
                this.autoPlayStep = i + 1;
                this.updateDebugBar();
                this.highlightMove(move);
                this.tipLabel.string = `[DEBUG] 方式 ${this.autoPlayLabel} (${i + 1}/${moves.length})：${describeMove(move)}`;
                await this.waitSec(0.22);
                if (!this.isValid || !this.autoPlaying || token !== this.autoPlayToken) return;

                await this.playMove(move, true);
                if (!this.isValid || !this.autoPlaying || token !== this.autoPlayToken) return;
                if (this.session.status !== 'playing') break;

                await this.waitSec(0.14);
            }
        } finally {
            if (this.isValid && token === this.autoPlayToken) {
                this.autoPlaying = false;
                this.updateDebugBar();
                if (!this.busy && this.session.status === 'playing') {
                    this.updateGuide();
                    this.renderAll();
                }
            }
        }
    }
}
