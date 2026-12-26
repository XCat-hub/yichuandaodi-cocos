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
    getLineStopperIndex,
    isFruitCell,
    isMoveBlockedAtEntry,
    isObstacleCell,
    isVoidCell,
    MAX_STACK,
    remainingCount,
    TOTAL_CELLS,
    TOTAL_MOVES,
} from './core/GameEngine';
import type { Pickup } from './core/GameEngine';
import { getLevelTip } from './core/Campaign';
import { GameSession } from './core/GameSession';
import { detectSystemLang, getStrings } from './core/I18n';
import type { I18nStrings, Lang } from './core/I18n';
import { computeStars, getChapterIndex, getLevelMinSteps, getLevelStars, LEVEL_COUNT } from './core/LevelManager';
import type { StarRating } from './core/LevelManager';
import { SaveManager } from './core/SaveManager';
import {
    formatMoveShort,
    formatRouteShort,
    formatWayCount,
    LevelSolutions,
    randomIntInRange,
    SolutionBuilder,
} from './core/SolutionCatalog';
import { APP_CONFIG, shouldUseRewardedAdForHint } from './platform/AppConfig';
import {
    InterstitialPacer,
    RemoveAdsEntitlement,
    RewardedUsageTracker,
    rewardedOutcomeGrants,
    shouldShowBanner,
    shouldUnlockAllLevels,
} from './platform/AdPolicy';
import type { InterstitialTrigger } from './platform/AdPolicy';
import { AudioManager } from './platform/AudioManager';
import { Platform } from './platform/Platform';
import { AssetLoader } from './view/AssetLoader';
import { buildLevelPicker } from './view/LevelPicker';
import {
    createLabel,
    createSprite,
    createStarRow,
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
    stopperLit: boolean;
    kind: 'fruit' | 'empty' | 'void' | 'obstacle';
}

interface ArrowRef {
    node: Node;
    bg: Graphics;
    icon: Sprite;
    opacity: UIOpacity;
    disabled: boolean;
    blocked: boolean;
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
    label: Label;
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
    private logoSprite!: Sprite;
    private soundIcon!: Sprite;
    private levelLabel!: Label;
    private goalLabel!: Label;
    private rackTitleLabel!: Label;
    private scoreLabel!: Label;
    private barFill!: Node;
    private readonly barMaxW = 252;
    private feedbackLabel!: Label;
    private countBg!: Node;
    private countLabel!: Label;
    private tipLabel!: Label;

    // Board & Rack refs
    private trayCutoutG!: Graphics;
    private lastCutoutBoard = '';
    private gridNode!: Node;
    private cells: CellRef[] = [];
    private arrows: ArrowRef[] = [];
    private slots: SlotRef[] = [];
    private stickTipNode!: Node;
    private selectBtn!: ToolBtnRef;
    private undoBtn!: ToolBtnRef;
    private resetBtn!: ToolBtnRef;
    private hintBtn!: ToolBtnRef;
    private hintAdIcon!: Node;
    private hintTextLabel!: Label;
    private undoAdIcon!: Node;
    private undoTextLabel!: Label;

    // Game state
    private saves!: SaveManager;
    private session!: GameSession;
    private lang: Lang = 'en';
    private get t(): I18nStrings { return getStrings(this.lang); }
    private get level(): number { return this.session.level; }
    private get board(): string { return this.session.position.board; }
    private get stack(): string { return this.session.position.stack; }
    private pickerChapter = 0;
    private busy = false;
    private adShowing = false;
    private guide = -1;
    private dialogOpen = false;
    private helpDialogOpen = false;
    private proDialogOpen = false;
    private levelPickerOpen = false;
    private levelPickerUpgraded = false;
    private proReturnAction: (() => void) | null = null;
    private backExitArmed = false;
    private tipTimerToken = 0;
    private unsubNativeState: (() => void) | null = null;

    // Monetization: interstitial pacing, rewarded caps, remove_ads entitlement
    private readonly interstitialPacer = new InterstitialPacer(Date.now());
    private readonly rewardedUsage = new RewardedUsageTracker();
    /** Banner roll for the current level attempt (set in startLevel). */
    private bannerAllowedThisRound = false;
    private entitlement: RemoveAdsEntitlement | null = null;
    private purchaseBusy = false;
    private purchaseFeedback = '';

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
        Platform.init();
        this.debugMode = DEBUG || Platform.isDebugBuild();
        this.saves = new SaveManager(sys.localStorage);
        this.entitlement = new RemoveAdsEntitlement(sys.localStorage);
        Platform.onEntitlementChange((result) => {
            if (!this.isValid || !this.entitlement) return;
            this.applyEntitlementQuery(result);
        });
        const save = this.saves.data;
        this.lang = save.language ?? detectSystemLang(sys.languageCode);
        this.audio = new AudioManager(this.node, save.soundEnabled);

        await Promise.all([this.assets.loadAll(), this.audio.loadAll()]);
        if (!this.isValid) return;

        this.buildSceneTree();
        this.updateResponsiveLayout();

        view.on('canvas-resize', this.updateResponsiveLayout, this);
        game.on(Game.EVENT_HIDE, this.onAppHide, this);
        game.on(Game.EVENT_SHOW, this.onAppShow, this);
        input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        this.unsubNativeState = Platform.onStateChange(() => {
            if (!this.isValid) return;
            if (this.session) {
                this.renderAll();
            }
            if (this.helpDialogOpen && this.dialogOpen) {
                this.showHelpDialog(false);
            } else if (this.proDialogOpen && this.dialogOpen) {
                this.showProDialog(this.proReturnAction, false);
            } else if (this.levelPickerOpen && this.dialogOpen) {
                this.showLevelPicker(this.levelPickerUpgraded, this.pickerChapter, false);
            }
        });

