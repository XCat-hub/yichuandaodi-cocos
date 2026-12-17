/**
 * Central release configuration shared across Android, iOS, WeChat Mini Game, and Web.
 * Native SDK secrets & AdMob IDs stay in each platform's native config files rather than here.
 */
export const APP_CONFIG = {
    /** Number of tutorial levels (0-indexed: levels 0 and 1 -> Lv. 1 and Lv. 2) where hints are free. */
    FREE_HINT_LEVEL_COUNT: 2,

    /** Minimum unlocked level index (0-indexed: 5 -> Lv. 6) before showing the Daily red notification dot. */
    DAILY_BADGE_UNLOCK_LEVEL: 5,

    /** Hosted privacy policy URL opened from Help & Settings on Android / iOS / Web. */
    PRIVACY_POLICY_URL: 'https://example.com/fruit-skewer/privacy-policy.html',

    /** Timeout (ms) waiting for a rewarded ad callback before unlocking UI safely. */
    REWARDED_AD_TIMEOUT_MS: 90_000,

    /** WeChat Mini Game JS-side configuration. */
    WECHAT: {
        /**
         * Rewarded video ad unit ID from WeChat Mini Game traffic-owner console (e.g. 'adunit-xxxxxxxx').
         * Leave empty before monetization is activated; hints/rescue gracefully skip ads when empty.
         */
        REWARDED_AD_UNIT_ID: '',
        /** Extra clearance (in CSS px) below the WeChat top-right capsule button. */
        CAPSULE_MARGIN_PX: 8,
        /** Default share card title for wx.onShareAppMessage / wx.shareAppMessage. */
        SHARE_TITLE: '一串到底 · 横竖一滑，三连清盘！',
    },
} as const;

export function requiresAdForHint(levelIndex: number): boolean {
    return levelIndex >= APP_CONFIG.FREE_HINT_LEVEL_COUNT;
}

export function shouldUseRewardedAdForHint(levelIndex: number, adEnabled: boolean): boolean {
    return adEnabled && requiresAdForHint(levelIndex);
}
