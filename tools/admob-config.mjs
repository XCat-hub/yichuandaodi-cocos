// AdMob ID 按 buildType 分离：debug 用 Google 测试 ID，release 用 Fruit Skewer 生产 ID。
// ID 由 native/engine/android/app/build.gradle 中的 resValue 定义。
// Cocos 导出不会删除 build/android/proj 里旧版本留下的文件；若导出目录里残留旧的
// admob_config.xml（仍定义同名 string），Gradle 会报 duplicate resources。
// 这里在运行 Gradle 前清理导出目录中的同名定义，并确认导出的 build.gradle 已包含新的 resValue。
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

export const ADMOB_STRING_NAMES = [
    'admob_app_id',
    'admob_rewarded_ad_unit_id',
    'admob_interstitial_ad_unit_id',
    'admob_banner_ad_unit_id',
];

export const ADMOB_IDS = {
    debug: {
        admob_app_id: 'ca-app-pub-3940256099942544~3347511713',
        admob_rewarded_ad_unit_id: 'ca-app-pub-3940256099942544/5224354917',
        admob_interstitial_ad_unit_id: 'ca-app-pub-3940256099942544/1033173712',
        admob_banner_ad_unit_id: 'ca-app-pub-3940256099942544/6300978111',
    },
    release: {
        admob_app_id: 'ca-app-pub-4760444532791306~1511765784',
        admob_rewarded_ad_unit_id: 'ca-app-pub-4760444532791306/4431085936',
        admob_interstitial_ad_unit_id: 'ca-app-pub-4760444532791306/6264885663',
        admob_banner_ad_unit_id: 'ca-app-pub-4760444532791306/3211543031',
    },
};

const SKIP_DIRS = new Set(['build', '.gradle', '.cxx', 'node_modules', '.git']);

function walk(dir, out = []) {
    if (!existsSync(dir)) return out;
    for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        const st = statSync(p);
        if (st.isDirectory()) {
            if (!SKIP_DIRS.has(name)) walk(p, out);
        } else {
            out.push(p);
        }
    }
    return out;
}

// 匹配 <string name="admob_xxx" ...>…</string> 或自闭合写法。
function stringDefRegex(name) {
    return new RegExp(
        '[ \\t]*<string\\b[^>]*\\bname\\s*=\\s*"' + name + '"[^>]*?(?:/>|>[\\s\\S]*?</string>)[ \\t]*\\r?\\n?',
        'g',
    );
}

// 删除 XML 文本中三个 AdMob string 的定义，返回 [新文本, 删除的名字列表]。
export function stripAdmobStrings(xml) {
    let out = xml;
    const removed = [];
    for (const name of ADMOB_STRING_NAMES) {
        const re = stringDefRegex(name);
        if (re.test(out)) {
            removed.push(name);
            out = out.replace(stringDefRegex(name), '');
        }
    }
    return [out, removed];
}

