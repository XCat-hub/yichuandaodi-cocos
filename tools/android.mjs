// Re-export game scripts before Gradle packages build/android/data.
// Reuse local SDK, NDK, JDK and signing settings without committing them to the project.
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const dir = 'build/android';
const compileConfig = dir + '/cocos.compile.config.json';
const defaultsFile = 'tools/android.config.json';
const win = process.platform === 'win32';

// 编辑器安装路径按平台查找，可用 COCOS_CREATOR 覆盖；版本目录按 3.8.x 取最新。
const creatorRoots = {
    darwin: ['/Applications/Cocos/Creator', '/Applications/CocosDashboard/editors/Creator'],
    win32: ['C:\\Program Files\\CocosDashboard\\editors\\Creator', 'D:\\CocosDashboard\\editors\\Creator',
        'C:\\CocosDashboard\\editors\\Creator'],
};
function findCreator() {
    if (process.env.COCOS_CREATOR) return process.env.COCOS_CREATOR;
    const exe = win ? 'CocosCreator.exe' : 'CocosCreator.app/Contents/MacOS/CocosCreator';
    for (const root of creatorRoots[process.platform] ?? []) {
        if (!existsSync(root)) continue;
        const versions = readdirSync(root).filter(v => /^3\.8\.\d+$/.test(v)).sort();
        if (!versions.length) continue;
        return join(root, versions.at(-1), exe);
    }
    throw Error('找不到 Cocos Creator，请设置 COCOS_CREATOR 指向可执行文件。');
}

function firstExisting(candidates) {
    return candidates.find(candidate => candidate && existsSync(candidate));
}

// 每次构建都要写入 SDK、NDK、JDK 的绝对路径，这里只在本机查找，不写进仓库。
function findAndroidPaths() {
    const home = process.env.USERPROFILE || process.env.HOME || '';
    const sdkPath = firstExisting([
        process.env.ANDROID_HOME,
        process.env.ANDROID_SDK_ROOT,
        join(home, 'AppData/Local/Android/Sdk'),
        join(home, 'Library/Android/sdk'),
        join(home, 'Android/Sdk'),
        '/usr/local/share/android-sdk',
        '/opt/android-sdk',
    ]);
    if (!sdkPath) throw Error('找不到 Android SDK，请设置 ANDROID_HOME。');
    const ndkRoot = join(sdkPath, 'ndk');
    const ndks = existsSync(ndkRoot) ? readdirSync(ndkRoot).sort() : [];
    // Cocos Creator 3.8.8 使用 NDK r23，本机没有时退回最新版本。
    const ndk = ndks.filter(v => /^23\.\d+\.\d+$/.test(v)).at(-1) ?? ndks.at(-1);
    if (!ndk) throw Error('Android SDK 中找不到 NDK，请用 sdkmanager 安装 23.1.7779620。');
    const javaHome = firstExisting([
        process.env.JAVA_HOME,
        '/Applications/Android Studio.app/Contents/jbr/Contents/Home',
        'C:\\Program Files\\Android\\Android Studio\\jbr',
    ]);
    if (!javaHome) throw Error('找不到 JDK 17，请设置 JAVA_HOME。');
    return { sdkPath, ndkPath: join(ndkRoot, ndk), javaHome };
}

function findScenes(root = 'assets', scenes = []) {
    for (const entry of readdirSync(root, { withFileTypes: true })) {
        const path = join(root, entry.name);
        if (entry.isDirectory()) findScenes(path, scenes);
        else if (entry.name.endsWith('.scene.meta')) {
            const url = 'db://' + path.replace(/\\/g, '/').replace(/\.meta$/, '');
            scenes.push({ url, uuid: JSON.parse(readFileSync(path, 'utf8')).uuid });
        }
    }
    return scenes.sort((a, b) => a.url.localeCompare(b.url));
}

