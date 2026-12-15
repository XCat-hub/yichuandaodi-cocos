// Export WeChat Mini Game project to build/wechatgame and check the 4MB main-package budget.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { dirSizeBytes, runCreatorBuild, verifyBundleUpdated } from './build-common.mjs';

const dir = 'build/wechatgame';
const compileConfig = dir + '/cocos.compile.config.json';
const defaultsFile = 'tools/wechat.config.json';
const MAIN_PKG_LIMIT_BYTES = 4 * 1024 * 1024;

function readSettings() {
    if (existsSync(compileConfig)) return JSON.parse(readFileSync(compileConfig, 'utf8'));
    return JSON.parse(readFileSync(defaultsFile, 'utf8'));
}

function findMainBundleJs() {
    const mainDir = join(dir, 'assets/main');
    if (!existsSync(mainDir)) return join(mainDir, 'index.js');
    const candidate = readdirSync(mainDir).find((f) => /^index(\.[0-9a-f]+)?\.js$/.test(f));
    return join(mainDir, candidate ?? 'index.js');
}

function main() {
    const settings = readSettings();
    const before = runCreatorBuild({
        platform: 'wechatgame',
        settings,
        tempPrefix: 'yichuan-wechat-',
    });
    verifyBundleUpdated(findMainBundleJs(), before, 'WeChat Mini Game');

    const totalBytes = dirSizeBytes(dir);
    const totalMB = (totalBytes / (1024 * 1024)).toFixed(2);
    console.log(`微信小游戏构建完成：${dir}（当前总大小 ${totalMB} MB）`);
    if (totalBytes > MAIN_PKG_LIMIT_BYTES) {
        console.warn(
            `[警告] 产物总大小 (${totalMB} MB) 超过微信主包 4.00 MB 限制，建议将 resources 或 audio 配置为分包/远程包，或将 WAV 压缩为 MP3。`,
        );
    }
}

try {
    main();
} catch (error) {
    console.error(error?.message ?? error);
    process.exit(1);
}
