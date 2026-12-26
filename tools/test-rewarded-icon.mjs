import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';

const [gameApp, i18n, assetLoader] = await Promise.all([
    readFile(new URL('../assets/scripts/GameApp.ts', import.meta.url), 'utf8'),
    readFile(new URL('../assets/scripts/core/I18n.ts', import.meta.url), 'utf8'),
    readFile(new URL('../assets/scripts/view/AssetLoader.ts', import.meta.url), 'utf8'),
]);

for (const rel of [
    '../tools/art/icon_video_warm.svg',
    '../tools/art/icon_video_light.svg',
    '../assets/resources/textures/icon_video_warm.png',
    '../assets/resources/textures/icon_video_warm.png.meta',
    '../assets/resources/textures/icon_video_light.png',
    '../assets/resources/textures/icon_video_light.png.meta',
]) {
    await access(new URL(rel, import.meta.url));
}

assert.doesNotMatch(gameApp, /AdBadge|AdTag|adTag|广告|createRewardedVideoIcon/);
assert.doesNotMatch(i18n, /adTag|lossWatchAdRescue:\s*'▶\s/);
assert.match(i18n, /lossWatchAdRescue:\s*'Watch Ad · Rescue'/);
assert.match(i18n, /lossWatchAdRescue:\s*'看广告救援'/);
assert.match(i18n, /hintConfirmWatchAd:\s*'Watch Ad · Hint'/);
assert.match(i18n, /hintConfirmWatchAd:\s*'看广告获取提示'/);
assert.match(assetLoader, /'icon_video_warm'/);
assert.match(assetLoader, /'icon_video_light'/);
assert.match(gameApp, /this\.assets\.get\('icon_video_warm'\)/);
assert.match(gameApp, /this\.assets\.get\('icon_video_light'\)/);
assert.match(gameApp, /this\.showHintConfirmDialog\(\)/);
assert.match(gameApp, /private showHintConfirmDialog\(\)/);
assert.match(gameApp, /this\.hintAdIcon\.active\s*=\s*hintNeedsAd/);
assert.match(gameApp, /this\.undoAdIcon\.active\s*=\s*undoNeedsAd/);
assert.match(gameApp, /const hintNeedsAd\s*=\s*this\.hintNeedsAd\(\)/);
assert.match(gameApp, /const undoNeedsAd\s*=\s*this\.session\.steps > 0 && this\.undoNeedsAd\(\)/);
assert.match(gameApp, /const undoDialogNeedsAd\s*=\s*this\.undoNeedsAd\(\)/);
assert.match(gameApp, /const rescueNeedsAd\s*=\s*this\.rescueNeedsAd\(\)/);

console.log('Rewarded video icon checks passed.');