// 清理导出目录 projDir 下所有 res/values*/*.xml 中残留的 AdMob string 定义。
export function cleanExportedAdmobResources(projDir) {
    const cleaned = [];
    for (const file of walk(projDir)) {
        if (!file.endsWith('.xml')) continue;
        const rel = relative(projDir, file).replace(/\\/g, '/');
        if (!/(^|\/)res\/values[^/]*\//.test(rel)) continue;
        const xml = readFileSync(file, 'utf8');
        const [next, removed] = stripAdmobStrings(xml);
        if (removed.length) {
            writeFileSync(file, next);
            cleaned.push({ file: rel, removed });
        }
    }
    return cleaned;
}

// 去掉 Groovy 注释，避免注释里的示例 resValue 干扰判断。
function stripComments(src) {
    return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
}

// 取出 buildTypes 中某个 buildType 的块内容（按花括号配对）。
export function buildTypeBlock(gradle, type) {
    const src = stripComments(gradle);
    const bt = /\bbuildTypes\s*\{/.exec(src);
    if (!bt) return null;
    const re = new RegExp('\\b' + type + '\\s*\\{', 'g');
    re.lastIndex = bt.index;
    const m = re.exec(src);
    if (!m) return null;
    let depth = 1;
    let i = m.index + m[0].length;
    const start = i;
    for (; i < src.length && depth > 0; i++) {
        if (src[i] === '{') depth++;
        else if (src[i] === '}') depth--;
    }
    return src.slice(start, i - 1);
}

function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// 检查 app/build.gradle 是否在 debug/release 中用 resValue 定义了正确的 ID，返回问题列表。
export function checkGradleAdmobIds(gradle) {
    const problems = [];
    for (const type of ['debug', 'release']) {
        const block = buildTypeBlock(gradle, type);
        if (block == null) {
            problems.push('build.gradle 中找不到 buildTypes.' + type);
            continue;
        }
        for (const name of ADMOB_STRING_NAMES) {
            const id = ADMOB_IDS[type][name];
            const re = new RegExp(
                'resValue\\s*\\(?\\s*["\']string["\']\\s*,\\s*["\']' + name + '["\']\\s*,\\s*[\'"\']"?' +
                escapeRe(id) + '"?[\'"\']',
            );
            if (!re.test(block)) problems.push('buildTypes.' + type + ' 缺少 resValue ' + name + ' = ' + id);
        }
        const other = type === 'debug' ? 'release' : 'debug';
        for (const name of ADMOB_STRING_NAMES) {
            if (ADMOB_IDS[other][name] !== ADMOB_IDS[type][name] && block.includes(ADMOB_IDS[other][name])) {
                problems.push('buildTypes.' + type + ' 中出现了 ' + other + ' 的 ID ' + ADMOB_IDS[other][name]);
            }
        }
    }
    return problems;
}

// 从 gradle.properties 读取 NATIVE_DIR（Cocos Creator 3.8 的 settings.gradle 直接指向 NATIVE_DIR/app）。
function readNativeDir(projDir) {
    const propsFile = join(projDir, 'gradle.properties');
    if (!existsSync(propsFile)) return null;
    const match = readFileSync(propsFile, 'utf8').match(/^[ \t]*NATIVE_DIR\s*=\s*(.+?)\s*$/m);
    if (!match) return null;
    return match[1].replace(/\\\\/g, '\\').replace(/\\:/g, ':');
}

// 在导出目录（含 settings.gradle 引用的 NATIVE_DIR/app）中找到应用模块的 build.gradle（排除 instantapp 与 Gradle 输出目录）。
export function findExportedAppGradle(projDir, moduleName) {
    const candidates = [];
    const nativeDir = readNativeDir(projDir);
    if (nativeDir) candidates.push(join(nativeDir, 'app', 'build.gradle'));
    if (moduleName) candidates.push(join(projDir, moduleName, 'build.gradle'));
    candidates.push(join(projDir, 'app', 'build.gradle'));
    for (const c of candidates) {
        if (existsSync(c) && /buildTypes/.test(readFileSync(c, 'utf8'))) return c;
    }
    for (const file of walk(projDir)) {
        if (!file.endsWith('build.gradle')) continue;
        const rel = relative(projDir, file).replace(/\\/g, '/');
        if (rel.includes('instantapp/')) continue;
        const src = readFileSync(file, 'utf8');
        if (/com\.android\.application/.test(src) && /sourceSets\.main/.test(src)) return file;
    }
    return null;
}

// 供 tools/android.mjs 在 Gradle 之前调用。
export function prepareExportedAdmobConfig(projDir, moduleName) {
    if (!existsSync(projDir)) throw Error('找不到导出的 Android 工程：' + projDir);
    const cleaned = cleanExportedAdmobResources(projDir);
    for (const c of cleaned) {
        console.log('已清理导出目录中残留的 AdMob 定义：' + c.file + '（' + c.removed.join(', ') + '）');
    }
    const gradleFile = findExportedAppGradle(projDir, moduleName);
    if (!gradleFile) throw Error('在 ' + projDir + ' 中找不到应用模块的 build.gradle，请用 Cocos Creator 重新导出 Android 工程。');
    const problems = checkGradleAdmobIds(readFileSync(gradleFile, 'utf8'));
    if (problems.length) {
        throw Error(
            '导出的 ' + gradleFile + ' 没有按 debug/release 分离 AdMob ID：\n  - ' + problems.join('\n  - ') +
            '\n请不带 --skip-creator 重新运行，让 Cocos Creator 重新导出 native/engine/android。',
        );
    }
    console.log('AdMob ID 检查通过：' + gradleFile + '（debug 测试 ID / release 生产 ID）');
    return { cleaned, gradleFile };
}
