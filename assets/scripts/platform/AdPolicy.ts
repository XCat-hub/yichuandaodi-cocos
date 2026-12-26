/**
 * Pure monetization policy helpers (no Cocos imports) so they can be unit-tested in Node.
 *
 * - InterstitialPacer decides when an interstitial may be shown between rounds.
 * - RewardedUsageTracker enforces per-level hint and per-round rescue ad caps.
 * - rewardedOutcomeGrants decides whether a rewarded result unlocks the hint / rescue.
 * - shouldShowBanner gates banner eligibility (level threshold, remove_ads, probability).
 * - RemoveAdsEntitlement caches the remove_ads purchase locally.
 */
import { APP_CONFIG } from './AppConfig';

export type InterstitialTrigger = 'win_next' | 'win_replay' | 'loss_restart';

export interface InterstitialPacingConfig {
    enabled: boolean;
    freeLevelCount: number;
    launchGraceMs: number;
    minIntervalMs: number;
    minCompletedLevels: number;
    levelsAfterRewarded: number;
}

export const DEFAULT_INTERSTITIAL_PACING: InterstitialPacingConfig = {
    enabled: APP_CONFIG.INTERSTITIAL.ENABLED,
    freeLevelCount: APP_CONFIG.INTERSTITIAL.FREE_LEVEL_COUNT,
    launchGraceMs: APP_CONFIG.INTERSTITIAL.LAUNCH_GRACE_MS,
    minIntervalMs: APP_CONFIG.INTERSTITIAL.MIN_INTERVAL_MS,
    minCompletedLevels: APP_CONFIG.INTERSTITIAL.MIN_COMPLETED_LEVELS,
    levelsAfterRewarded: APP_CONFIG.INTERSTITIAL.LEVELS_AFTER_REWARDED,
};

export class InterstitialPacer {
    private readonly launchedAt: number;
    private lastCooldownAt: number | null = null;
    private completedSinceCooldown = 0;
    private rewardedSkipRemaining = 0;
    private readonly config: InterstitialPacingConfig;

    constructor(launchedAt: number, config: InterstitialPacingConfig = DEFAULT_INTERSTITIAL_PACING) {
        this.launchedAt = launchedAt;
        this.config = config;
    }

    /** Record a level completion (including replays of a cleared level). */
    noteLevelWon(): void {
        this.completedSinceCooldown += 1;
        if (this.rewardedSkipRemaining > 0) this.rewardedSkipRemaining -= 1;
    }

    /** A rewarded video completed: restart the cooldown and skip the next N completed levels. */
    noteRewardedCompleted(now: number): void {
        this.lastCooldownAt = now;
        this.completedSinceCooldown = 0;
        this.rewardedSkipRemaining = this.config.levelsAfterRewarded;
    }

    /** An interstitial was actually displayed. */
    noteInterstitialShown(now: number): void {
        this.lastCooldownAt = now;
        this.completedSinceCooldown = 0;
    }

    /**
     * @param finishedLevelIndex 0-based index of the level that was just finished (won, or failed before restart).
     */
    shouldShow(now: number, finishedLevelIndex: number, adsRemoved: boolean, interstitialAvailable = true): boolean {
        const c = this.config;
        if (!c.enabled || adsRemoved || !interstitialAvailable) return false;
        if (finishedLevelIndex < c.freeLevelCount) return false;
        if (now - this.launchedAt < c.launchGraceMs) return false;
        if (this.rewardedSkipRemaining > 0) return false;
        if (this.completedSinceCooldown < c.minCompletedLevels) return false;
        if (this.lastCooldownAt !== null && now - this.lastCooldownAt < c.minIntervalMs) return false;
        return true;
    }
}

export class RewardedUsageTracker {
    private readonly adHintsByLevel = new Map<number, number>();
    private rescueRoundLevel = -1;
    private adRescuesThisRound = 0;
    private undoRoundLevel = -1;
    private freeUndosUsedThisRound = 0;
    private unlockedUndosRemaining = 0;
    private adUndosThisRound = 0;

    noteAdHint(levelIndex: number): void {
        this.adHintsByLevel.set(levelIndex, this.adHints(levelIndex) + 1);
    }

    adHints(levelIndex: number): number {
        return this.adHintsByLevel.get(levelIndex) ?? 0;
    }

    hintCapReached(levelIndex: number): boolean {
        return this.adHints(levelIndex) >= APP_CONFIG.REWARDED.MAX_AD_HINTS_PER_LEVEL;
    }

    /** Call whenever a round (attempt) starts or restarts. */
    startRound(levelIndex: number): void {
        this.rescueRoundLevel = levelIndex;
        this.adRescuesThisRound = 0;
        this.undoRoundLevel = levelIndex;
        this.freeUndosUsedThisRound = 0;
        this.unlockedUndosRemaining = 0;
        this.adUndosThisRound = 0;
    }

    noteAdRescue(levelIndex: number): void {
        if (this.rescueRoundLevel !== levelIndex) this.startRound(levelIndex);
        this.adRescuesThisRound += 1;
    }

    rescueCapReached(levelIndex: number): boolean {
        if (this.rescueRoundLevel !== levelIndex) return false;
        return this.adRescuesThisRound >= APP_CONFIG.REWARDED.MAX_AD_RESCUES_PER_ROUND;
    }

