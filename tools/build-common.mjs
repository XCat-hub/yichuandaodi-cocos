// Shared Cocos Creator 3.8 CLI build helpers for Android, iOS, and WeChat Mini Game.
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

export const IS_WIN = process.platform === 'win32';

const BUILD_OPTIONS = [
    'name',
    'platform',
    'buildPath',
    'debug',
    'outputName',
    'scenes',
    'packages',
    'md5Cache',
    'sourceMaps',
];

// 编辑器安装路径按平台查找，可用 COCOS_CREATOR 覆盖；版本目录按 3.8.x 取最新。
const CREATOR_ROOTS = {
    darwin: ['/Applications/Cocos/Creator', '/Applications/CocosDashboard/editors/Creator'],
    win32: [
        'C:\\Program Files\\CocosDashboard\\editors\\Creator',
        'D:\\CocosDashboard\\editors\\Creator',
        'C:\\CocosDashboard\\editors\\Creator',
    ],
};

export function findCreator() {
    if (process.env.COCOS_CREATOR) return process.env.COCOS_CREATOR;
    const exe = IS_WIN ? 'CocosCreator.exe' : 'CocosCreator.app/Contents/MacOS/CocosCreator';
    for (const root of CREATOR_ROOTS[process.platform] ?? []) {
        if (!existsSync(root)) continue;
        const versions = readdirSync(root).filter((v) => /^3\.8\.\d+$/.test(v)).sort();
        if (!versions.length) continue;
        return join(root, versions.at(-1), exe);
    }
    throw Error('找不到 Cocos Creator，请设置 COCOS_CREATOR 指向可执行文件。');
}

export function firstExisting(candidates) {
    return candidates.find((candidate) => candidate && existsSync(candidate));
}

export function findScenes(root = 'assets', scenes = []) {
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

/**
 * Run Cocos Creator CLI build with freshly scanned scenes and verified bundle output.
 */
export function runCreatorBuild({ platform, settings, tempPrefix }) {
    const creator = findCreator();
    if (!existsSync(creator)) throw Error('Cocos Creator 路径不存在：' + creator);

    settings.scenes = findScenes();
    if (!settings.scenes.length) throw Error(`assets 目录下没有场景，无法构建 ${platform} 工程。`);
    const mainScene = settings.scenes.find((s) => s.url.endsWith('/Main.scene')) ?? settings.scenes[0];
    const start = settings.scenes.find((s) => s.url === settings.startScene);
    settings.startScene =
        start?.uuid ?? (settings.scenes.some((s) => s.uuid === settings.startScene) ? settings.startScene : mainScene.uuid);

    const build = Object.fromEntries(BUILD_OPTIONS.map((k) => [k, settings[k]]));
    build.startScene = settings.startScene;
    build.debug = build.debug === true || build.debug === 'true';

    const startedAt = Date.now();
    const temp = mkdtempSync(join(tmpdir(), tempPrefix));
    try {
        const file = join(temp, `${platform}.json`);
        writeFileSync(file, JSON.stringify(build), { mode: 0o600 });
        const result = spawnSync(
            creator,
            ['--project', process.cwd(), '--build', `platform=${platform};configPath=${file}`],
            { stdio: 'inherit' },
        );
        if (result.error) throw result.error;
        // Cocos Creator 构建成功时返回 36，部分版本返回 0。
        if (result.status !== 36 && result.status !== 0) {
            throw Error(`Cocos ${platform} 构建失败：` + result.status);
        }
    } finally {
        rmSync(temp, { recursive: true, force: true });
    }
    return startedAt;
}

export function verifyBundleUpdated(bundlePath, startedAt, label) {
    if (!existsSync(bundlePath)) throw Error(`Cocos 没有导出 ${label} 脚本：` + bundlePath);
    if (statSync(bundlePath).mtimeMs < startedAt) {
        throw Error(`Cocos 未更新 ${label} 脚本，请检查构建日志`);
    }
    if (!readFileSync(bundlePath, 'utf8').includes('SelectLevelBtn')) {
        throw Error(`${label} 资源没有包含新版选关入口`);
    }
}

export function dirSizeBytes(root) {
    if (!existsSync(root)) return 0;
    let total = 0;
    for (const entry of readdirSync(root, { withFileTypes: true })) {
        const full = join(root, entry.name);
        if (entry.isDirectory()) total += dirSizeBytes(full);
        else total += statSync(full).size;
    }
    return total;
}
