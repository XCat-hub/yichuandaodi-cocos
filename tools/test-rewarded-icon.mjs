import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [gameApp, i18n, drawHelper] = await Promise.all([
    readFile(new URL('../assets/scripts/GameApp.ts', import.meta.url), 'utf8'),
    readFile(new URL('../assets/scripts/core/I18n.ts', import.meta.url), 'utf8'),
    readFile(new URL('../assets/scripts/view/DrawHelper.ts', import.meta.url), 'utf8'),
]);

assert.doesNotMatch(gameApp, /AdBadge|AdTag|adTag|广告/);
assert.doesNotMatch(i18n, /adTag|lossWatchAdRescue:\s*'▶\s/);
assert.match(i18n, /lossWatchAdRescue:\s*'Watch Ad · Rescue'/);
assert.match(i18n, /lossWatchAdRescue:\s*'看广告救援'/);
assert.match(gameApp, /createRewardedVideoIcon\(btn,\s*28,\s*'warm'\)/);
assert.match(gameApp, /createRewardedVideoIcon\(rescueBtn,\s*(?:40|rescueIconSize),\s*'light'\)/);
assert.match(gameApp, /this\.hintAdIcon\.active\s*=\s*hintNeedsAd/);
assert.match(gameApp, /const hintNeedsAd\s*=\s*this\.hintNeedsAd\(\)/);
assert.match(gameApp, /const rescueNeedsAd\s*=\s*this\.rescueNeedsAd\(\)/);
assert.match(gameApp, /this\.hintNeedsAd\(\)/);
assert.match(gameApp, /this\.rescueNeedsAd\(\)/);
assert.match(drawHelper, /export function createRewardedVideoIcon/);

console.log('Rewarded video icon checks passed.');