    private ensureUndoRound(levelIndex: number): void {
        if (this.undoRoundLevel !== levelIndex) this.startRound(levelIndex);
    }

    undoCapReached(levelIndex: number): boolean {
        if (this.undoRoundLevel !== levelIndex) return false;
        return this.adUndosThisRound >= APP_CONFIG.REWARDED.MAX_AD_UNDOS_PER_ROUND;
    }

    freeUndosRemaining(levelIndex: number): number {
        this.ensureUndoRound(levelIndex);
        return Math.max(0, APP_CONFIG.REWARDED.FREE_UNDOS_PER_ROUND - this.freeUndosUsedThisRound);
    }

    availableUnlockedUndos(levelIndex: number): number {
        this.ensureUndoRound(levelIndex);
        return this.unlockedUndosRemaining;
    }

    /** Whether the next undo on this level requires a rewarded video (ignoring remove_ads / adEnabled). */
    undoNeedsAd(levelIndex: number): boolean {
        this.ensureUndoRound(levelIndex);
        if (this.undoCapReached(levelIndex)) return false;
        if (this.freeUndosRemaining(levelIndex) > 0) return false;
        if (this.unlockedUndosRemaining > 0) return false;
        return true;
    }

    /** Consume one undo credit (free quota first, then ad-unlocked quota). */
    consumeUndo(levelIndex: number): void {
        this.ensureUndoRound(levelIndex);
        if (this.freeUndosRemaining(levelIndex) > 0) {
            this.freeUndosUsedThisRound += 1;
        } else if (this.unlockedUndosRemaining > 0) {
            this.unlockedUndosRemaining -= 1;
        }
    }

    /** Unlock a batch of undos after a rewarded video (or offline fallback). */
    grantAdUndos(levelIndex: number, countAd: boolean): void {
        this.ensureUndoRound(levelIndex);
        if (countAd) this.adUndosThisRound += 1;
        this.unlockedUndosRemaining += APP_CONFIG.REWARDED.UNDOS_PER_AD;
    }
}

export type RewardedOutcomeLike = 'rewarded' | 'dismissed' | 'unavailable';

/**
 * Rewarded video grants the reward when completed, and also when the ad is unavailable /
 * fails to load (offline fallback). Closing the ad early does not grant it.
 */
export function rewardedOutcomeGrants(outcome: RewardedOutcomeLike): boolean {
    return outcome === 'rewarded' || outcome === 'unavailable';
}

export interface StoragePort {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}

export interface EntitlementQueryLike {
    owned: boolean;
    /** True when Google Play answered the query; false when offline / Play unavailable. */
    online: boolean;
}


/**
 * Banner eligibility: levels 1–FREE_LEVEL_COUNT (indices 0 .. FREE_LEVEL_COUNT-1) never show.
 * From the next level onward, SHOW_CHANCE is rolled once per level start (inject `random` for tests).
 */
export function isBannerLevelEligible(
    levelIndex: number,
    freeLevelCount: number = APP_CONFIG.BANNER.FREE_LEVEL_COUNT,
): boolean {
    return levelIndex >= freeLevelCount;
}

export function shouldShowBanner(
    levelIndex: number,
    adsRemoved: boolean,
    enabled: boolean,
    chance: number = APP_CONFIG.BANNER.SHOW_CHANCE,
    random: () => number = Math.random,
): boolean {
    if (!enabled || adsRemoved) return false;
    if (!isBannerLevelEligible(levelIndex)) return false;
    if (!(chance > 0)) return false;
    if (chance >= 1) return true;
    return random() < chance;
}

export function shouldUnlockAllLevels(debugMode: boolean, isPro: boolean): boolean {
    return debugMode || isPro;
}

export class RemoveAdsEntitlement {
    private owned = false;
    private readonly storage: StoragePort;
    private readonly key: string;

    constructor(storage: StoragePort, key: string = APP_CONFIG.BILLING.ENTITLEMENT_STORAGE_KEY) {
        this.storage = storage;
        this.key = key;
        try {
            const raw = storage.getItem(key);
            const parsed = raw ? JSON.parse(raw) : null;
            this.owned = Boolean(parsed && typeof parsed === 'object' && parsed.owned === true);
        } catch {
            this.owned = false;
        }
    }

    get adsRemoved(): boolean {
        return this.owned;
    }

    /** Pro bundles removing all ads and unlocking all levels (backed by the remove_ads SKU). */
    get isPro(): boolean {
        return this.owned;
    }

    private persist(): void {
        try {
            this.storage.setItem(this.key, JSON.stringify({ owned: this.owned }));
        } catch {
            // Keep the in-memory value if storage is unavailable.
        }
    }

    /** Apply a Google Play ownership query: trust Play when online, keep the cache when offline. */
    applyQuery(result: EntitlementQueryLike): boolean {
        if (result.online) {
            this.owned = result.owned === true;
            this.persist();
        }
        return this.owned;
    }

    /** A purchase or restore confirmed ownership. */
    markOwned(): boolean {
        this.owned = true;
        this.persist();
        return this.owned;
    }
}
