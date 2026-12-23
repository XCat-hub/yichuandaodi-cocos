import { sys, view } from 'cc';
import { APP_CONFIG } from '../AppConfig';
import {
    applyTopSafeInset,
    type HapticStyle,
    type PlatformAdapter,
    type PlatformCapabilities,
    type PlatformId,
    type RewardedAdOutcome,
    type BillingFlowResult,
    type EntitlementQueryResult,
    type InterstitialOutcome,
    type InterstitialPlacement,
    type RewardedAdPlacement,
    type SafeAreaRectLike,
} from '../PlatformTypes';

interface WxRewardedVideoAd {
    load(): Promise<void>;
    show(): Promise<void>;
    onLoad(cb: () => void): void;
    onError(cb: (err: unknown) => void): void;
    onClose(cb: (res?: { isEnded?: boolean }) => void): void;
}

interface WxMenuButtonRect {
    top: number;
    bottom: number;
    left: number;
    right: number;
    width: number;
    height: number;
}

interface WeChatMiniGameAPI {
    vibrateShort?(opts: { type?: 'heavy' | 'medium' | 'light' }): void;
    vibrateLong?(): void;
    reportEvent?(eventId: string, data?: Record<string, string | number>): void;
    openPrivacyContract?(opts?: { success?: () => void; fail?: (err: unknown) => void }): void;
    setInnerAudioOption?(opts: { obeyMuteSwitch?: boolean; mixWithOther?: boolean }): void;
    showShareMenu?(opts: { withShareTicket?: boolean; menus?: string[] }): void;
    onShareAppMessage?(cb: () => { title: string; imageUrl?: string; query?: string }): void;
    shareAppMessage?(opts: { title: string; imageUrl?: string; query?: string }): void;
    createRewardedVideoAd?(opts: { adUnitId: string }): WxRewardedVideoAd;
    getMenuButtonBoundingClientRect?(): WxMenuButtonRect;
    getWindowInfo?(): { windowWidth?: number; windowHeight?: number };
    getSystemInfoSync?(): { windowWidth?: number; windowHeight?: number; language?: string };
    getAccountInfoSync?(): { miniProgram?: { envVersion?: 'develop' | 'trial' | 'release' } };
}

function getWx(): WeChatMiniGameAPI | null {
    const g = globalThis as unknown as { wx?: WeChatMiniGameAPI };
    return g && g.wx ? g.wx : null;
}

export class WeChatAdapter implements PlatformAdapter {
    readonly id: PlatformId = 'wechat';
    readonly capabilities: PlatformCapabilities = {
        exitOnBack: false,
        privacyPolicyMode: 'wechat_contract',
        shareSupported: true,
    };

    private initialized = false;
    private onStateChangeCb: (() => void) | null = null;
    private rewardedAd: WxRewardedVideoAd | null = null;
    private rewardedAdReady = false;
    private pendingResolve: ((outcome: RewardedAdOutcome) => void) | null = null;
    private pendingTimer: ReturnType<typeof setTimeout> | null = null;

    init(onStateChange: () => void): void {
        this.onStateChangeCb = onStateChange;
        if (this.initialized) return;
        this.initialized = true;

        const wx = getWx();
        if (!wx) return;

        try {
            wx.setInnerAudioOption?.({ obeyMuteSwitch: true });
        } catch {
            // ignore
        }

        try {
            wx.showShareMenu?.({ menus: ['shareAppMessage', 'shareTimeline'] });
            wx.onShareAppMessage?.(() => ({ title: APP_CONFIG.WECHAT.SHARE_TITLE }));
        } catch {
            // ignore
        }

        this.ensureRewardedAd();
    }

    private ensureRewardedAd(): WxRewardedVideoAd | null {
        if (this.rewardedAd) return this.rewardedAd;
        const adUnitId = APP_CONFIG.WECHAT.REWARDED_AD_UNIT_ID;
        const wx = getWx();
        if (!adUnitId || !wx || !wx.createRewardedVideoAd) return null;

        try {
            const ad = wx.createRewardedVideoAd({ adUnitId });
            ad.onLoad(() => {
                this.rewardedAdReady = true;
                this.onStateChangeCb?.();
            });
            ad.onError((err) => {
                console.warn('[Platform:wechat] rewarded ad error:', err);
                this.rewardedAdReady = false;
                this.finishPendingAd('unavailable');
                this.onStateChangeCb?.();
            });
            ad.onClose((res) => {
                // WeChat base lib < 2.1.0 returns undefined -> treat as completed per official docs
                const completed = !res || res.isEnded !== false;
                this.finishPendingAd(completed ? 'rewarded' : 'dismissed');
            });
            this.rewardedAd = ad;
            return ad;
        } catch (err) {
            console.warn('[Platform:wechat] createRewardedVideoAd failed:', err);
            return null;
        }
    }

