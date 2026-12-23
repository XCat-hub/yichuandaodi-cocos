import { ANDROID, IOS, WECHAT } from 'cc/env';
import type {
    BillingFlowResult,
    EntitlementQueryResult,
    HapticStyle,
    InterstitialOutcome,
    InterstitialPlacement,
    PlatformAdapter,
    PlatformCapabilities,
    PlatformId,
    RewardedAdOutcome,
    RewardedAdPlacement,
    SafeAreaRectLike,
} from './PlatformTypes';
import { AndroidAdapter } from './adapters/AndroidAdapter';
import { IOSAdapter } from './adapters/IOSAdapter';
import { WeChatAdapter } from './adapters/WeChatAdapter';
import { WebAdapter } from './adapters/WebAdapter';

/**
 * Compile-time platform adapter selection using Cocos `cc/env` constants so
 * unused platform adapters are dead-code-eliminated per target build.
 */
function createPlatformAdapter(): PlatformAdapter {
    if (WECHAT) {
        return new WeChatAdapter();
    }
    if (ANDROID) {
        return new AndroidAdapter();
    }
    if (IOS) {
        return new IOSAdapter();
    }
    return new WebAdapter();
}

/**
 * Unified cross-platform facade for Android, iOS, WeChat Mini Game, and Web.
 * Game logic talks only to `Platform` and never branches on OS / SDK details.
 */
export class Platform {
    private static adapter: PlatformAdapter | null = null;
    private static initialized = false;
    private static hapticEnabled = false;
    private static stateListeners = new Set<() => void>();

    private static getAdapter(): PlatformAdapter {
        if (!this.adapter) {
            this.adapter = createPlatformAdapter();
        }
        return this.adapter;
    }

    static get id(): PlatformId {
        return this.getAdapter().id;
    }

    static get capabilities(): PlatformCapabilities {
        return this.getAdapter().capabilities;
    }

    static init(): void {
        if (this.initialized) return;
        this.initialized = true;
        this.getAdapter().init(() => this.emitStateChange());
    }

    static onStateChange(listener: () => void): () => void {
        this.stateListeners.add(listener);
        return () => this.stateListeners.delete(listener);
    }

    private static emitStateChange(): void {
        for (const fn of this.stateListeners) {
            try {
                fn();
            } catch {
                // ignore listener error
            }
        }
    }

    static isDebugBuild(): boolean {
        return this.getAdapter().isDebugBuild();
    }

    static isRewardedAdEnabled(): boolean {
        return this.getAdapter().isRewardedAdEnabled();
    }

    static isRewardedAdReady(): boolean {
        return this.getAdapter().isRewardedAdReady();
    }

    static isPrivacyOptionsRequired(): boolean {
        return this.getAdapter().isPrivacyOptionsRequired();
    }

    static getSafeAreaRect(): SafeAreaRectLike {
        return this.getAdapter().getSafeAreaRect();
    }

    static isHapticEnabled(): boolean {
        return this.hapticEnabled;
    }

    static setHapticEnabled(enabled: boolean): void {
        this.hapticEnabled = enabled;
    }

    static haptic(style: HapticStyle): void {
        if (!this.hapticEnabled) return;
        this.getAdapter().haptic(style);
    }

    static logEvent(name: string, params: Record<string, string | number> = {}): void {
        this.getAdapter().logEvent(name, params);
    }

    static preloadRewardedAd(): void {
        this.getAdapter().preloadRewardedAd();
    }

    static showRewardedAd(placement: RewardedAdPlacement): Promise<RewardedAdOutcome> {
        this.init();
        return this.getAdapter().showRewardedAd(placement);
    }

    static showPrivacyOptions(): void {
        this.getAdapter().showPrivacyOptions();
    }

    static openPrivacyPolicy(): void {
        this.getAdapter().openPrivacyPolicy();
    }

    static openUrl(url: string): void {
        this.getAdapter().openUrl(url);
    }

    static isInterstitialEnabled(): boolean {
        return this.getAdapter().isInterstitialEnabled();
    }

    static preloadInterstitial(): void {
        this.getAdapter().preloadInterstitial();
    }

    static showInterstitial(placement: InterstitialPlacement): Promise<InterstitialOutcome> {
        this.init();
        return this.getAdapter().showInterstitial(placement);
    }

    static isBannerEnabled(): boolean {
        return this.getAdapter().isBannerEnabled();
    }

    static showBanner(): void {
        this.init();
        this.getAdapter().showBanner();
    }

    static hideBanner(): void {
        this.getAdapter().hideBanner();
    }

    static isBillingSupported(): boolean {
        return this.getAdapter().isBillingSupported();
    }

    static queryRemoveAdsEntitlement(): Promise<EntitlementQueryResult> {
        this.init();
        return this.getAdapter().queryRemoveAdsEntitlement();
    }

    static purchaseRemoveAds(): Promise<BillingFlowResult> {
        this.init();
        return this.getAdapter().purchaseRemoveAds();
    }

    static restorePurchases(): Promise<BillingFlowResult> {
        this.init();
        return this.getAdapter().restorePurchases();
    }

    /** Unsolicited remove_ads ownership updates pushed by the native store (launch / resume sync). */
    static onEntitlementChange(listener: (result: EntitlementQueryResult) => void): void {
        this.getAdapter().onEntitlementChange(listener);
    }

    static share(title?: string): void {
        this.getAdapter().share?.(title);
    }
}

export type {
    BillingFlowResult,
    BillingFlowStatus,
    EntitlementQueryResult,
    HapticStyle,
    InterstitialOutcome,
    InterstitialPlacement,
    PlatformAdapter,
    PlatformCapabilities,
    PlatformId,
    PrivacyPolicyMode,
    RewardedAdOutcome,
    RewardedAdPlacement,
    SafeAreaRectLike,
} from './PlatformTypes';