// 首次构建用仓库内的默认参数，之后复用上次构建产出的配置（含本机签名与 SDK 设置）。
function readSettings() {
    if (existsSync(compileConfig)) return JSON.parse(readFileSync(compileConfig, 'utf8'));
    const defaults = JSON.parse(readFileSync(defaultsFile, 'utf8'));
    const android = { ...defaults.packages.android, ...findAndroidPaths() };
    return { ...defaults, packages: { ...defaults.packages, android } };
}

const options = ['name', 'platform', 'buildPath', 'debug', 'outputName', 'scenes', 'packages', 'md5Cache', 'sourceMaps'];

// 应用模块名取 project(':app').name；项目名含中文时 Creator 会保留 CocosGame 而只改 rootProject.name。
function appModule() {
    const settings = readFileSync(dir + '/proj/settings.gradle', 'utf8');
    const appName = settings.match(/project\(\s*['"]:app['"]\s*\)\.name\s*=\s*["']([^"']+)["']/)?.[1];
    if (appName) return appName;
    if (/project\(\s*['"]:app['"]\s*\)\.name\s*=\s*rootProject\.name/.test(settings)) {
        return settings.match(/rootProject\.name\s*=\s*["']([^"']+)["']/)?.[1] ?? 'CocosGame';
    }
    return 'app';
}


function main() {
    const creator = findCreator();
    if (!existsSync(creator)) throw Error('Cocos Creator 路径不存在：' + creator);
    const settings = readSettings();
    // 场景列表每次重新扫描，新增场景会自动进入构建。
    settings.scenes = findScenes();
    if (!settings.scenes.length) throw Error('assets 目录下没有场景，无法构建 Android 工程。');
    const mainScene = settings.scenes.find(s => s.url.endsWith('/Main.scene')) ?? settings.scenes[0];
    const start = settings.scenes.find(s => s.url === settings.startScene);
    settings.startScene = start?.uuid
        ?? (settings.scenes.some(s => s.uuid === settings.startScene) ? settings.startScene : mainScene.uuid);
    const build = Object.fromEntries(options.map(k => [k, settings[k]]));
    build.startScene = settings.startScene;
    build.debug = build.debug === true || build.debug === 'true';
    const before = Date.now();
    const temp = mkdtempSync(join(tmpdir(), 'yichuan-android-'));
    try {
        const file = join(temp, 'android.json');
        writeFileSync(file, JSON.stringify(build), { mode: 0o600 });
        const result = spawnSync(creator, ['--project', process.cwd(), '--build', 'platform=android;configPath=' + file],
            { stdio: 'inherit' });
        if (result.error) throw result.error;
        // Cocos Creator 构建成功时返回 36，部分版本返回 0。
        if (result.status !== 36 && result.status !== 0) throw Error('Cocos 构建失败：' + result.status);
    } finally {
        rmSync(temp, { recursive: true, force: true });
    }

    const bundle = dir + '/data/assets/main/index.js';
    if (!existsSync(bundle)) throw Error('Cocos 没有导出 Android 脚本：' + bundle);
    if (statSync(bundle).mtimeMs < before) throw Error('Cocos 未更新 Android 脚本，请检查构建日志');
    if (!readFileSync(bundle, 'utf8').includes('SelectLevelBtn')) throw Error('Android 资源没有包含新版选关入口');

    const module = appModule();
    const gradle = spawnSync(win ? 'gradlew.bat' : './gradlew',
        [`:${module}:assembleDebug`, `:${module}:assembleRelease`],
        { cwd: dir + '/proj', stdio: 'inherit', shell: win });
    if (gradle.error) throw gradle.error;
    if (gradle.status !== 0) throw Error('Gradle 构建失败：' + gradle.status);
    const outputDir = /^[_a-zA-Z0-9-]+$/.test(module) ? module : 'CocosGame';
    console.log('APK 输出目录：' + dir + '/proj/build/' + outputDir + '/outputs/apk/');
}

try {
    main();
} catch (error) {
    console.error(error?.message ?? error);
    process.exit(1);
}
