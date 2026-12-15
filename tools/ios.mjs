// Re-export game scripts and regenerate the iOS Xcode project in build/ios/proj.
// Reuse local Apple Development Team / signing settings without committing them to the repo.
import { existsSync, readFileSync } from 'node:fs';
import { runCreatorBuild, verifyBundleUpdated } from './build-common.mjs';

const dir = 'build/ios';
const compileConfig = dir + '/cocos.compile.config.json';
const defaultsFile = 'tools/ios.config.json';

function readSettings() {
    const defaults = JSON.parse(readFileSync(defaultsFile, 'utf8'));
    if (!existsSync(compileConfig)) return defaults;

    const existing = JSON.parse(readFileSync(compileConfig, 'utf8'));
    // Always enforce Portrait orientation and >= iOS 13.0 while preserving local developerTeam & osTarget.
    const ios = {
        ...defaults.packages.ios,
        ...(existing.packages?.ios ?? {}),
        orientation: defaults.packages.ios.orientation,
    };
    if (Number.parseFloat(ios.targetVersion || '0') < 13.0) {
        ios.targetVersion = defaults.packages.ios.targetVersion;
    }
    return {
        ...existing,
        packages: {
            ...existing.packages,
            ios,
        },
    };
}

function main() {
    if (process.platform !== 'darwin') {
        throw Error('构建 iOS 工程需要在 macOS 上运行。');
    }
    const settings = readSettings();
    const before = runCreatorBuild({
        platform: 'ios',
        settings,
        tempPrefix: 'yichuan-ios-',
    });
    verifyBundleUpdated(dir + '/data/assets/main/index.js', before, 'iOS');
    console.log('Xcode 工程已更新：' + dir + '/proj/yichuandaodi.xcodeproj');
    console.log('请在 Xcode 中选择真机/模拟器运行或执行 Archive。');
}

try {
    main();
} catch (error) {
    console.error(error?.message ?? error);
    process.exit(1);
}
