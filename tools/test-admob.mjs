// 检查 Android AdMob ID 是否按 debug/release 分离，且不会与 values XML 产生同名资源冲突。
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    ADMOB_IDS,
    ADMOB_STRING_NAMES,
    checkGradleAdmobIds,
    cleanExportedAdmobResources,
    prepareExportedAdmobConfig,
    stripAdmobStrings,
} from './admob-config.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const android = join(root, 'native/engine/android');

function walk(dir, out = []) {
    for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p, out);
        else out.push(p);
    }
    return out;
}

// 1. 仓库 native 资源中不能再定义这些 AdMob string。
for (const file of walk(join(android, 'res'))) {
    if (!file.endsWith('.xml')) continue;
    const xml = readFileSync(file, 'utf8');
    for (const name of ADMOB_STRING_NAMES) {
        assert.ok(!new RegExp('<string\\b[^>]*name\\s*=\\s*"' + name + '"').test(xml), file + ' 不应定义 ' + name);
    }
}

// 2. app/build.gradle 在 debug/release 中分别用 resValue 定义测试 ID 与生产 ID。
const gradle = readFileSync(join(android, 'app/build.gradle'), 'utf8');
assert.deepEqual(checkGradleAdmobIds(gradle), [], 'app/build.gradle AdMob resValue 配置不正确');
assert.deepEqual(ADMOB_IDS.debug, {
    admob_app_id: 'ca-app-pub-3940256099942544~3347511713',
    admob_rewarded_ad_unit_id: 'ca-app-pub-3940256099942544/5224354917',
    admob_interstitial_ad_unit_id: 'ca-app-pub-3940256099942544/1033173712',
    admob_banner_ad_unit_id: 'ca-app-pub-3940256099942544/6300978111',
});
assert.deepEqual(ADMOB_IDS.release, {
    admob_app_id: 'ca-app-pub-4760444532791306~1511765784',
    admob_rewarded_ad_unit_id: 'ca-app-pub-4760444532791306/4431085936',
    admob_interstitial_ad_unit_id: 'ca-app-pub-4760444532791306/6264885663',
    admob_banner_ad_unit_id: 'ca-app-pub-4760444532791306/3211543031',
});
// 旧配置（没有 resValue）应被判定为不合格。
assert.ok(checkGradleAdmobIds('android { buildTypes { release { } debug { } } }').length >= 8);

// 3. Manifest 通过 @string/admob_app_id 读取 App ID。
const manifest = readFileSync(join(android, 'app/AndroidManifest.xml'), 'utf8');
assert.match(manifest, /com\.google\.android\.gms\.ads\.APPLICATION_ID"\s+android:value="@string\/admob_app_id"/);

// 4. release 开启 shrinkResources，必须保留按名字读取的 AdMob string。
const keep = join(android, 'res/raw/keep.xml');
assert.ok(existsSync(keep), '缺少 res/raw/keep.xml');
const keepXml = readFileSync(keep, 'utf8');
for (const name of ADMOB_STRING_NAMES) assert.ok(keepXml.includes('@string/' + name), 'keep.xml 应保留 ' + name);
assert.match(gradle, /shrinkResources true/);

// 5. tools/android.mjs 在 Gradle 之前执行检查。
const tool = readFileSync(join(root, 'tools/android.mjs'), 'utf8');
assert.ok(tool.indexOf('prepareExportedAdmobConfig(') > 0 && tool.indexOf('prepareExportedAdmobConfig(') < tool.indexOf('spawnSync('),
    'tools/android.mjs 应在运行 Gradle 前检查导出工程的 AdMob 配置');

// 6. 导出目录残留旧 admob_config.xml 时会被清理；Gradle 输出目录不动。
const tmp = mkdtempSync(join(tmpdir(), 'ycdd-admob-'));
try {
    const proj = join(tmp, 'proj');
    const stale = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">Keep Me</string>
    <string name="admob_app_id" translatable="false">ca-app-pub-3940256099942544~3347511713</string>
    <string name="admob_rewarded_ad_unit_id" translatable="false">ca-app-pub-3940256099942544/5224354917</string>
    <string name="admob_interstitial_ad_unit_id" />
</resources>
`;
    mkdirSync(join(proj, 'res/values'), { recursive: true });
    mkdirSync(join(proj, 'res/values-zh-rCN'), { recursive: true });
    mkdirSync(join(proj, 'CocosGame'), { recursive: true });
    mkdirSync(join(proj, 'build/generated/res'), { recursive: true });
    writeFileSync(join(proj, 'res/values/admob_config.xml'), stale);
    writeFileSync(join(proj, 'res/values-zh-rCN/strings.xml'), '<resources><string name="admob_app_id">x</string></resources>\n');
    writeFileSync(join(proj, 'build/generated/res/values.xml'), stale);
    writeFileSync(join(proj, 'settings.gradle'), "project(':app').name = \"CocosGame\"\n");
    writeFileSync(join(proj, 'CocosGame/build.gradle'), gradle);

    const [stripped] = stripAdmobStrings(stale);
    assert.match(stripped, /<string name="app_name">Keep Me<\/string>/);
    assert.doesNotMatch(stripped, /admob_/);

    const result = prepareExportedAdmobConfig(proj, 'CocosGame');
    assert.equal(result.cleaned.length, 2);
    const after = readFileSync(join(proj, 'res/values/admob_config.xml'), 'utf8');
    assert.doesNotMatch(after, /name="admob_/);
    assert.match(after, /Keep Me/);
    assert.doesNotMatch(readFileSync(join(proj, 'res/values-zh-rCN/strings.xml'), 'utf8'), /admob_app_id/);
    assert.equal(readFileSync(join(proj, 'build/generated/res/values.xml'), 'utf8'), stale, '不修改 Gradle 输出目录');
    assert.deepEqual(cleanExportedAdmobResources(proj), [], '再次清理应无改动');

    // 导出的 build.gradle 仍是旧版（没有 resValue）时应报错。
    writeFileSync(join(proj, 'CocosGame/build.gradle'), 'apply plugin: \'com.android.application\'\nandroid { buildTypes { release {} debug {} } }\n');
    assert.throws(() => prepareExportedAdmobConfig(proj, 'CocosGame'), /重新导出/);

    // 7. Cocos Creator 3.8 标准导出布局：proj 内无 CocosGame/build.gradle，通过 gradle.properties 的 NATIVE_DIR 指向 native/engine/android/app。
    const projNative = join(tmp, 'proj-native');
    mkdirSync(projNative, { recursive: true });
    writeFileSync(join(projNative, 'gradle.properties'), `NATIVE_DIR=${android}\n`);
    writeFileSync(join(projNative, 'settings.gradle'), 'project(\':app\').projectDir = new File(NATIVE_DIR, \'app\')\nproject(\':app\').name = "CocosGame"\n');
    const nativeRes = prepareExportedAdmobConfig(projNative, 'CocosGame');
    assert.equal(nativeRes.gradleFile, join(android, 'app', 'build.gradle'));
} finally {
    rmSync(tmp, { recursive: true, force: true });
}

console.log('Android AdMob debug/release ID separation checks passed.');