        this.session = new GameSession(save.currentLevel, save.resume);
        Platform.logEvent('level_start', {
            level: this.session.level + 1,
            resumed: save.resume && save.resume.history.length > 0 ? 1 : 0,
            lang: this.lang,
        });
        this.updateGuide();
        this.renderAll();
        if (this.debugMode) this.scheduleDebugAnalysis();
        if (this.saves.migrated) this.showLevelPicker(true);
        void this.syncRemoveAdsEntitlement();
        this.preloadInterstitialIfAllowed();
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
        if (this.unsubNativeState) {
            this.unsubNativeState();
            this.unsubNativeState = null;
        }
        view.off('canvas-resize', this.updateResponsiveLayout, this);
        game.off(Game.EVENT_HIDE, this.onAppHide, this);
        game.off(Game.EVENT_SHOW, this.onAppShow, this);
        input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    }

    private onAppHide(): void {
        this.gestureTouchId = -1;
        this.gestureStart = null;
        this.saves.flush();
    }

    private onAppShow(): void {
        // Native also re-queries Google Play on resume; this covers the JS side if that event is missed.
        void this.syncRemoveAdsEntitlement();
    }

    // ==================== MONETIZATION ====================

    private get adsRemoved(): boolean {
        return this.entitlement?.adsRemoved ?? false;
    }

    private get isPro(): boolean {
        return this.entitlement?.isPro ?? false;
    }

    private get allLevelsUnlocked(): boolean {
        return shouldUnlockAllLevels(this.debugMode, this.isPro);
    }

    private applyEntitlementQuery(result: { owned: boolean; online: boolean }): void {
        if (!this.entitlement) return;
        const before = this.entitlement.adsRemoved;
        const after = this.entitlement.applyQuery(result);
        if (before !== after) this.onEntitlementUpdated();
    }

    private onEntitlementUpdated(): void {
        if (this.session) this.renderAll();
        if (this.helpDialogOpen && this.dialogOpen) {
            this.showHelpDialog(false);
        } else if (this.proDialogOpen && this.dialogOpen) {
            this.showProDialog(this.proReturnAction, false);
        } else if (this.levelPickerOpen && this.dialogOpen) {
            this.showLevelPicker(this.levelPickerUpgraded, this.pickerChapter, false);
        }
        this.preloadInterstitialIfAllowed();
        if (this.adsRemoved) {
            this.hideBannerAd();
        } else if (this.session) {
            this.refreshBannerAd();
        }
    }

    private async syncRemoveAdsEntitlement(): Promise<void> {
        if (!Platform.isBillingSupported() || !this.entitlement) return;
        const result = await Platform.queryRemoveAdsEntitlement();
        if (!this.isValid) return;
        this.applyEntitlementQuery(result);
    }

    private preloadInterstitialIfAllowed(): void {
        if (!Platform.isInterstitialEnabled() || this.adsRemoved) return;
        Platform.preloadInterstitial();
    }

    /** Hide any visible banner (remove_ads, ineligible level, or leaving play). */
    private hideBannerAd(): void {
        this.bannerAllowedThisRound = false;
        Platform.hideBanner();
    }

    /**
     * Roll banner probability once per level start and show/hide accordingly.
     * Levels 1–10 never show; from Lv. 11 a SHOW_CHANCE roll decides for that attempt.
     */
    private refreshBannerAd(): void {
        if (this.adsRemoved || !Platform.isBannerEnabled()) {
            this.hideBannerAd();
            return;
        }
        this.bannerAllowedThisRound = shouldShowBanner(
            this.level,
            this.adsRemoved,
            Platform.isBannerEnabled(),
        );
        if (this.bannerAllowedThisRound) {
            Platform.showBanner();
        } else {
            Platform.hideBanner();
        }
    }

    /** Hint requires a rewarded video unless free level, purchased, or the per-level ad cap is reached. */
    private hintNeedsAd(): boolean {
        if (this.adsRemoved) return false;
        if (this.rewardedUsage.hintCapReached(this.level)) return false;
        return this.usesRewardedAd();
    }

    /** Rescue on the fail dialog requires a rewarded video unless purchased or the per-round cap is reached. */
    private rescueNeedsAd(): boolean {
        if (this.adsRemoved) return false;
        if (this.rewardedUsage.rescueCapReached(this.level)) return false;
        return Platform.isRewardedAdEnabled();
    }

    /** Undo requires a rewarded video unless free level, purchased, free/unlocked credits left, or cap reached. */
    private undoNeedsAd(): boolean {
        if (this.adsRemoved) return false;
        if (!this.usesRewardedAd()) return false;
        return this.rewardedUsage.undoNeedsAd(this.level);
    }

    private async maybeShowInterstitial(trigger: InterstitialTrigger, finishedLevel: number): Promise<void> {
        const adsRemoved = this.adsRemoved;
        if (!this.interstitialPacer.shouldShow(Date.now(), finishedLevel, adsRemoved, Platform.isInterstitialEnabled())) {
            return;
        }
        this.adShowing = true;
        this.renderAll();
        const outcome = await Platform.showInterstitial(trigger);
        if (outcome === 'shown') {
            this.interstitialPacer.noteInterstitialShown(Date.now());
        }
        if (!this.isValid) return;
        this.adShowing = false;
        this.preloadInterstitialIfAllowed();
    }

    private setPurchaseFeedback(text: string): void {
        this.purchaseFeedback = text;
        this.showTransientTip(text, 2.5);
        if (this.helpDialogOpen && this.dialogOpen) {
            this.showHelpDialog(false);
        } else if (this.proDialogOpen && this.dialogOpen) {
            this.showProDialog(this.proReturnAction, false);
        }
    }

    private async purchaseRemoveAds(): Promise<void> {
        if (this.purchaseBusy || this.adsRemoved) return;
        this.purchaseBusy = true;
        this.purchaseFeedback = '';
        Platform.haptic('light');
        const result = await Platform.purchaseRemoveAds();
        this.purchaseBusy = false;
        if (!this.isValid) return;
        if (result.owned || result.status === 'purchased' || result.status === 'already_owned') {
            this.entitlement?.markOwned();
            Platform.logEvent('iap_remove_ads_purchased', { status: result.status });
            this.onEntitlementUpdated();
            this.setPurchaseFeedback(this.t.tipPurchaseSuccess);
            return;
        }
        Platform.logEvent('iap_remove_ads_purchase_failed', { status: result.status });
        const tip =
            result.status === 'cancelled'
                ? this.t.tipPurchaseCancelled
                : result.status === 'pending'
                  ? this.t.tipPurchasePending
                  : result.status === 'unavailable'
                    ? this.t.tipStoreUnavailable
                    : this.t.tipPurchaseFailed;
        this.setPurchaseFeedback(tip);
    }

    private async restoreRemoveAds(): Promise<void> {
        if (this.purchaseBusy) return;
        this.purchaseBusy = true;
        this.purchaseFeedback = '';
        Platform.haptic('light');
        const result = await Platform.restorePurchases();
        this.purchaseBusy = false;
        if (!this.isValid) return;
        if (result.owned || result.status === 'restored') {
            this.entitlement?.markOwned();
            Platform.logEvent('iap_restore_result', { owned: 1 });
            this.onEntitlementUpdated();
            this.setPurchaseFeedback(this.t.tipPurchaseRestored);
            return;
        }
        Platform.logEvent('iap_restore_result', { owned: 0 });
        if (result.status === 'not_owned') {
            // An online restore that finds nothing means the purchase is not owned.
            this.applyEntitlementQuery({ owned: false, online: true });
            this.setPurchaseFeedback(this.t.tipNothingToRestore);
        } else {
            this.setPurchaseFeedback(this.t.tipStoreUnavailable);
        }
    }

    private onKeyDown(e: EventKeyboard): void {
        if (e.keyCode !== KeyCode.MOBILE_BACK && e.keyCode !== KeyCode.ESCAPE) return;
        if (this.autoPlaying) {
            this.stopAutoPlay();
            return;
        }
        if (this.busy || this.adShowing) return;
        if (this.dialogOpen) {
            const ret = this.proDialogOpen ? this.proReturnAction : null;
            this.closeDialog();
            if (ret) ret();
            else if (this.session.status === 'won') this.continueAfterWin();
            else if (this.session.status === 'lost') this.undoMove();
            return;
        }
        if (!Platform.capabilities.exitOnBack) return;
        if (this.backExitArmed) {
            game.end();
        } else {
            this.backExitArmed = true;
            this.showTransientTip(this.t.backExitToast, 2.0);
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
        this.buildRack();
        this.buildBoard();
        this.buildToolbar();

        // Contextual / transient tip text (CSS y = 766); hidden when idle.
        const tipPos = cssToCocos(210, 766);
        this.tipLabel = createLabel('TipLabel', this.gameContainer, {
            text: '',
            size: 28,
            color: '#326655',
            shrink: true,
            bold: true,
            w: 790,
            h: 44,
            x: tipPos.x,
            y: tipPos.y,
        }).label;
        this.tipLabel.node.active = false;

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
            if (!this.busy && !this.adShowing && !this.autoPlaying && !this.dialogOpen) this.showHelpDialog();
        });

        const logoPos = cssToCocos(210, 44);
        const logoKey = this.lang === 'en' ? 'logo_en' : 'logo';
        this.logoSprite = createSprite(
            'Logo',
            this.header,
            this.assets.get(logoKey) ?? this.assets.get('logo'),
            432,
            144,
            56,
            logoPos.y,
        ).sprite;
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
            Platform.haptic('light');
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
            w: 198,
            h: 66,
            r: 33,
            fill: '#ff6748',
            insetBottom: '#de4933',
            insetBottomH: 6,
            topHighlight: '#ffa27a',
        });
        this.levelLabel = createLabel('LevelText', pill, {
            text: this.t.levelPill(1), size: 34, color: '#ffffff', x: -14, w: 142, h: 50,
            shrink: true, outlineColor: '#cb4026', outlineWidth: 2,
        }).label;
        createSprite('ChooseLevel', pill, this.assets.get('icon_arrow'), 26, 26, 64, 0)
            .node.setRotationFromEuler(0, 0, -90);
        this.bindPress(pill, () => {
            if (!this.busy && !this.adShowing && !this.autoPlaying && !this.dialogOpen) this.showLevelPicker();
        });

        // "Clear Tray" / "清空果盘" label
        this.goalLabel = createLabel('GoalLabel', row, {
            text: this.t.clearTray,
            size: 29,
            color: '#713621',
            w: 148,
            h: 50,
            x: -98,
            shrink: true,
        }).label;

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
        const boardPos = cssToCocos(210, 472.5);
        const boardNode = createUINode('Board', this.gameContainer, 800, 800, boardPos.x, boardPos.y);
        const tray = this.assets.get('tray');
        if (tray) {
            createSprite('WoodTray', boardNode, tray, 832, 848, 0, -8);
        } else {
            drawPanel(boardNode, { w: 800, h: 800, r: 86, fill: '#ffcc84' });
        }
        const cutoutNode = createUINode('TrayCutouts', boardNode, 672, 672);
        this.trayCutoutG = cutoutNode.addComponent(Graphics);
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
            const ref: CellRef = {
                node: cellNode,
                bg,
                fruitNode,
                fruitSprite,
                isAlt,
                lit: false,
                stopperLit: false,
                kind: 'empty',
            };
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
                blocked: false,
                hot: false,
                move: m,
            };
            arrowNode.on(Node.EventType.TOUCH_END, () => {
                if (this.busy || this.adShowing || this.autoPlaying || this.dialogOpen) return;
                if (arrowRef.blocked) {
                    const stopper = getLineStopperIndex(this.board, m);
                    if (stopper >= 0) this.animateObstacleBonk(stopper);
                    this.audio.playBonk();
                    Platform.haptic('error');
                    this.showTransientTip(this.t.tipBlocked, 1.8);
                    return;
                }
                if (!arrowRef.disabled) {
                    this.playMove(m);
                }
            });
            this.arrows.push(arrowRef);
        }
    }

    /** Draw seamless carved wooden deck inlays for shaped-tray void ('_') cells. */
    private renderTrayCutouts(): void {
        const init = this.session.initialBoard;
        if (init === this.lastCutoutBoard) return;
        this.lastCutoutBoard = init;
        const g = this.trayCutoutG;
        g.clear();

        let hasVoid = false;
        for (let i = 0; i < TOTAL_CELLS; i++) {
            if (isVoidCell(init[i])) {
                hasVoid = true;
                break;
            }
        }
        if (!hasVoid) return;

        const isWood = (r: number, c: number): boolean => {
            if (r < 0 || r > 5 || c < 0 || c > 5) return true;
            return isVoidCell(init[r * 6 + c]);
        };

        // Pass 1: Soft shadow cast downward onto playable cream well below a cutout
        g.fillColor = hex('#d2894a44');
        for (let r = 0; r < 6; r++) {
            for (let c = 0; c < 6; c++) {
                if (!isVoidCell(init[r * 6 + c])) continue;
                const x = -280 + c * 112;
                const y = 280 - r * 112;
                if (!isWood(r + 1, c)) {
                    g.roundRect(x - 55, y - 66, 110, 16, 8);
                    g.fill();
                }
            }
        }

        // Pass 2: Raised wooden deck body seamlessly joining the outer tray rim
        for (let r = 0; r < 6; r++) {
            for (let c = 0; c < 6; c++) {
                if (!isVoidCell(init[r * 6 + c])) continue;
                const x = -280 + c * 112;
                const y = 280 - r * 112;
                const padL = c === 0 ? 12 : isWood(r, c - 1) ? 2 : 0;
                const padR = c === 5 ? 12 : isWood(r, c + 1) ? 2 : 0;
                const padT = r === 0 ? 12 : isWood(r - 1, c) ? 2 : 0;
                const padB = r === 5 ? 12 : isWood(r + 1, c) ? 2 : 0;
                const x0 = x - 56 - padL;
                const y0 = y - 56 - padB;
                const w = 112 + padL + padR;
                const h = 112 + padT + padB;

                g.fillColor = hex('#ffc983');
                g.rect(x0, y0, w, h);
                g.fill();

                // Subtle warm wood grain & carved corner detail
                g.strokeColor = hex('#d9843e2c');
                g.lineWidth = 3;
                g.moveTo(x - 36, y + 18);
                g.quadraticCurveTo(x, y + 26, x + 36, y + 16);
                g.stroke();
                g.strokeColor = hex('#fff4bd66');
                g.moveTo(x - 30, y - 16);
                g.quadraticCurveTo(x + 4, y - 10, x + 32, y - 18);
                g.stroke();

                // 3D beveled lip on exposed bottom edge facing playable cells
                if (!isWood(r + 1, c)) {
                    g.fillColor = hex('#e79552');
                    g.rect(x - 56, y - 56, 112, 10);
                    g.fill();
                }
                // Warm top highlight on exposed top edge
                if (!isWood(r - 1, c)) {
                    g.fillColor = hex('#ffefb3');
                    g.rect(x - 56, y + 50, 112, 6);
                    g.fill();
                }
            }
        }

        // Pass 3: Crisp wood border stroke ONLY along edges bordering playable cells
        g.strokeColor = hex('#cf7e41');
        g.lineWidth = 4;
        for (let r = 0; r < 6; r++) {
            for (let c = 0; c < 6; c++) {
                if (!isVoidCell(init[r * 6 + c])) continue;
                const x = -280 + c * 112;
                const y = 280 - r * 112;
                if (!isWood(r - 1, c)) {
                    g.moveTo(x - 56, y + 56);
                    g.lineTo(x + 56, y + 56);
                }
                if (!isWood(r + 1, c)) {
                    g.moveTo(x - 56, y - 56);
                    g.lineTo(x + 56, y - 56);
                }
                if (!isWood(r, c - 1)) {
                    g.moveTo(x - 56, y - 56);
                    g.lineTo(x - 56, y + 56);
                }
                if (!isWood(r, c + 1)) {
                    g.moveTo(x + 56, y - 56);
                    g.lineTo(x + 56, y + 56);
                }
            }
        }
        g.stroke();
    }

    private drawCellBg(cell: CellRef): void {
        const g = cell.bg;
        g.clear();
        if (cell.kind === 'void') return;

        if (cell.kind === 'obstacle') {
            if (cell.stopperLit) {
                g.fillColor = hex('#ff6836');
                g.roundRect(-55, -55, 110, 110, 24);
                g.fill();
                g.fillColor = hex('#ffd384');
                g.roundRect(-49, -49, 98, 98, 20);
                g.fill();
            } else if (cell.isAlt) {
                g.fillColor = hex('#ffdda87d');
                g.roundRect(-55, -55, 110, 110, 24);
                g.fill();
            }
            g.fillColor = hex('#5e290e30');
            g.ellipse(0, -40, 38, 10);
            g.fill();
            return;
        }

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

    private drawArrowBlockedBadge(arr: ArrowRef): void {
        const g = arr.bg;
        g.clear();
        if (!arr.blocked || arr.hot) return;
        g.fillColor = hex('#e8c18b88');
        g.circle(0, 0, 26);
        g.fill();
        g.strokeColor = hex('#a64829');
        g.lineWidth = 4;
        g.moveTo(-14, -14);
        g.lineTo(14, 14);
        g.stroke();
    }

    private buildRack(): void {
        const pos = cssToCocos(210, 197.5);
        const rack = createUINode('Rack', this.gameContainer, 800, 218, pos.x, pos.y);
        drawPanel(rack, {
            w: 800, h: 218, r: 52, fill: '#fffdf0', border: '#cd8248', borderWidth: 5,
            bottomShadow: '#b97343', bottomShadowH: 8, dropShadow: '#45846742', dropShadowY: 15,
            insetBottom: '#ffdf9f', insetBottomH: 10,
        });

        createSprite('SkewerIcon', rack, this.assets.get('skewer'), 64, 64, -332, 62);
        this.rackTitleLabel = createLabel('RackTitle', rack, {
            text: this.t.skewer, size: 32, w: 112, h: 46, x: -242, y: 62, shrink: true,
        }).label;

        this.feedbackLabel = createLabel('Feedback', rack, {
            text: this.t.feedbackNormal,
            size: 27,
            color: '#93532c',
            w: 386,
            h: 44,
            x: 16,
            y: 62,
            shrink: true,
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
        this.stickTipNode = createUINode('StickTip', stickArea, 0, 0, 374, 0);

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
            ['SelectLevelBtn', this.t.btnLevels, 'icon_grid', () => this.showLevelPicker()],
            ['UndoBtn', this.t.btnUndo, 'icon_undo', () => this.undoMove()],
            ['ResetBtn', this.t.btnReset, 'icon_reset', () => this.restartCurrentLevel()],
            ['HintBtn', this.t.btnHint, 'icon_hint', () => this.onHintPressed()],
        ];

        const refs: ToolBtnRef[] = [];
        for (const [id, labelText, icon, action] of defs) {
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
            createSprite('Icon', btn, this.assets.get(icon), 48, 48, -50, 2);
            const textLabel = createLabel('Text', btn, {
                text: labelText,
                size: 32,
                color: '#713621',
                w: 112,
                h: 50,
                x: 24,
                y: 2,
                shrink: true,
            }).label;
            if (hint) {
                this.hintTextLabel = textLabel;
                this.hintAdIcon = createSprite(
                    'RewardedVideoIcon',
                    btn,
                    this.assets.get('icon_video_warm'),
                    34,
                    34,
                    61,
                    2,
                ).node;
                this.hintAdIcon.active = false;
            } else if (id === 'UndoBtn') {
                this.undoTextLabel = textLabel;
                this.undoAdIcon = createSprite(
                    'RewardedVideoIcon',
                    btn,
                    this.assets.get('icon_video_warm'),
                    34,
                    34,
                    61,
                    2,
                ).node;
                this.undoAdIcon.active = false;
            }
            const ref: ToolBtnRef = { node: btn, label: textLabel, opacity, disabled: false };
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
        const safe = Platform.getSafeAreaRect();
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

    private applyLanguage(nextLang: Lang): void {
        if (this.lang === nextLang) return;
        this.lang = nextLang;
        this.saves.setLanguage(nextLang);
        Platform.logEvent('language_changed', { lang: nextLang });

        const logoKey = this.lang === 'en' ? 'logo_en' : 'logo';
        const logoSf = this.assets.get(logoKey) ?? this.assets.get('logo');
        if (logoSf) this.logoSprite.spriteFrame = logoSf;

        this.goalLabel.string = this.t.clearTray;
        this.rackTitleLabel.string = this.t.skewer;
        this.selectBtn.label.string = this.t.btnLevels;
        this.undoBtn.label.string = this.t.btnUndo;
        this.resetBtn.label.string = this.t.btnReset;
        this.hintBtn.label.string = this.t.btnHint;
        this.renderAll();
    }

    private restartCurrentLevel(): void {
        Platform.logEvent('level_retry', {
            level: this.level + 1,
            from_status: this.session.status,
            moves_before: this.session.steps,
        });
        this.startLevel(this.level);
    }

    private startLevel(levelIdx: number): void {
        const isReset = levelIdx === this.level;
        const next = isReset ? new GameSession(levelIdx) : this.saves.sessionForLevel(levelIdx, this.allLevelsUnlocked);
        if (!next) return;
        this.stopAutoPlay();
        this.session = next;
        this.rewardedUsage.startRound(levelIdx);
        this.saves.commit(this.session);
        Platform.logEvent('level_start', {
            level: this.session.level + 1,
            resumed: !isReset && this.session.steps > 0 ? 1 : 0,
            lang: this.lang,
        });
        this.debugOpeningFilter = -1;
        this.debugPage = 0;
        this.updateGuide();
        this.renderAll();
        this.refreshBannerAd();
        if (this.debugMode) this.scheduleDebugAnalysis();
    }

    private undoMove(): void {
        if (this.busy || this.adShowing || this.autoPlaying || this.session.steps === 0) return;
        if (this.undoNeedsAd()) {
            Platform.haptic('light');
            this.showUndoConfirmDialog(this.session.status === 'lost');
            return;
        }
        this.performUndo(false);
    }

    private performUndo(viaAd: boolean): void {
        if (this.busy || this.adShowing || this.autoPlaying || !this.session.undo()) return;
        if (!viaAd && !this.adsRemoved && this.usesRewardedAd()) {
            this.rewardedUsage.consumeUndo(this.level);
        }
        this.saves.commit(this.session);
        Platform.logEvent('move_undo', {
            level: this.level + 1,
            step_after: this.session.steps,
            via_ad: viaAd ? 1 : 0,
        });
        this.audio.playUndo();
        Platform.haptic('light');
        this.updateGuide();
        this.renderAll();
    }

    private async showRewardedUndo(fromLoss: boolean): Promise<void> {
        this.adShowing = true;
        this.renderAll();
        this.setTip(this.t.tipAdLoading);
        const outcome = await Platform.showRewardedAd('undo');
        if (!this.isValid) return;
        this.adShowing = false;
        this.renderAll();

        if (rewardedOutcomeGrants(outcome)) {
            if (outcome === 'rewarded') {
                this.rewardedUsage.grantAdUndos(this.level, true);
                this.interstitialPacer.noteRewardedCompleted(Date.now());
            } else {
                this.rewardedUsage.grantAdUndos(this.level, false);
                Platform.logEvent('ad_rewarded_fallback_grant', { placement: 'undo', level: this.level + 1 });
            }
            // Consume 1 credit immediately for the undo the player just requested.
            this.rewardedUsage.consumeUndo(this.level);
            this.performUndo(true);
            this.showTransientTip(
                outcome === 'unavailable'
                    ? this.t.tipAdFallbackGranted
                    : this.t.tipUndoUnlocked(APP_CONFIG.REWARDED.UNDOS_PER_AD),
                2.2,
            );
        } else if (outcome === 'dismissed') {
            this.showTransientTip(this.t.tipAdDismissed, 2.5);
            Platform.haptic('error');
            if (fromLoss && this.session.status === 'lost') this.showLossDialog();
        } else {
            this.showTransientTip(this.t.tipAdUnavailable, 2.5);
            Platform.haptic('error');
            if (fromLoss && this.session.status === 'lost') this.showLossDialog();
        }
    }

    // Fade guidance from a complete demonstration to one suggested opening.
    private updateGuide(): void {
        const guided = this.level === 0 || (this.level === 1 && this.session.steps === 0);
        this.guide = guided && this.session.status === 'playing' ? this.session.hint() : -1;
    }

    private usesRewardedAd(): boolean {
        return shouldUseRewardedAdForHint(this.level, Platform.isRewardedAdEnabled());
    }

    private onHintPressed(): void {
        if (this.busy || this.adShowing || this.autoPlaying || this.dialogOpen) return;
        if (!this.hintNeedsAd()) {
            this.revealHint(false);
            return;
        }
        Platform.haptic('light');
        this.showHintConfirmDialog();
    }

    private setTip(text: string): void {
        this.tipTimerToken++;
        this.tipLabel.string = text;
        this.tipLabel.node.active = text.length > 0;
    }

    private showTransientTip(text: string, duration = 2.2): void {
        this.setTip(text);
        const token = this.tipTimerToken;
        this.scheduleOnce(() => {
            if (this.isValid && token === this.tipTimerToken) {
                this.setTip('');
            }
        }, duration);
    }

    private async showRewardedHint(): Promise<void> {
        this.adShowing = true;
        this.renderAll();
        this.setTip(this.t.tipAdLoading);
        const outcome = await Platform.showRewardedAd('hint');
        if (!this.isValid) return;
        this.adShowing = false;
        this.renderAll();

        if (rewardedOutcomeGrants(outcome)) {
            if (outcome === 'rewarded') {
                this.rewardedUsage.noteAdHint(this.level);
                this.interstitialPacer.noteRewardedCompleted(Date.now());
            } else {
                // Ad unavailable / failed to load / offline: grant the hint anyway.
                Platform.logEvent('ad_rewarded_fallback_grant', { placement: 'hint', level: this.level + 1 });
            }
            this.revealHint(true);
            if (outcome === 'unavailable') this.showTransientTip(this.t.tipAdFallbackGranted, 2.2);
        } else if (outcome === 'dismissed') {
            this.showTransientTip(this.t.tipAdDismissed, 2.5);
            Platform.haptic('error');
        } else {
            this.showTransientTip(this.t.tipAdUnavailable, 2.5);
            Platform.haptic('error');
        }
    }

    private revealHint(viaAd: boolean): void {
        const directMove = this.session.hint();
        if (directMove >= 0) {
            this.guide = directMove;
            this.highlightMove(this.guide);
            this.setTip('');
            this.audio.playHint();
            Platform.haptic('light');
            Platform.logEvent('hint_used', {
                level: this.level + 1,
                via_ad: viaAd ? 1 : 0,
                rescued: 0,
            });
            return;
        }

        // If the player watched a rewarded ad from a dead-end state, automatically rewind to the latest solvable state.
        if (viaAd) {
            const rescued = this.session.rescue();
            if (rescued) {
                this.saves.commit(this.session);
                this.guide = rescued.nextMove;
                this.renderAll();
                this.highlightMove(this.guide);
                this.showTransientTip(this.t.tipRescued, 2.4);
                this.audio.playHint();
                Platform.haptic('success');
                Platform.logEvent('hint_used', {
                    level: this.level + 1,
                    via_ad: 1,
                    rescued: 1,
                    steps_rewound: rescued.stepsRewound,
                });
                return;
            }
        }

        this.guide = -1;
        this.highlightMove(-1);
        this.showTransientTip(this.t.tipHintDeadEnd, 2.8);
        Platform.haptic('error');
    }

    private async onRescuePressed(): Promise<void> {
        if (this.busy || this.adShowing || this.autoPlaying) return;
        if (!this.rescueNeedsAd()) {
            // Purchased remove_ads or per-round ad cap reached: rescue directly.
            this.applyRescue(false, false);
            return;
        }
        this.adShowing = true;
        this.renderAll();
        this.setTip(this.t.tipAdLoading);
        const outcome = await Platform.showRewardedAd('rescue');
        if (!this.isValid) return;
        this.adShowing = false;

        if (rewardedOutcomeGrants(outcome)) {
            if (outcome === 'rewarded') {
                this.rewardedUsage.noteAdRescue(this.level);
                this.interstitialPacer.noteRewardedCompleted(Date.now());
            } else {
                // Ad unavailable / failed to load / offline: grant the rescue anyway.
                Platform.logEvent('ad_rewarded_fallback_grant', { placement: 'rescue', level: this.level + 1 });
            }
            if (this.applyRescue(true, outcome === 'unavailable')) return;
            return;
        }

        this.renderAll();
        if (outcome === 'dismissed') {
            this.showTransientTip(this.t.tipAdDismissed, 2.5);
        } else {
            this.showTransientTip(this.t.tipAdUnavailable, 2.5);
        }
        Platform.haptic('error');
        if (this.session.status === 'lost') {
            this.showLossDialog();
        }
    }

    /** Perform the rescue rewind. Returns true when a rescue was applied. */
    private applyRescue(viaAd: boolean, fallback: boolean): boolean {
        const rescued = this.session.rescue();
        if (rescued) {
            this.saves.commit(this.session);
            this.guide = rescued.nextMove;
            this.renderAll();
            this.highlightMove(this.guide);
            this.showTransientTip(fallback ? this.t.tipAdFallbackGranted : this.t.tipRescued, 2.4);
            this.audio.playHint();
            Platform.haptic('success');
            Platform.logEvent('rescue_used', {
                level: this.level + 1,
                via_ad: viaAd && !fallback ? 1 : 0,
                steps_rewound: rescued.stepsRewound,
            });
            return true;
        }
        this.renderAll();
        this.showTransientTip(this.t.tipHintDeadEnd, 2.5);
        if (this.session.status === 'lost') this.showLossDialog();
        return false;
    }

    private renderAll(): void {
        this.levelLabel.string = this.t.levelPill(this.level + 1);
        this.renderTrayCutouts();

        for (let i = 0; i < TOTAL_CELLS; i++) {
            const ch = this.board[i];
            const cell = this.cells[i];
            const kind: CellRef['kind'] = isVoidCell(ch)
                ? 'void'
                : isObstacleCell(ch)
                  ? 'obstacle'
                  : isFruitCell(ch)
                    ? 'fruit'
                    : 'empty';
            const showSprite = kind === 'fruit' || kind === 'obstacle';
            const changed =
                cell.kind !== kind ||
                cell.fruitNode.active !== showSprite ||
                cell.stopperLit;

            cell.kind = kind;
            cell.stopperLit = false;
            cell.fruitNode.active = showSprite;
            if (kind === 'obstacle') {
                cell.fruitSprite.spriteFrame = this.assets.get('obstacle');
                cell.fruitNode.setScale(1, 1, 1);
                cell.fruitNode.angle = 0;
            } else if (kind === 'fruit') {
                cell.fruitSprite.spriteFrame = this.assets.get(ch);
                cell.fruitNode.setScale(1, 1, 1);
                cell.fruitNode.angle = 0;
            }
            if (changed) {
                this.drawCellBg(cell);
            }
        }

        this.renderRack();

        for (let m = 0; m < TOTAL_MOVES; m++) {
            const arr = this.arrows[m];
            arr.disabled = getLineIndices(this.board, m).length === 0;
            arr.blocked = isMoveBlockedAtEntry(this.board, m);
            arr.opacity.opacity = arr.disabled ? (arr.blocked ? 155 : 60) : 255;
            if (!arr.hot) {
                arr.icon.color = hex(arr.blocked ? '#9c4b2e' : '#b55d2c');
                this.drawArrowBlockedBadge(arr);
            }
        }

        const locked = this.busy || this.adShowing || this.autoPlaying;
        this.setToolDisabled(this.selectBtn, locked);
        this.setToolDisabled(this.undoBtn, this.session.steps === 0 || locked);
        this.setToolDisabled(this.resetBtn, locked);
        this.setToolDisabled(this.hintBtn, locked);
        const hintNeedsAd = this.hintNeedsAd();
        this.hintAdIcon.active = hintNeedsAd;
        this.hintTextLabel.node.setPosition(hintNeedsAd ? -1 : 24, 2, 0);
        this.hintTextLabel.node.getComponent(UITransform)?.setContentSize(hintNeedsAd ? 84 : 112, 50);
        const hintIcon = this.hintBtn.node.getChildByName('Icon');
        if (hintIcon) hintIcon.setPosition(hintNeedsAd ? -61 : -50, 2, 0);
        if (hintNeedsAd) this.hintAdIcon.setPosition(61, 2, 0);

        const undoNeedsAd = this.session.steps > 0 && this.undoNeedsAd();
        this.undoAdIcon.active = undoNeedsAd;
        this.undoTextLabel.node.setPosition(undoNeedsAd ? -1 : 24, 2, 0);
        this.undoTextLabel.node.getComponent(UITransform)?.setContentSize(undoNeedsAd ? 84 : 112, 50);
        const undoIcon = this.undoBtn.node.getChildByName('Icon');
        if (undoIcon) undoIcon.setPosition(undoNeedsAd ? -61 : -50, 2, 0);
        if (undoNeedsAd) this.undoAdIcon.setPosition(61, 2, 0);

        const minSteps = getLevelMinSteps(this.level);
        if (this.level === 0 && this.session.steps === 0) {
            this.feedbackLabel.string = this.t.feedbackNormal;
        } else {
            this.feedbackLabel.string = this.t.feedbackStepsTarget(this.session.steps, minSteps);
        }
        if (!this.autoPlaying && !this.adShowing) {
            let tip = '';
            if (this.session.steps === 0) {
                tip = getLevelTip(this.level, this.lang);
            } else if (this.level === 0 && this.guide < 0 && !this.busy && this.session.status === 'playing') {
                tip = this.t.tipHintDeadEnd;
            }
            this.setTip(tip);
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
                slot.fruitNode.setPosition(0, 0, 0);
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
        const total = this.session ? this.session.totalFruits : TOTAL_CELLS;
        const cleared = clearedCount(board, stack, total);
        this.scoreLabel.string = `${cleared} / ${total}`;
        const fillW = total > 0 ? Math.round((cleared / total) * this.barMaxW) : 0;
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
        const stopperIdx = move >= 0 && indices.length > 0 ? getLineStopperIndex(this.board, move) : -1;

        for (let i = 0; i < TOTAL_CELLS; i++) {
            const cell = this.cells[i];
            const shouldLit = litSet.has(i);
            const shouldStopLit = i === stopperIdx;
            if (cell.lit !== shouldLit || cell.stopperLit !== shouldStopLit) {
                const prevLit = cell.lit;
                cell.lit = shouldLit;
                cell.stopperLit = shouldStopLit;
                this.drawCellBg(cell);
                if (prevLit !== shouldLit) {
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
                    arr.icon.color = hex(arr.blocked ? '#9c4b2e' : '#b55d2c');
                    this.drawArrowBlockedBadge(arr);
                }
            }
        }
    }

    private async playMove(move: number, fromAutoPlay = false): Promise<void> {
        if (this.busy || this.adShowing || this.dialogOpen || (this.autoPlaying && !fromAutoPlay)) return;
        if (this.session.status !== 'playing' || !getLineIndices(this.board, move).length) return;

        const stopperIdx = getLineStopperIndex(this.board, move);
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
            Platform.haptic('light');
            await this.animateFly(idx, fruit, before.length);
            if (!this.isValid) return;

            const occupied = before + fruit;
            this.audio.playSkewer(before.length);
            this.renderRack(board, occupied);
            this.animateSkewerImpact(before.length, fruit);

            // Unlight cleared cell immediately
            const cell = this.cells[idx];
            cell.lit = false;
            cell.kind = 'empty';
            this.drawCellBg(cell);

            if (stack.length < occupied.length) {
                await this.waitSec(0.065);
                if (!this.isValid) return;
                combo++;
                this.audio.playPop(combo);
                Platform.haptic(combo > 1 ? 'heavy' : 'medium');
                this.animatePop(combo, occupied.length);
                await this.waitSec(0.19);
                if (!this.isValid) return;
                this.renderRack(board, stack);
            }
        }

        if (stopperIdx >= 0 && this.session.status === 'playing') {
            this.animateObstacleBonk(stopperIdx);
            this.audio.playBonk();
            Platform.haptic('light');
            await this.waitSec(0.12);
            if (!this.isValid) return;
        }

        if (this.session.status === 'lost') {
            await this.waitSec(0.18);
            if (!this.isValid) return;
        } else if (this.session.status === 'won') {
            await this.waitSec(0.08);
            if (!this.isValid) return;
        }

        this.finishMove();
    }

    private finishMove(): void {
        this.busy = false;
        if (!this.autoPlaying) {
            this.updateGuide();
        }
        this.renderAll();

        if (this.session.status === 'lost') {
            this.autoPlaying = false;
            this.updateDebugBar();
            this.audio.playFail();
            Platform.haptic('error');
            Platform.logEvent('level_fail', {
                level: this.level + 1,
                moves: this.session.steps,
                remaining_fruits: remainingCount(this.board),
                stack_count: this.stack.length,
            });
            this.showLossDialog();
        } else if (this.session.status === 'won') {
            this.autoPlaying = false;
            this.updateDebugBar();
            this.audio.playWin();
            Platform.haptic('success');
            const minSteps = getLevelMinSteps(this.level);
            const best = this.saves.data.bestMoves[this.level] ?? this.session.steps;
            const stars = getLevelStars(this.level, this.session.steps);
            const last = this.level === LEVEL_COUNT - 1;
            Platform.logEvent('level_complete', {
                level: this.level + 1,
                moves: this.session.steps,
                best_moves: best,
                min_steps: minSteps,
                stars,
            });
            this.interstitialPacer.noteLevelWon();
            this.showWinDialog({
                title: last ? this.t.winTitleLast : this.t.winTitle,
                message: this.t.winMessage(this.level + 1, this.session.steps, best),
                stars,
                minSteps,
                buttons: [
                    { label: this.t.winReplay, primary: false, onClick: () => void this.afterRoundEnd('win_replay') },
                    {
                        label: last ? this.t.winSelectLevel : this.t.winNext,
                        primary: true,
                        onClick: () => void this.afterRoundEnd('win_next'),
                    },
                ],
            });
        }
    }

    // ==================== ANIMATIONS ====================

    private worldToFx(target: Node): Vec3 {
        const fxTf = this.fxLayer.getComponent(UITransform)!;
        const worldPos = target.getWorldPosition();
        return fxTf.convertToNodeSpaceAR(worldPos);
    }

    private spawnJuiceBurst(
        center: Vec3,
        fruit: FruitCode,
        count: number,
        baseAngle: number,
        minDist: number,
        distJitter: number,
        baseSize: number,
        duration: number,
    ): void {
        const dotSf = this.assets.get('dot');
        if (!dotSf) return;
        const color = FRUIT_JUICE_COLORS[fruit] ?? '#ff9c1a';
        for (let j = 0; j < count; j++) {
            const angle = baseAngle + (j * Math.PI * 2) / count;
            const dist = minDist + (j % 2) * distJitter;
            const size = j % 2 === 0 ? baseSize : Math.max(8, baseSize - 4);
            const { node: drop } = createSprite('JuiceDrop', this.fxLayer, dotSf, size, size, center.x, center.y, color);
            const op = drop.addComponent(UIOpacity);
            drop.setScale(0.7, 0.7, 1);
            tween(drop)
                .to(
                    duration,
                    {
                        position: new Vec3(center.x + Math.cos(angle) * dist, center.y + Math.sin(angle) * dist, 0),
                        scale: new Vec3(0.35, 0.35, 1),
                    },
                    { easing: 'quadOut' },
                )
                .call(() => drop.destroy())
                .start();
            tween(op).to(duration, { opacity: 0 }).start();
        }
    }

    private animateFly(cellIdx: number, fruit: FruitCode, slotIdx: number): Promise<void> {
        const cell = this.cells[cellIdx];
        const slot = this.slots[slotIdx];
        const p0 = this.worldToFx(cell.node);
        const entry = this.worldToFx(this.stickTipNode);
        const target = this.worldToFx(slot.node);
        // Curve up and slightly past the right sharp tip so the fruit hooks onto the skewer moving leftward
        const p1 = new Vec3(entry.x + 36, entry.y - 24, 0);

        cell.fruitNode.active = false;
        cell.kind = 'empty';
        this.drawCellBg(cell);
        const { node: flyNode, sprite: flySprite } = createSprite(
            'FlyFruit',
            this.fxLayer,
            this.assets.get(fruit),
            96,
            96,
            p0.x,
            p0.y,
        );

        const flyDur = 0.13;
        const slideDist = Math.max(0, entry.x - target.x);
        const slideDur = 0.055 + (slideDist / 644) * 0.115;

        return new Promise((resolve) => {
            const state = { t: 0, s: 0 };
            tween(state)
                // Phase 1: arc from the board cell onto the right sharp tip of the bamboo stick
                .to(
                    flyDur,
                    { t: 1 },
                    {
                        easing: 'quadIn',
                        onUpdate: () => {
                            if (!flyNode.isValid) return;
                            const t = state.t;
                            const omt = 1 - t;
                            const x = omt * omt * p0.x + 2 * omt * t * p1.x + t * t * entry.x;
                            const y = omt * omt * p0.y + 2 * omt * t * p1.y + t * t * entry.y;
                            const sc = 1 + 0.16 * Math.sin(t * Math.PI);
                            flyNode.setPosition(x, y, 0);
                            flyNode.setScale(sc, sc, 1);
                            flyNode.angle = -10 * Math.sin(t * Math.PI);
                        },
                    },
                )
                // Moment of piercing at the sharp tip
                .call(() => {
                    if (!flyNode.isValid) return;
                    const skeweredSf = this.assets.getSkewered(fruit);
                    if (skeweredSf) flySprite.spriteFrame = skeweredSf;
                    flyNode.setPosition(entry.x, entry.y, 0);
                    flyNode.setScale(1.16, 0.86, 1);
                    flyNode.angle = 0;
                    this.spawnJuiceBurst(entry, fruit, 3, -0.55, 26, 10, 12, 0.2);
                })
                // Phase 2: slide leftward straight along the bamboo skewer into the target slot
                .to(
                    slideDur,
                    { s: 1 },
                    {
                        onUpdate: () => {
                            if (!flyNode.isValid) return;
                            const s = state.s;
                            const p = 0.65 * s + 0.35 * (1 - (1 - s) * (1 - s));
                            const x = entry.x + (target.x - entry.x) * p;
                            flyNode.setPosition(x, target.y, 0);
                            flyNode.setScale(1.16 - 0.12 * s, 0.86 + 0.11 * s, 1);
                            flyNode.angle = 5 * Math.sin(s * Math.PI);
                        },
                    },
                )
                .call(() => {
                    if (flyNode.isValid) flyNode.destroy();
                    resolve();
                })
                .start();
        });
    }

    private animateSkewerImpact(slotIdx: number, fruit: FruitCode): void {
        const slot = this.slots[slotIdx];
        if (!slot) return;
        Tween.stopAllByTarget(slot.fruitNode);
        slot.fruitNode.setPosition(-8, 0, 0);
        slot.fruitNode.setScale(0.78, 1.22, 1);
        slot.fruitNode.angle = 9;
        tween(slot.fruitNode)
            .to(
                0.055,
                { position: new Vec3(4, 0, 0), scale: new Vec3(1.12, 0.91, 1), angle: -5 },
                { easing: 'quadOut' },
            )
            .to(
                0.05,
                { position: new Vec3(-1.5, 0, 0), scale: new Vec3(0.97, 1.03, 1), angle: 2 },
                { easing: 'quadInOut' },
            )
            .to(
                0.045,
                { position: new Vec3(0, 0, 0), scale: new Vec3(1, 1, 1), angle: 0 },
                { easing: 'quadOut' },
            )
            .start();

        // Give the neighbor fruit to the left a subtle sympathetic nudge on impact
        if (slotIdx > 0) {
            const prev = this.slots[slotIdx - 1];
            if (prev && prev.fruitNode.active) {
                Tween.stopAllByTarget(prev.fruitNode);
                prev.fruitNode.setPosition(-5, 0, 0);
                prev.fruitNode.setScale(0.92, 1.08, 1);
                prev.fruitNode.angle = 4;
                tween(prev.fruitNode)
                    .to(
                        0.055,
                        { position: new Vec3(1.5, 0, 0), scale: new Vec3(1.03, 0.97, 1), angle: -1.5 },
                        { easing: 'quadOut' },
                    )
                    .to(
                        0.055,
                        { position: new Vec3(0, 0, 0), scale: new Vec3(1, 1, 1), angle: 0 },
                        { easing: 'quadOut' },
                    )
                    .start();
            }
        }

        const center = this.worldToFx(slot.node);
        const baseAngle = slotIdx % 2 === 0 ? 0.35 : 0.7;
        this.spawnJuiceBurst(center, fruit, 5, baseAngle, 46, 14, 15, 0.26);
    }

    private animateObstacleBonk(cellIdx: number): void {
        const cell = this.cells[cellIdx];
        if (!cell || cell.kind !== 'obstacle') return;
        Tween.stopAllByTarget(cell.fruitNode);
        cell.fruitNode.setScale(1.14, 0.88, 1);
        cell.fruitNode.angle = -7;
        tween(cell.fruitNode)
            .to(0.055, { scale: new Vec3(0.94, 1.08, 1), angle: 6 }, { easing: 'quadOut' })
            .to(0.055, { scale: new Vec3(1.03, 0.98, 1), angle: -3 }, { easing: 'quadInOut' })
            .to(0.05, { scale: new Vec3(1, 1, 1), angle: 0 }, { easing: 'quadOut' })
            .start();

        const dotSf = this.assets.get('dot');
        if (!dotSf) return;
        const center = this.worldToFx(cell.node);
        for (let j = 0; j < 4; j++) {
            const angle = Math.PI * 0.25 + (j * Math.PI) / 2;
            const { node: chip } = createSprite('WoodChip', this.fxLayer, dotSf, 14, 14, center.x, center.y, '#e39a52');
            const op = chip.addComponent(UIOpacity);
            tween(chip)
                .to(
                    0.24,
                    {
                        position: new Vec3(center.x + Math.cos(angle) * 52, center.y + Math.sin(angle) * 52, 0),
                        scale: new Vec3(0.3, 0.3, 1),
                    },
                    { easing: 'quadOut' },
                )
                .call(() => chip.destroy())
                .start();
            tween(op).to(0.24, { opacity: 0 }).start();
        }
    }

    private animatePop(combo: number, occupied: number): void {
        const popPos = cssToCocos(210, 190);
        const { node: popNode } = createLabel('PopText', this.fxLayer, {
            text: combo > 1 ? this.t.popCombo(combo) : this.t.popThree,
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
            slot.fruitNode.setPosition(0, 0, 0);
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
        if (this.busy || this.adShowing || this.autoPlaying || this.dialogOpen || this.gestureTouchId !== -1) return;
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
        if (e.getID() !== this.gestureTouchId || this.busy || this.adShowing || this.autoPlaying || this.dialogOpen) return;
        const m = this.computeSwipeMove(e.getUILocation());
        this.highlightMove(m);
    }

    private onGridTouchEnd(e: EventTouch): void {
        if (e.getID() !== this.gestureTouchId) return;
        const m = this.computeSwipeMove(e.getUILocation());
        this.gestureTouchId = -1;
        this.gestureStart = null;
        if (this.busy || this.adShowing || this.autoPlaying || this.dialogOpen) return;

        this.highlightMove(this.guide);
        if (m >= 0) {
            if (isMoveBlockedAtEntry(this.board, m)) {
                const stopper = getLineStopperIndex(this.board, m);
                if (stopper >= 0) this.animateObstacleBonk(stopper);
                this.audio.playBonk();
                Platform.haptic('error');
                this.showTransientTip(this.t.tipBlocked, 1.8);
            } else {
                this.playMove(m);
            }
        } else if (this.level < 3) {
            this.showTransientTip(this.t.tipSwipeHint, 2.0);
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
        this.helpDialogOpen = false;
        this.proDialogOpen = false;
        this.levelPickerOpen = false;
        this.proReturnAction = null;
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

    /** After 下一关 / 重玩 on the win dialog or 重来 on the fail dialog: maybe show an interstitial, then start. */
    private async afterRoundEnd(trigger: InterstitialTrigger): Promise<void> {
        if (this.adShowing) return;
        const finishedLevel = this.level;
        await this.maybeShowInterstitial(trigger, finishedLevel);
        if (!this.isValid) return;
        if (trigger === 'win_next') {
            this.continueAfterWin();
        } else {
            this.restartCurrentLevel();
        }
    }

    private continueAfterWin(): void {
        const last = this.level === LEVEL_COUNT - 1;
        this.startLevel(this.saves.data.currentLevel);
        if (last) this.showLevelPicker();
    }

    private showWinDialog(opts: {
        title: string;
        message: string;
        stars: StarRating;
        minSteps: number;
        buttons: Array<{ label: string; primary: boolean; onClick: () => void }>;
    }): void {
        const cardW = 704;
        const cardH = 656;
        this.prepareDialog(cardW, cardH, 66);

        // Top 3-star trophy showcase with staggered pop-in
        const starsY = cardH * 0.5 - 106;
        const starNodes = createStarRow(this.dialogCard, opts.stars, 48, 128, 0, starsY, 18);
        for (const dir of [-1, 1]) {
            createSprite('Glint', this.dialogCard, this.assets.get('spark'), 44, 44, dir * 212, starsY + 26);
            createSprite('Twinkle', this.dialogCard, this.assets.get('spark'), 28, 28, dir * 234, starsY - 18);
        }
        starNodes.forEach((node, idx) => {
            if (idx >= opts.stars) return;
            node.setScale(0.2, 0.2, 1);
            tween(node)
                .delay(0.1 + idx * 0.14)
                .to(0.26, { scale: new Vec3(1.16, 1.16, 1) }, { easing: 'backOut' })
                .to(0.1, { scale: new Vec3(1, 1, 1) })
                .start();
        });

        // Heading
        const headingY = starsY - 110;
        createLabel('Heading', this.dialogCard, {
            text: opts.title,
            size: 48,
            color: '#713621',
            w: cardW - 80,
            h: 64,
            y: headingY,
            shrink: true,
        });

        // Star target badge / praise line
        const starHintY = headingY - 62;
        const starHintText = opts.stars === 3 ? this.t.winStarPerfect : this.t.winStarTarget(opts.minSteps);
        const starPill = createUINode('StarHintPill', this.dialogCard, 480, 46, 0, starHintY);
        drawPanel(starPill, {
            w: 480,
            h: 46,
            r: 23,
            fill: opts.stars === 3 ? '#fff0b3' : '#f7ead0',
            border: opts.stars === 3 ? '#e39c25' : '#d5b382',
            borderWidth: 2,
        });
        createLabel('StarHintText', starPill, {
            text: starHintText,
            size: 24,
            color: opts.stars === 3 ? '#9a540e' : '#85532c',
            w: 452,
            h: 36,
            shrink: true,
        });

        // Body message
        createLabel('Message', this.dialogCard, {
            text: opts.message,
            size: 30,
            color: '#713621',
            bold: false,
            w: cardW - 88,
            h: 112,
            y: starHintY - 94,
            align: Label.HorizontalAlign.CENTER,
            wrap: true,
            lineHeight: 44,
        });

        // Action buttons
        const btnY = -cardH * 0.5 + 86;
        const btnW = opts.buttons.length === 1 ? 560 : 292;
        opts.buttons.forEach((b, idx) => {
            const x = opts.buttons.length === 1 ? 0 : idx === 0 ? -158 : 158;
            const btnNode = createUINode(`Option_${idx}`, this.dialogCard, btnW, 96, x, btnY);
            drawActionButton(btnNode, btnW, b.primary);
            createLabel('Text', btnNode, {
                text: b.label,
                size: 36,
                color: b.primary ? '#ffffff' : '#81411d',
                w: btnW - 28,
                h: 60,
                shrink: true,
            });
            this.bindPress(btnNode, () => {
                this.closeDialog();
                b.onClick();
            });
        });

        this.animateDialog();
    }

    private showLevelPicker(upgraded = false, chapterOverride?: number, animate = true): void {
        this.highlightMove(this.guide);
        if (chapterOverride !== undefined) {
            this.pickerChapter = chapterOverride;
        } else {
            this.pickerChapter = getChapterIndex(this.level);
        }
        this.prepareDialog(744, 860, 56);
        this.levelPickerOpen = true;
        this.levelPickerUpgraded = upgraded;
        const canOfferPro = Platform.isBillingSupported() && !this.allLevelsUnlocked;
        buildLevelPicker({
            card: this.dialogCard,
            assets: this.assets,
            save: this.saves.data,
            lang: this.lang,
            chapter: this.pickerChapter,
            upgraded,
            unlockAll: this.allLevelsUnlocked,
            onOpenPro: canOfferPro
                ? () => {
                      Platform.haptic('light');
                      this.showProDialog(() => this.showLevelPicker(upgraded, this.pickerChapter, false));
                  }
                : undefined,
            bindPress: this.bindPress.bind(this),
            selectLevel: (level) => {
                this.closeDialog();
                if (level !== this.level) {
                    Platform.haptic('light');
                    this.startLevel(level);
                }
            },
            selectChapter: (ch) => {
                Platform.haptic('light');
                this.showLevelPicker(upgraded, ch, false);
            },
            close: () => this.closeDialog(),
        });
        if (animate) this.animateDialog();
    }

    private showHintConfirmDialog(): void {
        const cardW = 704;
        const cardH = 640;
        this.prepareDialog(cardW, cardH, 66);

        const artY = cardH * 0.5 - 90;
        createSprite('Art_0', this.dialogCard, this.assets.get('icon_hint'), 112, 112, 0, artY);
        for (const dir of [-1, 1]) {
            const x = dir * 98;
            createSprite('Glint', this.dialogCard, this.assets.get('spark'), 44, 44, x, artY + 22);
            createSprite('Twinkle', this.dialogCard, this.assets.get('spark'), 26, 26, x + dir * 20, artY - 18);
        }

        const headingY = artY - 98;
        createLabel('Heading', this.dialogCard, {
            text: this.t.hintConfirmTitle,
            size: 48,
            color: '#713621',
            w: cardW - 80,
            h: 64,
            y: headingY,
            shrink: true,
        });

        createLabel('Message', this.dialogCard, {
            text: this.t.hintConfirmMessage,
            size: 30,
            color: '#713621',
            bold: false,
            w: cardW - 84,
            h: 96,
            y: headingY - 96,
            align: Label.HorizontalAlign.CENTER,
            wrap: true,
            lineHeight: 42,
        });

        // Primary watch-ad button with inline light video icon
        const watchBtnW = 596;
        const watchBtnY = -cardH * 0.5 + 196;
        const watchBtn = createUINode('WatchHintAdBtn', this.dialogCard, watchBtnW, 96, 0, watchBtnY);
        drawActionButton(watchBtn, watchBtnW, true);
        const watchText = this.t.hintConfirmWatchAd;
        const watchTextWidth =
            this.lang === 'zh' ? watchText.length * 35 : Math.min(watchBtnW - 110, watchText.length * 19.2);
        const watchIconSize = 44;
        const watchIconGap = 16;
        createLabel('Text', watchBtn, {
            text: watchText,
            size: 35,
            color: '#ffffff',
            w: watchTextWidth + 16,
            h: 60,
            x: (watchIconSize + watchIconGap) * 0.5,
            shrink: true,
        });
        createSprite(
            'RewardedVideoIcon',
            watchBtn,
            this.assets.get('icon_video_light'),
            watchIconSize,
            watchIconSize,
            -(watchTextWidth + watchIconGap) * 0.5,
            0,
        );
        this.bindPress(watchBtn, () => {
            this.closeDialog();
            void this.showRewardedHint();
        });

        // Secondary row: Cancel (+ optional Pro upsell when Play Billing is available)
        const subY = -cardH * 0.5 + 84;
        const showProUpsell = Platform.isBillingSupported() && !this.isPro;
        const subButtons = showProUpsell
            ? [
                  {
                      id: 'GoProHintBtn',
                      label: this.t.settingsProShort,
                      w: 286,
                      x: -155,
                      onClick: () =>
                          this.showProDialog(() => {
                              if (!this.isPro) this.showHintConfirmDialog();
                          }),
                  },
                  {
                      id: 'CancelHintBtn',
                      label: this.t.hintConfirmCancel,
                      w: 286,
                      x: 155,
                      onClick: () => {},
                  },
              ]
            : [
                  {
                      id: 'CancelHintBtn',
                      label: this.t.hintConfirmCancel,
                      w: 596,
                      x: 0,
                      onClick: () => {},
                  },
              ];
        for (const sb of subButtons) {
            const btnNode = createUINode(sb.id, this.dialogCard, sb.w, 88, sb.x, subY);
            drawPanel(btnNode, {
                w: sb.w,
                h: 88,
                r: 40,
                borderWidth: 4,
                fill: '#fff1cb',
                border: '#d09257',
                bottomShadow: '#ba7440',
                bottomShadowH: 6,
                insetBottom: '#ffda95',
                topHighlight: '#fffdf1',
            });
            createLabel('Text', btnNode, {
                text: sb.label,
                size: 32,
                color: '#81411d',
                w: sb.w - 28,
                h: 52,
                shrink: true,
            });
            this.bindPress(btnNode, () => {
                this.closeDialog();
                sb.onClick();
            });
        }

        this.animateDialog();
    }

    private showUndoConfirmDialog(fromLoss = false): void {
        const count = APP_CONFIG.REWARDED.UNDOS_PER_AD;
        const cardW = 704;
        const cardH = 640;
        this.prepareDialog(cardW, cardH, 66);

        const artY = cardH * 0.5 - 90;
        createSprite('Art_0', this.dialogCard, this.assets.get('icon_undo'), 112, 112, 0, artY);
        for (const dir of [-1, 1]) {
            const x = dir * 98;
            createSprite('Glint', this.dialogCard, this.assets.get('spark'), 44, 44, x, artY + 22);
            createSprite('Twinkle', this.dialogCard, this.assets.get('spark'), 26, 26, x + dir * 20, artY - 18);
        }

        const headingY = artY - 98;
        createLabel('Heading', this.dialogCard, {
            text: this.t.undoConfirmTitle,
            size: 48,
            color: '#713621',
            w: cardW - 80,
            h: 64,
            y: headingY,
            shrink: true,
        });

        createLabel('Message', this.dialogCard, {
            text: this.t.undoConfirmMessage(count),
            size: 30,
            color: '#713621',
            bold: false,
            w: cardW - 84,
            h: 96,
            y: headingY - 96,
            align: Label.HorizontalAlign.CENTER,
            wrap: true,
            lineHeight: 42,
        });

        const watchBtnW = 596;
        const watchBtnY = -cardH * 0.5 + 196;
        const watchBtn = createUINode('WatchUndoAdBtn', this.dialogCard, watchBtnW, 96, 0, watchBtnY);
        drawActionButton(watchBtn, watchBtnW, true);
        const watchText = this.t.undoConfirmWatchAd(count);
        const watchTextWidth =
            this.lang === 'zh' ? watchText.length * 32 : Math.min(watchBtnW - 110, watchText.length * 19.2);
        const watchIconSize = 44;
        const watchIconGap = 16;
        createLabel('Text', watchBtn, {
            text: watchText,
            size: 35,
            color: '#ffffff',
            w: watchTextWidth + 16,
            h: 60,
            x: (watchIconSize + watchIconGap) * 0.5,
            shrink: true,
        });
        createSprite(
            'RewardedVideoIcon',
            watchBtn,
            this.assets.get('icon_video_light'),
            watchIconSize,
            watchIconSize,
            -(watchTextWidth + watchIconGap) * 0.5,
            0,
        );
        this.bindPress(watchBtn, () => {
            this.closeDialog();
            void this.showRewardedUndo(fromLoss);
        });

        const subY = -cardH * 0.5 + 84;
        const showProUpsell = Platform.isBillingSupported() && !this.isPro;
        const subButtons = showProUpsell
            ? [
                  {
                      id: 'GoProUndoBtn',
                      label: this.t.settingsProShort,
                      w: 286,
                      x: -155,
                      onClick: () =>
                          this.showProDialog(() => {
                              if (!this.isPro) this.showUndoConfirmDialog(fromLoss);
                              else if (fromLoss && this.session.status === 'lost') this.showLossDialog();
                          }),
                  },
                  {
                      id: 'CancelUndoBtn',
                      label: this.t.hintConfirmCancel,
                      w: 286,
                      x: 155,
                      onClick: () => {
                          if (fromLoss && this.session.status === 'lost') this.showLossDialog();
                      },
                  },
              ]
            : [
                  {
                      id: 'CancelUndoBtn',
                      label: this.t.hintConfirmCancel,
                      w: 596,
                      x: 0,
                      onClick: () => {
                          if (fromLoss && this.session.status === 'lost') this.showLossDialog();
                      },
                  },
              ];
        for (const sb of subButtons) {
            const btnNode = createUINode(sb.id, this.dialogCard, sb.w, 88, sb.x, subY);
            drawPanel(btnNode, {
                w: sb.w,
                h: 88,
                r: 40,
                borderWidth: 4,
                fill: '#fff1cb',
                border: '#d09257',
                bottomShadow: '#ba7440',
                bottomShadowH: 6,
                insetBottom: '#ffda95',
                topHighlight: '#fffdf1',
            });
            createLabel('Text', btnNode, {
                text: sb.label,
                size: 32,
                color: '#81411d',
                w: sb.w - 28,
                h: 52,
                shrink: true,
            });
            this.bindPress(btnNode, () => {
                this.closeDialog();
                sb.onClick();
            });
        }

        this.animateDialog();
    }

    private showLossDialog(): void {
        const title = this.stack.length >= MAX_STACK ? this.t.lossTitleFull : this.t.lossTitleClose;
        const offerRescue = this.level >= APP_CONFIG.FREE_HINT_LEVEL_COUNT && Platform.isRewardedAdEnabled();
        const restartAfterFail = () =>
            APP_CONFIG.INTERSTITIAL.SHOW_ON_FAIL_RESTART
                ? void this.afterRoundEnd('loss_restart')
                : this.restartCurrentLevel();
        if (!offerRescue) {
            this.showDialog(
                title,
                this.t.lossMessageSimple,
                [
                    { label: this.t.lossRestart, primary: false, onClick: restartAfterFail },
                    { label: this.t.lossUndo, primary: true, onClick: () => this.undoMove() },
                ],
                'B',
                false,
                true,
            );
            return;
        }

        const cardW = 704;
        const cardH = 668;
        this.prepareDialog(cardW, cardH, 66);

        const artY = cardH * 0.5 - 94;
        const sf = this.assets.getSkewered('B');
        createSprite('Art_0', this.dialogCard, sf, 120, 120, 0, artY);
        for (const dir of [-1, 1]) {
            const x = dir * 100;
            createSprite('Glint', this.dialogCard, this.assets.get('spark'), 46, 46, x, artY + 22);
            createSprite('Twinkle', this.dialogCard, this.assets.get('spark'), 28, 28, x + dir * 22, artY - 18);
        }

        const headingY = artY - 102;
        createLabel('Heading', this.dialogCard, {
            text: title,
            size: 48,
            color: '#713621',
            w: cardW - 80,
            h: 64,
            y: headingY,
            shrink: true,
        });

        createLabel('Message', this.dialogCard, {
            text: this.rescueNeedsAd() ? this.t.lossMessageRescue : this.t.lossMessageSimple,
            size: 29,
            color: '#713621',
            bold: false,
            w: cardW - 84,
            h: 120,
            y: headingY - 104,
            align: Label.HorizontalAlign.CENTER,
            wrap: true,
            lineHeight: 42,
        });

        // Primary rewarded rescue button
        const rescueBtnW = 596;
        const rescueBtnY = -cardH * 0.5 + 196;
        const rescueBtn = createUINode('RescueAdBtn', this.dialogCard, rescueBtnW, 96, 0, rescueBtnY);
        drawActionButton(rescueBtn, rescueBtnW, true);
        const rescueNeedsAd = this.rescueNeedsAd();
        // Estimated rendered label width (CJK ≈ 1em, bold Latin ≈ 0.55em) so the icon sits a fixed gap from the glyphs.
        const rescueText = this.t.lossWatchAdRescue;
        const rescueTextWidth = this.lang === 'zh' ? rescueText.length * 35 : Math.min(rescueBtnW - 110, rescueText.length * 19.2);
        const rescueIconSize = 44;
        const rescueIconGap = 16;
        createLabel('Text', rescueBtn, {
            text: rescueNeedsAd ? this.t.lossWatchAdRescue : this.t.lossRescueFree,
            size: 35,
            color: '#ffffff',
            w: rescueNeedsAd ? rescueTextWidth + 16 : rescueBtnW - 36,
            h: 60,
            x: rescueNeedsAd ? (rescueIconSize + rescueIconGap) * 0.5 : 0,
            shrink: true,
        });
        if (rescueNeedsAd) {
            createSprite(
                'RewardedVideoIcon',
                rescueBtn,
                this.assets.get('icon_video_light'),
                rescueIconSize,
                rescueIconSize,
                -(rescueTextWidth + rescueIconGap) * 0.5,
                0,
            );
        }
        this.bindPress(rescueBtn, () => {
            this.closeDialog();
            void this.onRescuePressed();
        });

        // Secondary row: Restart + Undo (Undo shows video icon when free/unlocked undos are exhausted)
        const subY = -cardH * 0.5 + 84;
        const subW = 286;
        const undoDialogNeedsAd = this.undoNeedsAd();
        const subButtons = [
            { id: 'RestartBtn', label: this.t.lossRestart, x: -155, showVideoIcon: false, onClick: restartAfterFail },
            { id: 'UndoDialogBtn', label: this.t.lossUndo, x: 155, showVideoIcon: undoDialogNeedsAd, onClick: () => this.undoMove() },
        ];
        for (const sb of subButtons) {
            const btnNode = createUINode(sb.id, this.dialogCard, subW, 88, sb.x, subY);
            drawPanel(btnNode, {
                w: subW,
                h: 88,
                r: 40,
                borderWidth: 4,
                fill: '#fff1cb',
                border: '#d09257',
                bottomShadow: '#ba7440',
                bottomShadowH: 6,
                insetBottom: '#ffda95',
                topHighlight: '#fffdf1',
            });
            if (sb.showVideoIcon) {
                const textWidth =
                    this.lang === 'zh' ? sb.label.length * 32 : Math.min(subW - 96, sb.label.length * 18);
                const iconSize = 36;
                const iconGap = 10;
                createLabel('Text', btnNode, {
                    text: sb.label,
                    size: 32,
                    color: '#81411d',
                    w: textWidth + 16,
                    h: 52,
                    x: (iconSize + iconGap) * 0.5,
                    shrink: true,
                });
                createSprite(
                    'RewardedVideoIcon',
                    btnNode,
                    this.assets.get('icon_video_warm'),
                    iconSize,
                    iconSize,
                    -(textWidth + iconGap) * 0.5,
                    0,
                );
            } else {
                createLabel('Text', btnNode, {
                    text: sb.label,
                    size: 32,
                    color: '#81411d',
                    w: subW - 28,
                    h: 52,
                    shrink: true,
                });
            }
            this.bindPress(btnNode, () => {
                this.closeDialog();
                sb.onClick();
            });
        }

        this.animateDialog();
    }

    private showHelpDialog(animate = true): void {
        const showPrivacyPolicy = Platform.capabilities.privacyPolicyMode !== 'none';
        const showPrivacyOptions = Platform.isPrivacyOptionsRequired();
        const showStore = Platform.isBillingSupported();
        const cardW = 716;
        const cardH = showStore ? 1080 : 980;
        this.prepareDialog(cardW, cardH, 60);
        this.helpDialogOpen = true;

        const artY = cardH * 0.5 - 84;
        const gap = 122;
        ['S', 'W', 'S'].forEach((ch, idx) => {
            const x = (idx - 1) * gap;
            const side = Math.sign(x);
            const art = createSprite(`Art_${idx}`, this.dialogCard, this.assets.get(ch), 108, 108, x, artY - Math.abs(side) * 10);
            art.node.setRotationFromEuler(0, 0, -side * 12);
        });
        for (const dir of [-1, 1]) {
            const x = dir * (gap + 96);
            createSprite('Glint', this.dialogCard, this.assets.get('spark'), 44, 44, x, artY + 20);
        }

        const headingY = artY - 96;
        createLabel('Heading', this.dialogCard, {
            text: this.t.helpTitle,
            size: 46,
            color: '#713621',
            w: cardW - 80,
            h: 62,
            y: headingY,
            shrink: true,
        });

        const { node: msgNode, label: msgLabel } = createLabel('Message', this.dialogCard, {
            text: this.t.helpBody,
            size: 27,
            color: '#713621',
            bold: false,
            w: cardW - 96,
            h: 320,
            y: headingY - 48,
            align: Label.HorizontalAlign.LEFT,
            wrap: true,
            lineHeight: 38,
        });
        msgNode.getComponent(UITransform)!.setAnchorPoint(0.5, 1);
        msgLabel.verticalAlign = Label.VerticalAlign.TOP;

        // Language toggle row
        const langRowY = -cardH * 0.5 + (showStore ? 378 : 278);
        createLabel('LangLabel', this.dialogCard, {
            text: this.t.settingsLanguage,
            size: 28,
            color: '#713621',
            w: 180,
            h: 44,
            x: -206,
            y: langRowY,
            align: Label.HorizontalAlign.LEFT,
            shrink: true,
        });
        const langChoices: Array<{ code: Lang; label: string; x: number }> = [
            { code: 'en', label: 'English', x: 58 },
            { code: 'zh', label: '中文', x: 224 },
        ];
        for (const item of langChoices) {
            const active = this.lang === item.code;
            const btn = createUINode(`Lang_${item.code}`, this.dialogCard, 152, 60, item.x, langRowY);
            drawPanel(btn, {
                w: 152,
                h: 60,
                r: 26,
                borderWidth: 3,
                fill: active ? '#ff6546' : '#fff1cb',
                border: active ? '#cb4633' : '#d09257',
                bottomShadow: active ? '#b63e2a' : '#ba7440',
                bottomShadowH: 5,
            });
            createLabel('Text', btn, {
                text: item.label,
                size: 26,
                color: active ? '#ffffff' : '#713621',
                w: 136,
                h: 40,
                shrink: true,
            });
            this.bindPress(btn, () => {
                if (this.lang !== item.code) {
                    Platform.haptic('light');
                    this.applyLanguage(item.code);
                    this.showHelpDialog(false);
                }
            });
        }

        // Pro upgrade (bundles no-ads + all levels, backed by remove_ads SKU) + restore purchases
        if (showStore) {
            const storeY = -cardH * 0.5 + 290;
            const storeBtnW = 286;
            const owned = this.isPro;
            const storeButtons: Array<{
                id: string;
                label: string;
                x: number;
                style: 'primary' | 'owned' | 'secondary';
                onClick: () => void;
            }> = [
                {
                    id: owned ? 'ProActiveBtn' : 'UpgradeProBtn',
                    label: owned ? this.t.settingsProActive : this.t.settingsRemoveAds,
                    x: -152,
                    style: owned ? 'owned' : 'primary',
                    onClick: () => {
                        Platform.haptic('light');
                        this.showProDialog(() => this.showHelpDialog(false));
                    },
                },
                {
                    id: 'RestorePurchasesBtn',
                    label: this.t.settingsRestorePurchases,
                    x: 152,
                    style: 'secondary',
                    onClick: () => void this.restoreRemoveAds(),
                },
            ];
            for (const sb of storeButtons) {
                const btn = createUINode(sb.id, this.dialogCard, storeBtnW, 68, sb.x, storeY);
                drawPanel(
                    btn,
                    sb.style === 'primary'
                        ? {
                              w: storeBtnW, h: 68, r: 28, borderWidth: 3,
                              fill: '#ffb929', border: '#c97808', bottomShadow: '#9e5a04', bottomShadowH: 5,
                              topHighlight: '#ffe899',
                          }
                        : sb.style === 'owned'
                          ? {
                                w: storeBtnW, h: 68, r: 28, borderWidth: 3,
                                fill: '#d6f6cf', border: '#51a676', bottomShadow: '#3f8a60', bottomShadowH: 5,
                            }
                          : {
                                w: storeBtnW, h: 68, r: 28, borderWidth: 3,
                                fill: '#fff1cb', border: '#d09257', bottomShadow: '#ba7440', bottomShadowH: 5,
                            },
                );
                createLabel('Text', btn, {
                    text: sb.label,
                    size: 27,
                    color: sb.style === 'primary' ? '#6b2f06' : sb.style === 'owned' ? '#246445' : '#713621',
                    w: storeBtnW - 24,
                    h: 44,
                    shrink: true,
                });
                this.bindPress(btn, () => {
                    if (this.purchaseBusy) return;
                    sb.onClick();
                });
            }
            if (this.purchaseFeedback) {
                createLabel('PurchaseFeedback', this.dialogCard, {
                    text: this.purchaseFeedback,
                    size: 23,
                    color: '#9a540e',
                    w: cardW - 100,
                    h: 30,
                    y: -cardH * 0.5 + 239,
                    shrink: true,
                });
            }
        }

        // Privacy Policy (+ UMP Privacy Settings when required)
        const privacyY = -cardH * 0.5 + 190;
        if (showPrivacyPolicy && showPrivacyOptions) {
            const pBtnW = 286;
            const policyBtn = createUINode('PrivacyPolicyBtn', this.dialogCard, pBtnW, 64, -152, privacyY);
            drawPanel(policyBtn, {
                w: pBtnW, h: 64, r: 26, borderWidth: 3,
                fill: '#fff9eb', border: '#cf8c54', bottomShadow: '#ba7440', bottomShadowH: 5,
            });
            createLabel('Text', policyBtn, {
                text: this.t.privacyPolicy, size: 25, color: '#713621', w: pBtnW - 24, h: 42, shrink: true,
            });
            this.bindPress(policyBtn, () => {
                Platform.haptic('light');
                Platform.openPrivacyPolicy();
            });

            const optBtn = createUINode('PrivacyOptionsBtn', this.dialogCard, pBtnW, 64, 152, privacyY);
            drawPanel(optBtn, {
                w: pBtnW, h: 64, r: 26, borderWidth: 3,
                fill: '#fff9eb', border: '#cf8c54', bottomShadow: '#ba7440', bottomShadowH: 5,
            });
            createLabel('Text', optBtn, {
                text: this.t.privacyOptions, size: 25, color: '#713621', w: pBtnW - 24, h: 42, shrink: true,
            });
            this.bindPress(optBtn, () => {
                Platform.haptic('light');
                Platform.showPrivacyOptions();
            });
        } else if (showPrivacyPolicy) {
            const policyBtn = createUINode('PrivacyPolicyBtn', this.dialogCard, 590, 64, 0, privacyY);
            drawPanel(policyBtn, {
                w: 590, h: 64, r: 26, borderWidth: 3,
                fill: '#fff9eb', border: '#cf8c54', bottomShadow: '#ba7440', bottomShadowH: 5,
            });
            createLabel('Text', policyBtn, {
                text: this.t.privacyPolicy, size: 26, color: '#713621', w: 540, h: 42, shrink: true,
            });
            this.bindPress(policyBtn, () => {
                Platform.haptic('light');
                Platform.openPrivacyPolicy();
            });
        }

        // Primary dismiss button
        const okBtn = createUINode('Option_0', this.dialogCard, 590, 96, 0, -cardH * 0.5 + 86);
        drawActionButton(okBtn, 590, true);
        createLabel('Text', okBtn, {
            text: this.t.helpGotIt,
            size: 36,
            color: '#ffffff',
            w: 540,
            h: 60,
            shrink: true,
        });
        this.bindPress(okBtn, () => this.closeDialog());

        if (animate) this.animateDialog();
    }

    private showProDialog(onClose: (() => void) | null = null, animate = true): void {
        const owned = this.isPro;
        const cardW = 716;
        const cardH = 820;
        this.prepareDialog(cardW, cardH, 62);
        this.proDialogOpen = true;
        this.proReturnAction = onClose;

        // Top PRO golden emblem badge
        const badgeY = cardH * 0.5 - 86;
        const badge = createUINode('ProBadge', this.dialogCard, 174, 68, 0, badgeY);
        drawPanel(badge, {
            w: 174,
            h: 68,
            r: 34,
            fill: '#ffb929',
            border: '#c97808',
            borderWidth: 4,
            bottomShadow: '#9e5a04',
            bottomShadowH: 6,
            topHighlight: '#ffea9d',
        });
        createLabel('ProBadgeText', badge, {
            text: 'PRO',
            size: 38,
            color: '#ffffff',
            w: 148,
            h: 52,
            outlineColor: '#a65a04',
            outlineWidth: 3,
        });
        for (const dir of [-1, 1]) {
            createSprite('Glint', this.dialogCard, this.assets.get('spark'), 44, 44, dir * 130, badgeY + 14);
            createSprite('Twinkle', this.dialogCard, this.assets.get('spark'), 26, 26, dir * 156, badgeY - 18);
        }

        // Title & subtitle
        createLabel('Heading', this.dialogCard, {
            text: this.t.proTitle,
            size: 46,
            color: '#713621',
            w: cardW - 80,
            h: 62,
            y: 232,
            shrink: true,
        });
        createLabel('Subtitle', this.dialogCard, {
            text: this.t.proSubtitle,
            size: 25,
            color: '#9a540e',
            bold: false,
            w: cardW - 80,
            h: 38,
            y: 178,
            shrink: true,
        });

        // Benefit rows
        const benefits: Array<{
            id: string;
            y: number;
            circleFill: string;
            circleBorder: string;
            iconKey: string;
            iconTint?: string;
            slash?: boolean;
            title: string;
            desc: string;
        }> = [
            {
                id: 'BenefitNoAds',
                y: 66,
                circleFill: '#ffe6b6',
                circleBorder: '#d09257',
                iconKey: 'icon_video_warm',
                slash: true,
                title: this.t.proBenefitNoAdsTitle,
                desc: this.t.proBenefitNoAdsDesc,
            },
            {
                id: 'BenefitAllLevels',
                y: -82,
                circleFill: '#d8f5d1',
                circleBorder: '#51a676',
                iconKey: 'icon_grid',
                iconTint: '#246445',
                title: this.t.proBenefitLevelsTitle,
                desc: this.t.proBenefitLevelsDesc(LEVEL_COUNT),
            },
        ];

        for (const b of benefits) {
            const row = createUINode(b.id, this.dialogCard, 616, 130, 0, b.y);
            drawPanel(row, {
                w: 616,
                h: 130,
                r: 26,
                fill: '#fff7e1',
                border: '#e2b97d',
                borderWidth: 3,
                bottomShadow: '#d8c29d66',
                bottomShadowH: 4,
            });
            const iconWrap = createUINode('IconWrap', row, 82, 82, -234, 0);
            drawCirclePanel(iconWrap, 38, b.circleFill, b.circleBorder, 3);
            createSprite('Icon', iconWrap, this.assets.get(b.iconKey), 42, 42, 0, 0, b.iconTint);
            if (b.slash) {
                const sg = createUINode('Slash', iconWrap, 82, 82).addComponent(Graphics);
                sg.strokeColor = hex('#df4832');
                sg.lineWidth = 6;
                sg.lineCap = Graphics.LineCap.ROUND;
                sg.moveTo(-22, -22);
                sg.lineTo(22, 22);
                sg.stroke();
            }
            createLabel('Title', row, {
                text: b.title,
                size: 29,
                color: '#713621',
                w: 468,
                h: 40,
                x: 42,
                y: 28,
                align: Label.HorizontalAlign.LEFT,
                shrink: true,
            });
            const { node: descNode, label: descLabel } = createLabel('Desc', row, {
                text: b.desc,
                size: 22,
                color: '#8c5a32',
                bold: false,
                w: 468,
                h: 64,
                x: 42,
                y: 4,
                align: Label.HorizontalAlign.LEFT,
                wrap: true,
                lineHeight: 28,
            });
            descNode.getComponent(UITransform)!.setAnchorPoint(0.5, 1);
            descLabel.verticalAlign = Label.VerticalAlign.TOP;
        }

        const closePro = () => {
            const ret = this.proReturnAction;
            this.closeDialog();
            ret?.();
        };

        if (owned) {
            const statusPill = createUINode('ProOwnedPill', this.dialogCard, 596, 52, 0, -176);
            drawPanel(statusPill, {
                w: 596,
                h: 52,
                r: 26,
                fill: '#d6f6cf',
                border: '#51a676',
                borderWidth: 2,
            });
            createLabel('Text', statusPill, {
                text: this.t.proOwnedBadge,
                size: 25,
                color: '#246445',
                w: 560,
                h: 40,
                shrink: true,
            });

            const okBtn = createUINode('ProOkBtn', this.dialogCard, 596, 96, 0, -256);
            drawActionButton(okBtn, 596, true);
            createLabel('Text', okBtn, {
                text: this.t.helpGotIt,
                size: 36,
                color: '#ffffff',
                w: 540,
                h: 60,
                shrink: true,
            });
            this.bindPress(okBtn, closePro);

            const restoreBtn = createUINode('ProRestoreBtn', this.dialogCard, 420, 68, 0, -352);
            drawPanel(restoreBtn, {
                w: 420,
                h: 68,
                r: 30,
                borderWidth: 3,
                fill: '#fff1cb',
                border: '#d09257',
                bottomShadow: '#ba7440',
                bottomShadowH: 5,
            });
            createLabel('Text', restoreBtn, {
                text: this.t.settingsRestorePurchases,
                size: 26,
                color: '#713621',
                w: 390,
                h: 44,
                shrink: true,
            });
            this.bindPress(restoreBtn, () => {
                if (!this.purchaseBusy) void this.restoreRemoveAds();
            });
        } else {
            if (this.purchaseFeedback) {
                createLabel('PurchaseFeedback', this.dialogCard, {
                    text: this.purchaseFeedback,
                    size: 23,
                    color: '#9a540e',
                    w: cardW - 100,
                    h: 34,
                    y: -174,
                    shrink: true,
                });
            }

            const buyBtn = createUINode('ProBuyBtn', this.dialogCard, 596, 96, 0, -242);
            drawActionButton(buyBtn, 596, true);
            createLabel('Text', buyBtn, {
                text: this.t.proBuyButton,
                size: 36,
                color: '#ffffff',
                w: 540,
                h: 60,
                shrink: true,
            });
            this.bindPress(buyBtn, () => {
                if (!this.purchaseBusy) void this.purchaseRemoveAds();
            });

            const restoreBtn = createUINode('ProRestoreBtn', this.dialogCard, 286, 78, -155, -342);
            drawPanel(restoreBtn, {
                w: 286,
                h: 78,
                r: 34,
                borderWidth: 3,
                fill: '#fff1cb',
                border: '#d09257',
                bottomShadow: '#ba7440',
                bottomShadowH: 5,
            });
            createLabel('Text', restoreBtn, {
                text: this.t.settingsRestorePurchases,
                size: 26,
                color: '#713621',
                w: 256,
                h: 48,
                shrink: true,
            });
            this.bindPress(restoreBtn, () => {
                if (!this.purchaseBusy) void this.restoreRemoveAds();
            });

            const cancelBtn = createUINode('ProCancelBtn', this.dialogCard, 286, 78, 155, -342);
            drawPanel(cancelBtn, {
                w: 286,
                h: 78,
                r: 34,
                borderWidth: 3,
                fill: '#fff9eb',
                border: '#cf8c54',
                bottomShadow: '#ba7440',
                bottomShadowH: 5,
            });
            createLabel('Text', cancelBtn, {
                text: this.t.proCancel,
                size: 26,
                color: '#81411d',
                w: 256,
                h: 48,
                shrink: true,
            });
            this.bindPress(cancelBtn, closePro);
        }

        if (animate) this.animateDialog();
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
            shrink: true,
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
                w: btnW - 28,
                h: 60,
                shrink: true,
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
        this.helpDialogOpen = false;
        this.proDialogOpen = false;
        this.levelPickerOpen = false;
        this.proReturnAction = null;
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
            text: this.t.debugComputing,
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
            text: this.t.debugPickWay,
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
        const initialBoard = this.session.initialBoard;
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
            this.debugInfoLabel.string = this.t.debugDemoProgress(this.autoPlayLabel, this.autoPlayStep, this.autoPlayTotal);
            this.debugActionDisabled = false;
            this.debugActionOpacity.opacity = 255;
            this.debugActionLabel.string = this.t.debugStopDemo;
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
            this.debugInfoLabel.string = this.t.debugCounting;
            this.debugActionDisabled = true;
            this.debugActionOpacity.opacity = 140;
            this.debugActionLabel.string = this.t.debugCountingBtn;
            return;
        }

        const totalStr = formatWayCount(this.debugSolutions.totalWays);
        if (this.session.steps > 0 && this.session.status === 'playing') {
            const rem = this.debugSolutions.countFrom(this.board, this.stack);
            this.debugInfoLabel.string = this.t.debugSummaryRemain(totalStr, formatWayCount(rem));
        } else {
            this.debugInfoLabel.string = this.t.debugSummaryTotal(totalStr);
        }

        const canOpen = !this.busy && this.debugSolutions.totalWays > 0;
        this.debugActionDisabled = !canOpen;
        this.debugActionOpacity.opacity = canOpen ? 255 : 140;
        this.debugActionLabel.string = this.t.debugPickWay;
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
            text: this.t.debugDialogTitle(this.level + 1),
            size: 40,
            color: '#713621',
            w: cardW - 72,
            h: 54,
            y: cardH * 0.5 - 54,
            shrink: true,
        });

        createLabel('DebugSubtitle', this.dialogCard, {
            text: this.t.debugDialogSubtitle(formatWayCount(solutions.totalWays), solutions.minSteps, openings.length),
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
            ? this.t.debugFilterOpening(formatMoveShort(activeOpening.move, this.lang), formatWayCount(activeOpening.ways))
            : this.t.debugFilterAll(openings.length);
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
            text: this.t.debugRandPage,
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
            text: this.t.debugRandRun,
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
            const stars = computeStars(entry.moves.length, solutions.minSteps);
            const isOptimal = stars === 3;
            const itemNode = createUINode(`Solution_${i}`, this.dialogCard, 666, 98, 0, y);
            drawPanel(itemNode, {
                w: 666,
                h: 98,
                r: 24,
                fill: isOptimal ? '#fff8df' : '#fffdf5',
                border: isOptimal ? '#e08924' : '#d99553',
                borderWidth: 3,
                bottomShadow: isOptimal ? '#dba14f' : '#e2b178',
                bottomShadowH: 5,
            });

            createLabel('Idx', itemNode, {
                text: this.t.debugWayItem(formatWayCount(entry.index + 1), entry.moves.length, stars),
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
                text: this.t.debugRunThis,
                size: 21,
                color: '#713621',
                w: 132,
                h: 32,
                shrink: true,
            });

            createLabel('Route', itemNode, {
                text: formatRouteShort(entry.moves, this.lang),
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

        addSmallBtn('FirstPageBtn', this.t.debugFirstPage, -280, 96, canPrev, () => {
            this.debugPage = 0;
            this.showDebugSolutionsDialog(false);
        });
        addSmallBtn('PrevPageBtn', this.t.debugPrevPage, -164, 114, canPrev, () => {
            this.debugPage -= 1;
            this.showDebugSolutionsDialog(false);
        });

        createLabel('PageIndicator', this.dialogCard, {
            text: this.t.debugPageIndicator(formatWayCount(this.debugPage + 1), formatWayCount(totalPages)),
            size: 22,
            color: '#713621',
            w: 204,
            h: 40,
            x: 0,
            y: pagerY,
            shrink: true,
        });

        addSmallBtn('NextPageBtn', this.t.debugNextPage, 164, 114, canNext, () => {
            this.debugPage += 1;
            this.showDebugSolutionsDialog(false);
        });
        addSmallBtn('LastPageBtn', this.t.debugLastPage, 280, 96, canNext, () => {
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
            text: this.t.debugClose,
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
                this.setTip(
                    this.t.debugRunningTip(
                        this.autoPlayLabel,
                        i + 1,
                        moves.length,
                        describeMove(move, this.lang),
                    ),
                );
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
