import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
// Registers the extensionless .ts resolve hook used by AdPolicy/AppConfig imports.
import './core.mjs';
import { ADMOB_IDS, ADMOB_STRING_NAMES, checkGradleAdmobIds } from './admob-config.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const {
    isBannerLevelEligible,
    shouldShowBanner,
} = await import('../assets/scripts/platform/AdPolicy.ts');
const { APP_CONFIG } = await import('../assets/scripts/platform/AppConfig.ts');

assert.equal(APP_CONFIG.BANNER.ENABLED, true);
assert.equal(APP_CONFIG.BANNER.FREE_LEVEL_COUNT, 10);
assert.equal(APP_CONFIG.BANNER.SHOW_CHANCE, 0.4);

// Levels 1–10 (indices 0–9) never eligible; Lv. 11 (index 10) and above are.
for (let i = 0; i < 10; i++) {
    assert.equal(isBannerLevelEligible(i), false, `level index ${i} (Lv. ${i + 1}) blocked`);
    assert.equal(shouldShowBanner(i, false, true, 1, () => 0), false, `no banner on Lv. ${i + 1}`);
}
assert.equal(isBannerLevelEligible(10), true, 'Lv. 11 eligible');
assert.equal(isBannerLevelEligible(11), true, 'Lv. 12 eligible');

// remove_ads suppresses even when chance is 100% and RNG would pass.
assert.equal(shouldShowBanner(10, true, true, 1, () => 0), false, 'remove_ads blocks');
assert.equal(shouldShowBanner(10, false, false, 1, () => 0), false, 'disabled blocks');

// Probability gate: inject RNG.
assert.equal(shouldShowBanner(10, false, true, 0.4, () => 0.39), true, 'roll below chance shows');
assert.equal(shouldShowBanner(10, false, true, 0.4, () => 0.4), false, 'roll at chance boundary hides');
assert.equal(shouldShowBanner(10, false, true, 0.4, () => 0.99), false, 'roll above chance hides');
assert.equal(shouldShowBanner(10, false, true, 0, () => 0), false, 'zero chance never shows');
assert.equal(shouldShowBanner(10, false, true, 1, () => 0.99), true, 'chance >= 1 always shows');

// Debug / release banner unit IDs
assert.equal(ADMOB_IDS.debug.admob_banner_ad_unit_id, 'ca-app-pub-3940256099942544/6300978111');
assert.equal(ADMOB_IDS.release.admob_banner_ad_unit_id, 'ca-app-pub-4760444532791306/3211543031');
assert.ok(ADMOB_STRING_NAMES.includes('admob_banner_ad_unit_id'));

const gradle = readFileSync(join(root, 'native/engine/android/app/build.gradle'), 'utf8');
assert.deepEqual(checkGradleAdmobIds(gradle), [], 'banner debug/release resValue mismatch');
assert.ok(gradle.includes('ca-app-pub-3940256099942544/6300978111'), 'debug banner id in gradle');
assert.ok(gradle.includes('ca-app-pub-4760444532791306/3211543031'), 'release banner id in gradle');
assert.ok((gradle.match(/admob_banner_ad_unit_id/g) || []).length >= 2, 'banner resValue in both buildTypes');

const keep = readFileSync(join(root, 'native/engine/android/res/raw/keep.xml'), 'utf8');
assert.match(keep, /admob_banner_ad_unit_id/);

const admobXml = readFileSync(join(root, 'native/engine/android/res/values/admob_config.xml'), 'utf8');
assert.doesNotMatch(admobXml, /<string\b[^>]*name="admob_banner_ad_unit_id"/);

const psm = readFileSync(
    join(root, 'native/engine/android/app/src/com/cocos/game/PlayServicesManager.java'),
    'utf8',
);
assert.match(psm, /showBannerAd/);
assert.match(psm, /hideBannerAd/);
assert.match(psm, /admob_banner_ad_unit_id/);

const activity = readFileSync(
    join(root, 'native/engine/android/app/src/com/cocos/game/AppActivity.java'),
    'utf8',
);
assert.match(activity, /banner_show/);
assert.match(activity, /banner_hide/);

console.log('Banner eligibility / probability / AdMob ID checks passed.');
