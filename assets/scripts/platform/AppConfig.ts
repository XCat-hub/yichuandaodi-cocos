/**
 * Central release configuration shared across Android, iOS, WeChat Mini Game, and Web.
 * Native SDK secrets & AdMob IDs stay in each platform's native config files rather than here.
 */
export const APP_CONFIG = {
    /** Number of tutorial levels (0-indexed: levels 0 and 1 -> Lv. 1 and Lv. 2) where hints are free. */
    FREE_HINT_LEVEL_COUNT: 2,

    /** Hosted privacy policy URL opened from Help & Settings on Android / iOS / Web. */
    PRIVACY_POLICY_URL: 'https://docs.google.com/document/d/1n2xkW0SusUWd_jFpgbrQneCRAwHvDAdaMaKb6_EzNMo/view',

    /** Timeout (ms) waiting for a rewarded ad callback before unlocking UI safely. */
    REWARDED_AD_TIMEOUT_MS: 90_000,

    /** Rewarded video usage caps (Google Play ads + remove_ads plan). */
    REWARDED: {
        /** Ad-based hints per level; once reached, further hints on that level are free. */
        MAX_AD_HINTS_PER_LEVEL: 3,
        /** Ad-based rescues per round (attempt); once reached, further rescues in that round are free. */
        MAX_AD_RESCUES_PER_ROUND: 2,
        /** Free undos allowed at the start of each round before an ad is required. */
        FREE_UNDOS_PER_ROUND: 2,
        /** Number of undos unlocked per completed rewarded video. */
        UNDOS_PER_AD: 3,
        /** Ad-based undo unlocks per round; once reached, further undos in that round are free. */
        MAX_AD_UNDOS_PER_ROUND: 2,
    },

    /** Interstitial pacing (Google Play). */
    INTERSTITIAL: {
        /** Master switch for interstitial ads. */
        ENABLED: true,
        /** No interstitials while the just-finished level is within the first N levels (chapter 1 = levels 1-10). */
        FREE_LEVEL_COUNT: 10,
        /** No interstitial during the first N ms after launch. */
        LAUNCH_GRACE_MS: 60_000,
        /** Minimum time since the previous interstitial (or completed rewarded video). */
        MIN_INTERVAL_MS: 120_000,
        /** Minimum completed levels since the previous interstitial (or completed rewarded video). */
        MIN_COMPLETED_LEVELS: 3,
        /** Levels completed after a rewarded video during which no interstitial is shown. */
        LEVELS_AFTER_REWARDED: 2,
        /** Also show interstitials after tapping 重来 / Restart on the fail dialog. */
        SHOW_ON_FAIL_RESTART: true,
        /** Timeout (ms) waiting for an interstitial callback before continuing to the next round. */
        TIMEOUT_MS: 120_000,
    },

    /**
     * Banner ads (Google Play / AdMob).
     * Levels 1–10 (0-based indices 0–9) never show a banner; from Lv. 11 (index >= FREE_LEVEL_COUNT) a
     * banner may appear with SHOW_CHANCE probability, rolled once when the level starts.
     */
    BANNER: {
        /** Master switch for banner ads. */
        ENABLED: true,
        /** No banners while the current level index is within the first N levels (levels 1–10). */
        FREE_LEVEL_COUNT: 10,
        /** Probability [0, 1] of showing a banner when the level is eligible. Rolled once per level start. */
        SHOW_CHANCE: 0.4,
    },

    /** Google Play Billing one-time product that removes ads. */
    BILLING: {
        REMOVE_ADS_PRODUCT_ID: 'remove_ads',
        /** Local cache key for the remove_ads entitlement (kept separate from the progress save). */
        ENTITLEMENT_STORAGE_KEY: 'yichuandaodi_remove_ads_v1',
        /** Timeout (ms) waiting for a purchase / restore callback. */
        TIMEOUT_MS: 300_000,
        /** Timeout (ms) waiting for an entitlement query. */
        QUERY_TIMEOUT_MS: 20_000,
    },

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
