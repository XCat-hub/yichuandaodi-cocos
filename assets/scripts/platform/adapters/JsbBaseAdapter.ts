import { native, sys } from 'cc';
import { APP_CONFIG } from '../AppConfig';
import type {
    BillingFlowResult,
    BillingFlowStatus,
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
} from '../PlatformTypes';

interface PendingInterstitialRequest {
    id: number;
    resolve: (outcome: InterstitialOutcome) => void;
    timer: ReturnType<typeof setTimeout>;
}

interface PendingBillingRequest<T> {
    id: number;
    resolve: (result: T) => void;
    timer: ReturnType<typeof setTimeout>;
}

const BILLING_STATUSES: BillingFlowStatus[] = [
    'purchased',
    'restored',
    'already_owned',
    'not_owned',
    'cancelled',
    'pending',
    'unavailable',
    'error',
];

interface PendingAdRequest {
    id: number;
    placement: RewardedAdPlacement;
    resolve: (outcome: RewardedAdOutcome) => void;
    timer: ReturnType<typeof setTimeout>;
}

/**
 * Shared JSB bridge transport for Android and iOS native shells.
 *
 * Outbound JS -> Native commands (arg0 / arg1):
 * - "bridge_ready"    : ""
 * - "haptic"          : "light" | "medium" | "heavy" | "success" | "error"
 * - "analytics"       : JSON { name: string, params: Record<string, string | number> }
 * - "rewarded_show"   : JSON { requestId: number, placement: "hint" | "rescue" }
 * - "rewarded_load"   : ""
 * - "privacy_options" : ""
 * - "open_url"        : string (https://...)
 * - "interstitial_load" : ""
 * - "interstitial_show" : JSON { requestId: number, placement: "win_next" | "win_replay" | "loss_restart" }
 * - "banner_show"     : ""
 * - "banner_hide"     : ""
 * - "billing_query"   : JSON { requestId: number }
 * - "billing_purchase": JSON { requestId: number, productId: string }
 * - "billing_restore" : JSON { requestId: number }
 *
 * Inbound Native -> JS events (arg0 / arg1):
 * - "rewarded_result" : JSON { requestId: number, status: "rewarded" | "dismissed" | "unavailable" }
 * - "privacy_state"   : JSON { required: boolean }
 * - "ad_ready"        : JSON { ready: boolean }
 * - "bridge_state"    : JSON { privacyRequired?: boolean, adReady?: boolean, adEnabled?: boolean }
 * - "interstitial_result" : JSON { requestId: number, status: "shown" | "unavailable" }
 * - "billing_result"  : JSON { requestId: number, status: BillingFlowStatus, owned: boolean, online: boolean }
 * - "entitlement_state" : JSON { owned: boolean, online: boolean } (unsolicited, e.g. on resume)
 */
export abstract class JsbBaseAdapter implements PlatformAdapter {
    abstract readonly id: PlatformId;
    abstract readonly capabilities: PlatformCapabilities;

    private initialized = false;
    private nextRequestId = 1;
    private pendingAd: PendingAdRequest | null = null;
    private pendingInterstitial: PendingInterstitialRequest | null = null;
    private pendingBillingQuery: PendingBillingRequest<EntitlementQueryResult> | null = null;
    private pendingBillingFlow: PendingBillingRequest<BillingFlowResult> | null = null;
    private entitlementListener: ((result: EntitlementQueryResult) => void) | null = null;
    private lastEntitlement: EntitlementQueryResult | null = null;
    private pendingBillingQueryPromise: Promise<EntitlementQueryResult> | null = null;
    private onStateChangeCb: (() => void) | null = null;

    protected privacyOptionsRequired = false;
    protected rewardedAdReady = false;
    protected rewardedAdEnabled = false;

    init(onStateChange: () => void): void {
        this.onStateChangeCb = onStateChange;
        if (this.initialized) return;
        this.initialized = true;

        try {
            if (sys.isNative && native && native.bridge) {
                native.bridge.onNative = (arg0: string, arg1?: string) => {
                    this.handleNativeEvent(arg0, arg1 ?? '');
                };
                this.queryInitialNativeState();
                native.bridge.sendToNative('bridge_ready', '');
                if (this.rewardedAdEnabled) {
                    native.bridge.sendToNative('rewarded_load', '');
                }
            }
        } catch (err) {
            console.warn(`[Platform:${this.id}] init failed:`, err);
        }
    }