    private finishPendingAd(outcome: RewardedAdOutcome): void {
        if (this.pendingTimer) {
            clearTimeout(this.pendingTimer);
            this.pendingTimer = null;
        }
        const resolve = this.pendingResolve;
        this.pendingResolve = null;
        if (resolve) {
            resolve(outcome);
        }
    }

    isDebugBuild(): boolean {
        try {
            const env = getWx()?.getAccountInfoSync?.()?.miniProgram?.envVersion;
            return env === 'develop' || env === 'trial';
        } catch {
            return false;
        }
    }

    isRewardedAdEnabled(): boolean {
        return Boolean(APP_CONFIG.WECHAT.REWARDED_AD_UNIT_ID);
    }

    isRewardedAdReady(): boolean {
        return this.isRewardedAdEnabled() && this.rewardedAdReady;
    }

    isPrivacyOptionsRequired(): boolean {
        return false;
    }

    getSafeAreaRect(): SafeAreaRectLike {
        const raw = sys.getSafeAreaRect();
        const vis = view.getVisibleSize();
        const safe: SafeAreaRectLike = { x: raw.x, y: raw.y, width: raw.width, height: raw.height };

        try {
            const wx = getWx();
            const menu = wx?.getMenuButtonBoundingClientRect?.();
            const winHeight =
                wx?.getWindowInfo?.()?.windowHeight ?? wx?.getSystemInfoSync?.()?.windowHeight ?? 0;
            if (menu && menu.bottom > 0 && winHeight > 0 && vis.height > 0) {
                const topInsetCss = menu.bottom + APP_CONFIG.WECHAT.CAPSULE_MARGIN_PX;
                const topInsetVis = (topInsetCss / winHeight) * vis.height;
                return applyTopSafeInset(safe, vis.width, vis.height, topInsetVis);
            }
        } catch {
            // Fall back to default SafeAreaRect
        }

        return safe;
    }

    haptic(style: HapticStyle): void {
        try {
            const wx = getWx();
            if (!wx?.vibrateShort) return;
            const type: 'light' | 'medium' | 'heavy' =
                style === 'heavy' || style === 'error'
                    ? 'heavy'
                    : style === 'medium' || style === 'success'
                        ? 'medium'
                        : 'light';
            wx.vibrateShort({ type });
        } catch {
            // ignore
        }
    }

    logEvent(name: string, params: Record<string, string | number> = {}): void {
        try {
            getWx()?.reportEvent?.(name, params);
        } catch {
            // ignore
        }
    }

    preloadRewardedAd(): void {
        const ad = this.ensureRewardedAd();
        if (!ad) return;
        ad.load().catch(() => {
            this.rewardedAdReady = false;
        });
    }

    showRewardedAd(placement: RewardedAdPlacement): Promise<RewardedAdOutcome> {
        this.logEvent('ad_rewarded_request', { placement });
        const ad = this.ensureRewardedAd();
        if (!ad || this.pendingResolve) {
            this.logEvent('ad_rewarded_failed', { placement, reason: 'unavailable' });
            return Promise.resolve('unavailable');
        }

        return new Promise((resolve) => {
            this.pendingResolve = (outcome) => {
                if (outcome === 'rewarded') {
                    this.logEvent('ad_rewarded_completed', { placement });
                } else if (outcome === 'dismissed') {
                    this.logEvent('ad_rewarded_dismissed', { placement });
                } else {
                    this.logEvent('ad_rewarded_failed', { placement, reason: 'unavailable' });
                }
                resolve(outcome);
            };
            this.pendingTimer = setTimeout(() => {
                this.logEvent('ad_rewarded_failed', { placement, reason: 'timeout' });
                this.finishPendingAd('unavailable');
            }, APP_CONFIG.REWARDED_AD_TIMEOUT_MS);

            ad.show().catch(() => {
                ad.load()
                    .then(() => ad.show())
                    .catch(() => {
                        this.finishPendingAd('unavailable');
                    });
            });
        });
    }

    showPrivacyOptions(): void {
        // Not applicable on WeChat Mini Game
    }

    openPrivacyPolicy(): void {
        try {
            getWx()?.openPrivacyContract?.({});
        } catch {
            // ignore
        }
    }

    openUrl(_url: string): void {
        // WeChat Mini Game does not allow arbitrary external browser redirects.
    }

    share(title = APP_CONFIG.WECHAT.SHARE_TITLE): void {
        try {
            getWx()?.shareAppMessage?.({ title });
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
