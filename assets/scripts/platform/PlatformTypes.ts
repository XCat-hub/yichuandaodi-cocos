export type PlatformId = 'android' | 'ios' | 'wechat' | 'web';

export type HapticStyle = 'light' | 'medium' | 'heavy' | 'success' | 'error';
export type RewardedAdPlacement = 'hint' | 'rescue' | 'undo';
export type RewardedAdOutcome = 'rewarded' | 'dismissed' | 'unavailable';
export type InterstitialPlacement = 'win_next' | 'win_replay' | 'loss_restart';
export type InterstitialOutcome = 'shown' | 'unavailable';

export type BillingFlowStatus =
    | 'purchased'
    | 'restored'
    | 'already_owned'
    | 'not_owned'
    | 'cancelled'
    | 'pending'
    | 'unavailable'
    | 'error';

export interface BillingFlowResult {
    status: BillingFlowStatus;
    /** Whether remove_ads is owned after this flow, as far as the platform knows. */
    owned: boolean;
}

export interface EntitlementQueryResult {
    owned: boolean;
    /** True when the store answered; false when offline or the billing service is unavailable. */
    online: boolean;
}

export type PrivacyPolicyMode = 'url' | 'wechat_contract' | 'none';

export interface SafeAreaRectLike {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface PlatformCapabilities {
    /** Whether pressing hardware Back twice may terminate the app (Android only). */
    readonly exitOnBack: boolean;
    /** How the Help & Settings privacy policy entry should behave on this platform. */
    readonly privacyPolicyMode: PrivacyPolicyMode;
    /** Whether the platform exposes a native share sheet (e.g. WeChat Mini Game). */
    readonly shareSupported: boolean;
}

export interface PlatformAdapter {
    readonly id: PlatformId;
    readonly capabilities: PlatformCapabilities;
    init(onStateChange: () => void): void;
    isDebugBuild(): boolean;
    isRewardedAdEnabled(): boolean;
    isRewardedAdReady(): boolean;
    isPrivacyOptionsRequired(): boolean;
    getSafeAreaRect(): SafeAreaRectLike;
    haptic(style: HapticStyle): void;
    logEvent(name: string, params?: Record<string, string | number>): void;
    preloadRewardedAd(): void;
    showRewardedAd(placement: RewardedAdPlacement): Promise<RewardedAdOutcome>;
    isInterstitialEnabled(): boolean;
    preloadInterstitial(): void;
    showInterstitial(placement: InterstitialPlacement): Promise<InterstitialOutcome>;
    isBannerEnabled(): boolean;
    showBanner(): void;
    hideBanner(): void;
    isBillingSupported(): boolean;
    queryRemoveAdsEntitlement(): Promise<EntitlementQueryResult>;
    purchaseRemoveAds(): Promise<BillingFlowResult>;
    restorePurchases(): Promise<BillingFlowResult>;
    onEntitlementChange(listener: (result: EntitlementQueryResult) => void): void;
    showPrivacyOptions(): void;
    openPrivacyPolicy(): void;
    openUrl(url: string): void;
    share?(title?: string): void;
}

/**
 * Clamp a Cocos bottom-left-origin SafeArea rect so its top edge stays below `topInset`
 * (used on WeChat Mini Game to keep top-right controls clear of the system capsule button).
 */
export function applyTopSafeInset(
    safe: SafeAreaRectLike,
    visibleWidth: number,
    visibleHeight: number,
    topInset: number,
): SafeAreaRectLike {
    const base: SafeAreaRectLike =
        safe.width > 0 && safe.height > 0
            ? { x: safe.x, y: safe.y, width: safe.width, height: safe.height }
            : { x: 0, y: 0, width: visibleWidth, height: visibleHeight };

    if (!Number.isFinite(topInset) || topInset <= 0 || visibleHeight <= 0) {
        return base;
    }

    const maxTop = Math.max(0, visibleHeight - topInset);
    const currentTop = base.y + base.height;
    if (currentTop <= maxTop) {
        return base;
    }

    const nextHeight = Math.max(0, maxTop - base.y);
    return {
        x: base.x,
        y: base.y,
        width: base.width,
        height: nextHeight,
    };
}