    protected abstract queryInitialNativeState(): void;
    abstract isDebugBuild(): boolean;

    protected emitStateChange(): void {
        try {
            this.onStateChangeCb?.();
        } catch {
            // ignore listener error
        }
    }

    private handleNativeEvent(event: string, payload: string): void {
        try {
            const data = payload ? JSON.parse(payload) : {};
            if (event === 'rewarded_result') {
                const pending = this.pendingAd;
                if (!pending) return;
                if (typeof data.requestId === 'number' && data.requestId !== pending.id) return;
                clearTimeout(pending.timer);
                this.pendingAd = null;
                const status: RewardedAdOutcome =
                    data.status === 'rewarded' || data.status === 'dismissed' ? data.status : 'unavailable';
                pending.resolve(status);
                return;
            }
            if (event === 'privacy_state') {
                this.privacyOptionsRequired = Boolean(data.required);
                this.emitStateChange();
                return;
            }
            if (event === 'ad_ready') {
                this.rewardedAdReady = Boolean(data.ready);
                this.emitStateChange();
                return;
            }
            if (event === 'bridge_state') {
                if (typeof data.privacyRequired === 'boolean') {
                    this.privacyOptionsRequired = data.privacyRequired;
                }
                if (typeof data.adReady === 'boolean') {
                    this.rewardedAdReady = data.adReady;
                }
                if (typeof data.adEnabled === 'boolean') {
                    this.rewardedAdEnabled = data.adEnabled;
                }
                this.emitStateChange();
                return;
            }
            if (event === 'interstitial_result') {
                const pending = this.pendingInterstitial;
                if (!pending) return;
                if (typeof data.requestId === 'number' && data.requestId !== pending.id) return;
                clearTimeout(pending.timer);
                this.pendingInterstitial = null;
                pending.resolve(data.status === 'shown' ? 'shown' : 'unavailable');
                return;
            }
            if (event === 'billing_result') {
                this.handleBillingResult(data);
                return;
            }
            if (event === 'entitlement_state') {
                const result = { owned: data.owned === true, online: data.online === true };
                this.rememberEntitlement(result);
                this.deliverEntitlement(result);
            }
        } catch (err) {
            console.warn(`[Platform:${this.id}] failed to parse native event:`, event, err);
        }
    }

    isRewardedAdEnabled(): boolean {
        return this.rewardedAdEnabled;
    }

    isRewardedAdReady(): boolean {
        return this.rewardedAdEnabled && this.rewardedAdReady;
    }

    isPrivacyOptionsRequired(): boolean {
        return this.privacyOptionsRequired;
    }

    getSafeAreaRect(): SafeAreaRectLike {
        const rect = sys.getSafeAreaRect();
        return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }

    haptic(style: HapticStyle): void {
        try {
            if (sys.isNative && native && native.bridge) {
                native.bridge.sendToNative('haptic', style);
            }
        } catch {
            // ignore
        }
    }

    logEvent(name: string, params: Record<string, string | number> = {}): void {
        try {
            if (sys.isNative && native && native.bridge) {
                native.bridge.sendToNative('analytics', JSON.stringify({ name, params }));
            }
        } catch {
            // Never allow analytics failure to interrupt gameplay
        }
    }

    preloadRewardedAd(): void {
        if (!this.rewardedAdEnabled) return;
        try {
            if (sys.isNative && native && native.bridge) {
                native.bridge.sendToNative('rewarded_load', '');
            }
        } catch {
            // ignore
        }
    }

    showRewardedAd(placement: RewardedAdPlacement): Promise<RewardedAdOutcome> {
        this.logEvent('ad_rewarded_request', { placement });

        if (!this.rewardedAdEnabled || !sys.isNative || !native || !native.bridge) {
            this.logEvent('ad_rewarded_failed', { placement, reason: 'disabled' });
            return Promise.resolve('unavailable');
        }
        if (this.pendingAd) {
            return Promise.resolve('unavailable');
        }

        return new Promise((resolve) => {
            const id = this.nextRequestId++;
            const timer = setTimeout(() => {
                if (this.pendingAd && this.pendingAd.id === id) {
                    this.pendingAd = null;
                    this.logEvent('ad_rewarded_failed', { placement, reason: 'timeout' });
                    resolve('unavailable');
                }
            }, APP_CONFIG.REWARDED_AD_TIMEOUT_MS);

            this.pendingAd = {
                id,
                placement,
                timer,
                resolve: (outcome) => {
                    if (outcome === 'rewarded') {
                        this.logEvent('ad_rewarded_completed', { placement });
                    } else if (outcome === 'dismissed') {
                        this.logEvent('ad_rewarded_dismissed', { placement });
                    } else {
                        this.logEvent('ad_rewarded_failed', { placement, reason: 'unavailable' });
                    }
                    resolve(outcome);
                },
            };

            try {
                native.bridge.sendToNative('rewarded_show', JSON.stringify({ requestId: id, placement }));
            } catch {
                clearTimeout(timer);
                this.pendingAd = null;
                this.logEvent('ad_rewarded_failed', { placement, reason: 'bridge_error' });
                resolve('unavailable');
            }
        });
    }

