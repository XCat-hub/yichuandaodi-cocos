import { native, sys } from 'cc';
import { APP_CONFIG } from '../AppConfig';
import type {
    HapticStyle,
    PlatformAdapter,
    PlatformCapabilities,
    PlatformId,
    RewardedAdOutcome,
    RewardedAdPlacement,
    SafeAreaRectLike,
} from '../PlatformTypes';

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
 *
 * Inbound Native -> JS events (arg0 / arg1):
 * - "rewarded_result" : JSON { requestId: number, status: "rewarded" | "dismissed" | "unavailable" }
 * - "privacy_state"   : JSON { required: boolean }
 * - "ad_ready"        : JSON { ready: boolean }
 * - "bridge_state"    : JSON { privacyRequired?: boolean, adReady?: boolean, adEnabled?: boolean }
 */
export abstract class JsbBaseAdapter implements PlatformAdapter {
    abstract readonly id: PlatformId;
    abstract readonly capabilities: PlatformCapabilities;

    private initialized = false;
    private nextRequestId = 1;
    private pendingAd: PendingAdRequest | null = null;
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
}
