// Re-export game scripts before Gradle packages build/android/data.
// Reuse local SDK, NDK, JDK and signing settings without committing them to the project.
import { existsSync, readFileSync, readdirSync, renameSync } from 'node:fs';
import { basename, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { IS_WIN, firstExisting, runCreatorBuild, verifyBundleUpdated } from './build-common.mjs';
import { prepareExportedAdmobConfig } from './admob-config.mjs';

const dir = 'build/android';
const compileConfig = dir + '/cocos.compile.config.json';
const defaultsFile = 'tools/android.config.json';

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
    const ndk = ndks.filter((v) => /^23\.\d+\.\d+$/.test(v)).at(-1) ?? ndks.at(-1);
    if (!ndk) throw Error('Android SDK 中找不到 NDK，请用 sdkmanager 安装 23.1.7779620。');
    const javaHome = firstExisting([
        process.env.JAVA_HOME,
        '/Applications/Android Studio.app/Contents/jbr/Contents/Home',
        'C:\\Program Files\\Android\\Android Studio\\jbr',
    ]);
    if (!javaHome) throw Error('找不到 JDK 17，请设置 JAVA_HOME。');
    return { sdkPath, ndkPath: join(ndkRoot, ndk), javaHome };
}

// 首次构建用仓库内的默认参数，之后复用上次构建产出的配置（含本机签名与 SDK 设置）。
function readSettings() {
    if (existsSync(compileConfig)) return JSON.parse(readFileSync(compileConfig, 'utf8'));
    const defaults = JSON.parse(readFileSync(defaultsFile, 'utf8'));
    const android = { ...defaults.packages.android, ...findAndroidPaths() };
    return { ...defaults, packages: { ...defaults.packages, android } };
}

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

// 用法：node tools/android.mjs [--aab] [--skip-creator]
//   默认：Cocos 导出后执行 assembleDebug + assembleRelease，产出 APK（保持原有流程）。
//   --aab：Cocos 导出后额外执行 bundleRelease，产出 Google Play 上传用的 AAB。
//   --skip-creator：跳过 Cocos 导出，只对已有的 build/android/proj 运行 Gradle（本机没有 Creator 时可用）。
// 签名沿用 build/android/proj/gradle.properties 中的 RELEASE_STORE_FILE 等本机配置，不写入仓库。
const args = new Set(process.argv.slice(2));
const wantAab = args.has('--aab');
const skipCreator = args.has('--skip-creator');

function readAndroidVersion() {
    const candidates = [
        'native/engine/android/app/build.gradle',
        join(dir, 'proj/app/build.gradle'),
    ];
    for (const file of candidates) {
        if (!existsSync(file)) continue;
        const content = readFileSync(file, 'utf8');
        const versionName = content.match(/^\s*versionName\s+["']([^"']+)["']/m)?.[1];
        const versionCode = content.match(/^\s*versionCode\s+(\d+)/m)?.[1];
        if (versionName || versionCode) {
            return {
                versionName: versionName ?? '0.0',
                versionCode: versionCode ?? '0',
            };
        }
    }
    return { versionName: '0.0', versionCode: '0' };
}

function formatBuildDate(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}${m}${d}`;
}

function main() {
    for (const arg of args) {
        if (arg !== '--aab' && arg !== '--skip-creator') throw Error('未知参数：' + arg);
    }
    if (skipCreator && !existsSync(dir + '/proj')) {
        throw Error('--skip-creator 需要已存在的 ' + dir + '/proj，请先完整构建一次。');
    }
    const settings = skipCreator ? null : readSettings();
    if (!skipCreator) {
        const before = runCreatorBuild({
            platform: 'android',
            settings,
            tempPrefix: 'yichuan-android-',
        });
        verifyBundleUpdated(dir + '/data/assets/main/index.js', before, 'Android');
    }

    const module = appModule();
    // Cocos 导出后（或 --skip-creator 复用旧导出时）清理残留的 AdMob string 定义，并确认导出的 build.gradle 已按 debug/release 分离 ID。
    prepareExportedAdmobConfig(dir + '/proj', module);
    const tasks = [`:${module}:assembleDebug`, `:${module}:assembleRelease`];
    if (wantAab) tasks.push(`:${module}:bundleRelease`);
    const gradle = spawnSync(
        IS_WIN ? 'gradlew.bat' : './gradlew',
        tasks,
        { cwd: dir + '/proj', stdio: 'inherit', shell: IS_WIN },
    );
    if (gradle.error) throw gradle.error;
    if (gradle.status !== 0) throw Error('Gradle 构建失败：' + gradle.status);
    const outputDir = /^[_a-zA-Z0-9-]+$/.test(module) ? module : 'CocosGame';
    console.log('APK 输出目录：' + dir + '/proj/build/' + outputDir + '/outputs/apk/');
    if (wantAab) {
        const bundleDir = dir + '/proj/build/' + outputDir + '/outputs/bundle/release/';
        const rawBundles = existsSync(bundleDir)
            ? readdirSync(bundleDir).filter((f) => /-release\.aab$/.test(f))
            : [];
        if (!rawBundles.length) throw Error('没有找到 AAB 输出：' + bundleDir);
        const { versionName, versionCode } = readAndroidVersion();
        const buildDate = formatBuildDate();
        const safeVersion = versionName.replace(/[^a-zA-Z0-9._-]/g, '_');
        for (const bundle of rawBundles) {
            const base = basename(bundle, '.aab');
            const stampedName = `${base}-v${safeVersion}-c${versionCode}-${buildDate}.aab`;
            const src = join(bundleDir, bundle);
            const dest = join(bundleDir, stampedName);
            renameSync(src, dest);
            console.log('AAB 输出：' + bundleDir + stampedName);
        }
    }
}

try {
    main();
} catch (error) {
    console.error(error?.message ?? error);
    process.exit(1);
}