    showPrivacyOptions(): void {
        this.logEvent('privacy_options_opened');
        try {
            if (sys.isNative && native && native.bridge) {
                native.bridge.sendToNative('privacy_options', '');
            }
        } catch {
            // ignore
        }
    }

    openPrivacyPolicy(): void {
        this.openUrl(APP_CONFIG.PRIVACY_POLICY_URL);
    }

    openUrl(url: string): void {
        try {
            if (sys.isNative && native && native.bridge) {
                native.bridge.sendToNative('open_url', url);
                return;
            }
            sys.openURL(url);
        } catch {
            // ignore
        }
    }

    // ==================== Interstitial (Android / AdMob) ====================

    protected nativeBridgeAvailable(): boolean {
        return Boolean(sys.isNative && native && native.bridge);
    }

    isInterstitialEnabled(): boolean {
        return this.id === 'android' && APP_CONFIG.INTERSTITIAL.ENABLED;
    }

    preloadInterstitial(): void {
        if (!this.isInterstitialEnabled() || !this.nativeBridgeAvailable()) return;
        try {
            native.bridge.sendToNative('interstitial_load', '');
        } catch {
            // ignore
        }
    }

    showInterstitial(placement: InterstitialPlacement): Promise<InterstitialOutcome> {
        if (!this.isInterstitialEnabled() || !this.nativeBridgeAvailable() || this.pendingInterstitial) {
            return Promise.resolve('unavailable');
        }
        this.logEvent('ad_interstitial_request', { placement });
        return new Promise((resolve) => {
            const id = this.nextRequestId++;
            const finish = (outcome: InterstitialOutcome, reason?: string) => {
                this.logEvent(outcome === 'shown' ? 'ad_interstitial_shown' : 'ad_interstitial_skipped', {
                    placement,
                    ...(reason ? { reason } : {}),
                });
                resolve(outcome);
            };
            const timer = setTimeout(() => {
                if (this.pendingInterstitial && this.pendingInterstitial.id === id) {
                    this.pendingInterstitial = null;
                    finish('unavailable', 'timeout');
                }
            }, APP_CONFIG.INTERSTITIAL.TIMEOUT_MS);
            this.pendingInterstitial = { id, timer, resolve: (outcome) => finish(outcome) };
            try {
                native.bridge.sendToNative('interstitial_show', JSON.stringify({ requestId: id, placement }));
            } catch {
                clearTimeout(timer);
                this.pendingInterstitial = null;
                finish('unavailable', 'bridge_error');
            }
        });
    }

    // ==================== Banner (Android / AdMob) ====================

    isBannerEnabled(): boolean {
        return this.id === 'android' && APP_CONFIG.BANNER.ENABLED;
    }

    showBanner(): void {
        if (!this.isBannerEnabled() || !this.nativeBridgeAvailable()) return;
        this.logEvent('ad_banner_show_request');
        try {
            native.bridge.sendToNative('banner_show', '');
        } catch {
            // ignore
        }
    }

    hideBanner(): void {
        // Only Android implements the banner bridge; skip other native shells.
        if (!this.isBannerEnabled() || !this.nativeBridgeAvailable()) return;
        try {
            native.bridge.sendToNative('banner_hide', '');
        } catch {
            // ignore
        }
    }

    // ==================== Google Play Billing (remove_ads) ====================

    isBillingSupported(): boolean {
        return this.id === 'android';
    }

    onEntitlementChange(listener: (result: EntitlementQueryResult) => void): void {
        this.entitlementListener = listener;
        // Replay the latest ownership result in case it arrived before the game registered.
        const last = this.lastEntitlement;
        if (last) {
            setTimeout(() => {
                try {
                    listener(last);
                } catch {
                    // ignore listener error
                }
            }, 0);
        }
    }

