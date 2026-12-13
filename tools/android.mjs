// Re-export game scripts before Gradle packages build/android/data.
// Reuse local SDK and signing settings without committing them to the project.
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const dir = 'build/android';
const source = dir + '/cocos.compile.config.json';
if (!existsSync(source)) throw Error('请先在 Cocos Creator 中构建一次 Android 工程。');
const creator = process.env.COCOS_CREATOR || '/Applications/Cocos/Creator/3.8.8/CocosCreator.app/Contents/MacOS/CocosCreator';
const config = JSON.parse(readFileSync(source, 'utf8'));
const options = ['name', 'platform', 'buildPath', 'debug', 'outputName', 'scenes', 'packages', 'md5Cache', 'sourceMaps'];
const settings = Object.fromEntries(options.map(k => [k, config[k]]));
settings.startScene = config.scenes.find(s => s.url === config.startScene)?.uuid ?? config.startScene;
const start = Date.now();
const temp = mkdtempSync(join(tmpdir(), 'yichuan-android-'));
try {
    const file = join(temp, 'android.json');
    writeFileSync(file, JSON.stringify(settings), { mode: 0o600 });
    const result = spawnSync(creator, ['--project', process.cwd(), '--build', 'platform=android;configPath=' + file],
        { stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 36 && result.status !== 0) throw Error('Cocos build failed: ' + result.status);
} finally {
    rmSync(temp, { recursive: true });
}
const main = dir + '/data/assets/main/index.js';
if (statSync(main).mtimeMs < start) throw Error('Cocos 未更新 Android 脚本，请检查构建日志');
const script = readFileSync(main, 'utf8');
if (!script.includes('SelectLevelBtn')) throw Error('Android 资源没有包含新版选关入口');
const gradle = spawnSync('./gradlew', [':CocosGame:assembleDebug', ':CocosGame:assembleRelease'],
    { cwd: dir + '/proj', stdio: 'inherit' });
if (gradle.error) throw gradle.error;
if (gradle.status !== 0) throw Error('Gradle build failed: ' + gradle.status);
