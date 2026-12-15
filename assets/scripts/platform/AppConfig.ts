/**
 * Central release configuration for Google Play Store monetization & compliance.
 * Update PRIVACY_POLICY_URL once you host docs/privacy-policy.html (e.g. via GitHub Pages).
 */
export const APP_CONFIG = {
    /** Number of tutorial levels (0-indexed: levels 0 and 1 -> Lv. 1 and Lv. 2) where hints are free. */
    FREE_HINT_LEVEL_COUNT: 2,

    /** Hosted privacy policy URL opened from the in-game Help & Settings dialog. */
    PRIVACY_POLICY_URL: 'https://example.com/fruit-skewer/privacy-policy.html',

    /** Timeout (ms) waiting for a native rewarded ad callback before unlocking UI safely. */
    REWARDED_AD_TIMEOUT_MS: 90_000,
} as const;

export function requiresAdForHint(levelIndex: number): boolean {
    return levelIndex >= APP_CONFIG.FREE_HINT_LEVEL_COUNT;
}