    private rememberEntitlement(result: EntitlementQueryResult): void {
        // Only an online answer from Google Play is authoritative enough to replay later.
        if (result.online) this.lastEntitlement = result;
    }

    private deliverEntitlement(result: EntitlementQueryResult): void {
        try {
            this.entitlementListener?.(result);
        } catch {
            // ignore listener error
        }
        this.emitStateChange();
    }

    private handleBillingResult(data: Record<string, unknown>): void {
        const requestId = typeof data.requestId === 'number' ? data.requestId : -1;
        const owned = data.owned === true;
        const online = data.online === true;
        const query = this.pendingBillingQuery;
        if (query && query.id === requestId) {
            clearTimeout(query.timer);
            this.pendingBillingQuery = null;
            this.pendingBillingQueryPromise = null;
            const result = { owned, online };
            this.rememberEntitlement(result);
            query.resolve(result);
            return;
        }
        if (requestId === 0) {
            // Unsolicited ownership sync from native (launch / resume).
            this.rememberEntitlement({ owned, online });
            this.deliverEntitlement({ owned, online });
            return;
        }
        const flow = this.pendingBillingFlow;
        if (flow && flow.id === requestId) {
            clearTimeout(flow.timer);
            this.pendingBillingFlow = null;
            const raw = data.status as BillingFlowStatus;
            if (owned) this.rememberEntitlement({ owned: true, online: true });
            flow.resolve({ status: BILLING_STATUSES.includes(raw) ? raw : 'error', owned });
        }
    }

    queryRemoveAdsEntitlement(): Promise<EntitlementQueryResult> {
        if (!this.isBillingSupported() || !this.nativeBridgeAvailable()) {
            return Promise.resolve({ owned: false, online: false });
        }
        if (this.pendingBillingQuery && this.pendingBillingQueryPromise) {
            // Share the in-flight query instead of reporting a spurious offline result.
            return this.pendingBillingQueryPromise;
        }
        const promise = new Promise<EntitlementQueryResult>((resolve) => {
            const id = this.nextRequestId++;
            const timer = setTimeout(() => {
                if (this.pendingBillingQuery && this.pendingBillingQuery.id === id) {
                    this.pendingBillingQuery = null;
                    this.pendingBillingQueryPromise = null;
                    resolve({ owned: false, online: false });
                }
            }, APP_CONFIG.BILLING.QUERY_TIMEOUT_MS);
            this.pendingBillingQuery = { id, timer, resolve };
            try {
                native.bridge.sendToNative('billing_query', JSON.stringify({ requestId: id }));
            } catch {
                clearTimeout(timer);
                this.pendingBillingQuery = null;
                this.pendingBillingQueryPromise = null;
                resolve({ owned: false, online: false });
            }
        });
        this.pendingBillingQueryPromise = promise;
        void promise.then(() => {
            if (this.pendingBillingQueryPromise === promise && !this.pendingBillingQuery) {
                this.pendingBillingQueryPromise = null;
            }
        });
        return promise;
    }

    private billingFlow(command: 'billing_purchase' | 'billing_restore'): Promise<BillingFlowResult> {
        if (!this.isBillingSupported() || !this.nativeBridgeAvailable()) {
            return Promise.resolve({ status: 'unavailable', owned: false });
        }
        if (this.pendingBillingFlow) {
            return Promise.resolve({ status: 'error', owned: false });
        }
        return new Promise((resolve) => {
            const id = this.nextRequestId++;
            const timer = setTimeout(() => {
                if (this.pendingBillingFlow && this.pendingBillingFlow.id === id) {
                    this.pendingBillingFlow = null;
                    resolve({ status: 'error', owned: false });
                }
            }, APP_CONFIG.BILLING.TIMEOUT_MS);
            this.pendingBillingFlow = { id, timer, resolve };
            try {
                native.bridge.sendToNative(
                    command,
                    JSON.stringify({ requestId: id, productId: APP_CONFIG.BILLING.REMOVE_ADS_PRODUCT_ID }),
                );
            } catch {
                clearTimeout(timer);
                this.pendingBillingFlow = null;
                resolve({ status: 'error', owned: false });
            }
        });
    }

    purchaseRemoveAds(): Promise<BillingFlowResult> {
        this.logEvent('iap_remove_ads_purchase_request');
        return this.billingFlow('billing_purchase');
    }

    restorePurchases(): Promise<BillingFlowResult> {
        this.logEvent('iap_restore_request');
        return this.billingFlow('billing_restore');
    }
}
