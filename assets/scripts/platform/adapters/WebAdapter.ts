import { sys } from 'cc';
import { APP_CONFIG } from '../AppConfig';
import type {
    HapticStyle,
    PlatformAdapter,
    PlatformCapabilities,
    PlatformId,
    RewardedAdOutcome,
    BillingFlowResult,
    EntitlementQueryResult,
    InterstitialOutcome,
    InterstitialPlacement,
    RewardedAdPlacement,
    SafeAreaRectLike,
} from '../PlatformTypes';

const WEB_VIBRATE_MS: Record<HapticStyle, number | number[]> = {
    light: 10,
    medium: 22,
    heavy: 38,
    success: [16, 40, 26],
    error: [30, 40, 30],
};

/**
 * Browser / Cocos Editor preview adapter.
 * Simulates rewarded ad completion after a brief delay so designers can verify the full UX flow.
 */
export class WebAdapter implements PlatformAdapter {
    readonly id: PlatformId = 'web';
    readonly capabilities: PlatformCapabilities = {
        exitOnBack: false,
        privacyPolicyMode: 'url',
        shareSupported: false,
    };

    init(_onStateChange: () => void): void {
        // No async native state on Web/Editor
    }

    isDebugBuild(): boolean {
        return false;
    }

    isRewardedAdEnabled(): boolean {
        return true;
    }

    isRewardedAdReady(): boolean {
        return true;
    }

    isPrivacyOptionsRequired(): boolean {
        return false;
    }

    getSafeAreaRect(): SafeAreaRectLike {
        const rect = sys.getSafeAreaRect();
        return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }

    haptic(style: HapticStyle): void {
        try {
            if (sys.isBrowser && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                navigator.vibrate(WEB_VIBRATE_MS[style]);
            }
        } catch {
            // Silently ignore if vibration is unsupported or restricted
        }
    }

    logEvent(name: string, params: Record<string, string | number> = {}): void {
        try {
            if (typeof console !== 'undefined' && console.debug) {
                console.debug('[Analytics]', name, params);
            }
        } catch {
            // ignore
        }
    }

    preloadRewardedAd(): void {
        // Always ready in preview
    }

    showRewardedAd(placement: RewardedAdPlacement): Promise<RewardedAdOutcome> {
        this.logEvent('ad_rewarded_request', { placement });
        return new Promise((resolve) => {
            setTimeout(() => {
                this.logEvent('ad_rewarded_completed', { placement, simulated: 1 });
                resolve('rewarded');
            }, 250);
        });
    }

    showPrivacyOptions(): void {
        this.logEvent('privacy_options_opened');
    }

    openPrivacyPolicy(): void {
        this.openUrl(APP_CONFIG.PRIVACY_POLICY_URL);
    }

    openUrl(url: string): void {
        try {
            sys.openURL(url);
        } catch {
            // ignore
        }
    }

    // No interstitials and no store billing on this platform.
    isInterstitialEnabled(): boolean {
        return false;
    }

    preloadInterstitial(): void {
        // no-op
    }

    showInterstitial(_placement: InterstitialPlacement): Promise<InterstitialOutcome> {
        return Promise.resolve('unavailable');
    }


    isBannerEnabled(): boolean {
        return false;
    }

    showBanner(): void {
        // no-op
    }

    hideBanner(): void {
        // no-op
    }

    isBillingSupported(): boolean {
        return false;
    }

    queryRemoveAdsEntitlement(): Promise<EntitlementQueryResult> {
        return Promise.resolve({ owned: false, online: false });
    }

    purchaseRemoveAds(): Promise<BillingFlowResult> {
        return Promise.resolve({ status: 'unavailable', owned: false });
    }

    restorePurchases(): Promise<BillingFlowResult> {
        return Promise.resolve({ status: 'unavailable', owned: false });
    }

    onEntitlementChange(_listener: (result: EntitlementQueryResult) => void): void {
        // no-op
    }
}
