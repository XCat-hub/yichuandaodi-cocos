import { native, sys } from 'cc';
import { APP_CONFIG } from './AppConfig';

export type HapticStyle = 'light' | 'medium' | 'heavy' | 'success' | 'error';
export type RewardedAdPlacement = 'hint' | 'rescue';
export type RewardedAdOutcome = 'rewarded' | 'dismissed' | 'unavailable';

const WEB_VIBRATE_MS: Record<HapticStyle, number | number[]> = {
    light: 10,
    medium: 22,
    heavy: 38,
    success: [16, 40, 26],
    error: [30, 40, 30],
};

interface PendingAdRequest {
    id: number;
    placement: RewardedAdPlacement;
    resolve: (outcome: RewardedAdOutcome) => void;
    timer: ReturnType<typeof setTimeout>;
}

/**
 * Unified native platform bridge for Android / iOS (JSB Bridge) with safe Web/Editor fallbacks.
 *
 * Outbound JS -> Native commands (arg0 / arg1):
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
 */
export class NativeBridge {
    private static initialized = false;
    private static nextRequestId = 1;
    private static pendingAd: PendingAdRequest | null = null;
    private static privacyOptionsRequired = false;
    private static rewardedAdReady = false;
    private static stateListeners = new Set<() => void>();

    static init(): void {
        if (this.initialized) return;
        this.initialized = true;

        try {
            if (sys.isNative && native && native.bridge) {
                native.bridge.onNative = (arg0: string, arg1?: string) => {
                    this.handleNativeEvent(arg0, arg1 ?? '');
                };
                // Query initial UMP privacy options state and ad readiness from Android
                if (sys.os === sys.OS.ANDROID && native.reflection) {
                    try {
                        this.privacyOptionsRequired = Boolean(
                            native.reflection.callStaticMethod(
                                'com/cocos/game/AppActivity',
                                'isPrivacyOptionsRequired',
                                '()Z',
                            ),
                        );
                        this.rewardedAdReady = Boolean(
                            native.reflection.callStaticMethod(
                                'com/cocos/game/AppActivity',
                                'isRewardedAdReady',
                                '()Z',
                            ),
                        );
                    } catch {
                        // Older native shell without PlayServicesManager
                    }
                }
                native.bridge.sendToNative('rewarded_load', '');
            }
        } catch (err) {
            console.warn('[NativeBridge] init failed:', err);
        }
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

    private static handleNativeEvent(event: string, payload: string): void {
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
            }
        } catch (err) {
            console.warn('[NativeBridge] failed to parse native event:', event, err);
        }
    }

    static isDebugBuild(): boolean {
        try {
            if (sys.isNative && sys.os === sys.OS.ANDROID && native && native.reflection) {
                return Boolean(
                    native.reflection.callStaticMethod('com/cocos/game/AppActivity', 'isDebugBuild', '()Z'),
                );
            }
        } catch {
            // Silently ignore if native reflection is unavailable
        }
        return false;
    }

    static isNativeAdPlatform(): boolean {
        return sys.isNative && (sys.os === sys.OS.ANDROID || sys.os === sys.OS.IOS);
    }

    static isRewardedAdReady(): boolean {
        if (!this.isNativeAdPlatform()) return true;
        return this.rewardedAdReady;
    }

    static isPrivacyOptionsRequired(): boolean {
        return this.privacyOptionsRequired;
    }

    static haptic(style: HapticStyle): void {
        try {
            if (sys.isNative && native && native.bridge) {
                native.bridge.sendToNative('haptic', style);
                return;
            }
            if (sys.isBrowser && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                navigator.vibrate(WEB_VIBRATE_MS[style]);
            }
        } catch {
            // Silently ignore if vibration is unsupported or restricted
        }
    }

    static logEvent(name: string, params: Record<string, string | number> = {}): void {
        try {
            if (sys.isNative && native && native.bridge) {
                native.bridge.sendToNative('analytics', JSON.stringify({ name, params }));
                return;
            }
            // Helpful in browser/editor preview for verifying event instrumentation
            if (typeof console !== 'undefined' && console.debug) {
                console.debug('[Analytics]', name, params);
            }
        } catch {
            // Never allow analytics failure to interrupt gameplay
        }
    }

    static preloadRewardedAd(): void {
        try {
            if (this.isNativeAdPlatform() && native && native.bridge) {
                native.bridge.sendToNative('rewarded_load', '');
            }
        } catch {
            // ignore
        }
    }

    static showRewardedAd(placement: RewardedAdPlacement): Promise<RewardedAdOutcome> {
        this.init();
        this.logEvent('ad_rewarded_request', { placement });

        // Browser / Cocos Editor preview fallback: grant reward immediately so designers can test full flow
        if (!this.isNativeAdPlatform() || !native || !native.bridge) {
            return new Promise((resolve) => {
                setTimeout(() => {
                    this.logEvent('ad_rewarded_completed', { placement, simulated: 1 });
                    resolve('rewarded');
                }, 250);
            });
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

    static showPrivacyOptions(): void {
        this.logEvent('privacy_options_opened');
        try {
            if (this.isNativeAdPlatform() && native && native.bridge) {
                native.bridge.sendToNative('privacy_options', '');
            }
        } catch {
            // ignore
        }
    }

    static openUrl(url: string): void {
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
