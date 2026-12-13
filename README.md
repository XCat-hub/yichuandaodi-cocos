# 一串到底 · Cocos Creator 3.8 工程

从 `一串到底.html` 移植的完整 Cocos Creator 3.8 项目，支持直接预览运行及打包到 iOS / Android。

## 快速运行

1. 打开 **Cocos Dashboard**，点击「打开」，选择目录：`yichuandaodi-cocos`（使用你已安装的 Cocos Creator 3.8.x 打开）。
2. 等待首次资源导入完成后，双击打开 `assets/scenes/Main.scene`（默认会自动打开）。
3. 点击顶部 **运行（Play）** 按钮即可在浏览器/模拟器中游玩。

## 已移植与增强功能

- **原汁原味视觉与交互**：所有 SVG 水果/Logo/图标已离线转为高清透明 PNG（`assets/resources/textures/`），程序化生成 16 个 WAV 音效（`assets/resources/audio/`）。
- **双操作方式**：支持点击果盘四周 24 个方向箭头，或在 6×6 果盘上任意位置上下左右滑动穿串。
- **分级关卡**。前 100 关按难度分递增，之后进入专家题库。关卡在开发时筛选，手机直接读表。
- **选关与续玩**。点击果盘上方的「第 N 关｜选关」，每页浏览 20 关。橙色表示当前关，已通关的格子会显示最佳签数。点击已解锁的关卡可以重玩或续玩，底部按钮直达已解锁的最高关。点击锁住的格子可查看解锁条件。点当前关、右上角关闭或按返回键均可回到原局。
- **移动端适配**：自动读取 `sys.getSafeAreaRect()` 避让刘海屏/灵动岛与底部指示条，全屏背景无黑边；支持本地进度存档与断点续玩；内置 Android 返回键处理。

## 调整与检查难度

在工程根目录使用 Node.js 22.15 或更新的 22.x 版本，无需安装 npm 包。已安装 nvm 时可用 `nvm use 22`。

```sh
npm run levels -- 1 2 3 4 5
npm run levels
npm test
```

第一个命令按玩家看到的关号查询，第二个命令输出完整关卡表，第三个命令检查规则、存档、关卡顺序和提示通关。报告的峰值按每颗水果完成三消后的占用计算，连消步数指一次穿串内至少消除两组的步数，两者都沿实际提示路线统计。最短通关步数单独计算。

### 评分与筛选

开发工具 `tools/difficulty.mjs` 遍历所有局面，以果盘和竹签作为缓存键。每个方向独立计数。可通关开局指执行后仍能不撤销通关的方向，可双消开局还要求第一步就消除两组。

模型假定玩家能避开当前这一步会爆签的方向。其余方向按本步消除组数 k 赋予 4^k 的相对权重，双消、单消和无消除的权重分别为 16、4、1。把清盘记作 1，走进死局记作 0，逐层求加权平均得到 P。难度分为 −log₂(P)，每高 1 分，模型一次通关的机会减半。该分值用于排序，实际玩家通过率需要试玩验证，单项开局数和最少步数允许波动。

- 第 1 关全部方向都可双消，第 2、3 关保留至少 12 个双消开局。前 3 关逐步点亮提示，允许玩家自行选择。第 4、5 关仅提示开局，第 6 关起手动提示。
- 前 5 关都能用 6 步通关。前 5、10、20、40 关分别保留至少 12、10、8、5 个可通关开局，后续至少 2 个。相邻关卡分差应小于 0.5。
- 第 100 关后，先按分数递增玩完独立专家题库。之后以旋转、翻转、替换水果的方式循环变换专家题，难度维持在第 100 关以上 0.45 分内。变体会复用解题结构。

如需调难度，修改 `tools/generate.mjs` 中的目标分、候选数量或开局限制，执行 `npm run levels:build` 重建 `assets/scripts/core/Campaign.ts`，再运行 `npm test`。生成器使用固定种子，耗时长于查询。修改评分模型后要同步重建和测试。

### 代码与存档

`GameEngine` 负责单步模拟和动画逐帧数据，`LevelSolver` 查找提示，`LevelManager` 读取关卡，`GameSession` 管理局面和撤销，`SaveManager` 管理持久化。动画只播放已结算的结果。Android 返回键在帮助页关闭弹窗，在失败时撤销，在胜利时进入下一关。

首次加载会从 `yichuandaodi_save_v1` 迁移到 `yichuandaodi_save_v2`，保留原键、解锁关卡、最佳步数与声音设置。只有能从新版初始盘逐步重放的续局会恢复，旧版换盘的关卡从同关重开。通关时同时保存下一关与最佳步数，失败时保存最后一次操作前的局面。重玩已解锁关卡不会降低解锁进度。

切换关卡时，当前关的果盘、竹签和撤销历史会存入可选的 `paused` 字段。切回该关或从前一关通关进入时会恢复进度。「重来」只重置正在玩的关卡。

## 打包 iOS / Android 接入原生震动

在 Cocos 构建面板导出 Android / iOS 工程后，`NativeBridge.ts` 会通过 `native.bridge.sendToNative("haptic", style)` 发送触感指令（`light` / `medium` / `heavy` / `success` / `error`）：

- **Android (`AppActivity.java`)**：在 `onCreate` 中调用 `JsbBridge.setCallback((arg0, arg1) -> { ... })`，当 `arg0` 为 `"haptic"` 时通过 `Vibrator` / `VibrationEffect.createOneShot(...)` 触发震动（需在 `AndroidManifest.xml` 添加 `android.permission.VIBRATE`）。
- **iOS (`AppDelegate.mm`)**：通过 `[JsbBridgeWrapper sharedInstance]` 注册 `"haptic"` 监听，分别调用 `UIImpactFeedbackGenerator` 与 `UINotificationFeedbackGenerator`；并将 `AVAudioSession` 设为 `AVAudioSessionCategoryAmbient` 以遵守物理静音键。

## 重新导出资源

如修改了水果图案或音效参数，可在项目根目录运行：

```bash
python tools/export_assets.py
```
