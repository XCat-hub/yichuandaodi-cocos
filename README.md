# 一串到底 · Cocos Creator 3.8 工程

从 `一串到底.html` 移植的完整 Cocos Creator 3.8 项目，支持直接预览运行及打包到 iOS / Android。

## 快速运行

1. 打开 **Cocos Dashboard**，点击「打开」，选择目录：`yichuandaodi-cocos`（使用你已安装的 Cocos Creator 3.8.x 打开）。
2. 等待首次资源导入完成后，双击打开 `assets/scenes/Main.scene`（默认会自动打开）。
3. 点击顶部 **运行（Play）** 按钮即可在浏览器/模拟器中游玩。

## 已移植与增强功能

- **水果摊主题**。五种水果各有轮廓和表情。红白条纹遮阳棚、薄荷色格纹和木制果盘搭配使用。高亮箭头指示穿串方向，竹签上有 5 颗或更多水果时，计数会变红。
- **双操作方式**：支持点击果盘四周 24 个方向箭头，或在 6×6 果盘上任意位置上下左右滑动穿串。
- **分级关卡**。共 20 关，难度分逐关递增。最后一关通关后可选关或重玩。
- **选关与续玩**。点击左下角「选关」或果盘上方带下拉箭头的关号，可在一屏内查看全部关卡。橙色表示当前关，已通关的格子会显示最佳签数。点击已解锁的关卡可以重玩或续玩，底部按钮直达已解锁的最高关。点击锁住的格子可查看解锁条件。点当前关、右上角关闭或按返回键均可回到原局。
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

模型假定玩家能避开当前这一步会爆签的方向。其余方向按本步消除组数 k 赋予 4^k 的相对权重，双消、单消和无消除的权重分别为 16、4、1。把清盘记作 1，走进死局记作 0，逐层求加权平均得到 P。难度分为 −log₂(P)，每高 1 分，模型一次通关的机会减半。该分值用于排序，实际玩家通过率需要试玩验证，单关可通关开局数允许波动。

除难度分外，工具会分别计算所有通关路线的最少步数、最少横竖切换次数、最少留果步数和最低竹签占用峰值。这四项随关号不下降。留果指一签结束后竹签仍有水果。最少无消除步数单独记录，用来识别必须先铺垫才能消除的关卡。各项最小值可能来自不同路线。

- 第 1 关逐步点亮箭头，第 2 关只提示开局，第 3 关起手动请求提示。每关开局有一句对应盘面的提示。
- 从第 3、7、13 关起，通关至少分别需要 1、2、3 次横竖切换。第 11、13、14、19 关没有能通关的双消开局。
- 第 20 关最少 10 签，至少切换 6 次，至少有两签不会消除。相邻关难度分差限制在 0.35 至 1.05 之间。

执行 `npm run levels:build -- 100` 可用固定种子抽取 100 个候选盘面，输出有解且需要横竖配合的候选。试玩后在 `assets/scripts/core/Campaign.ts` 中成对调整果盘和开局提示，再运行 `npm test` 检查全套关卡。生成候选不会覆盖正式关卡。

### 代码与存档

`GameEngine` 负责单步模拟和动画逐帧数据，`LevelSolver` 查找提示，`LevelManager` 读取关卡，`GameSession` 管理局面和撤销，`SaveManager` 管理持久化。动画只播放已结算的结果。Android 返回键在帮助页关闭弹窗，在失败时撤销，在胜利时进入下一关，最后一关胜利时打开选关面板。

首次升级优先从 `yichuandaodi_save_v2` 迁移到 `yichuandaodi_save_v3`，也支持从 v1 迁移。保留旧存档、声音设置和已解锁关号，超过 20 关的进度映射到第 20 关。只有第 1 关沿用旧果盘并继承最佳成绩。续局必须能从新果盘逐步重放。首次升级会打开选关面板，方便玩家从头体验新关卡。重玩不会降低解锁进度。

切换关卡时，当前关的果盘、竹签和撤销历史会存入可选的 `paused` 字段。切回该关或从前一关通关进入时会恢复进度。「重来」只重置正在玩的关卡。

## 更新 Android 安装包

修改脚本或关卡后，在项目根目录执行 `npm run android`。命令会调用 Cocos Creator 3.8.8 重新导出 Android 资源、检查选关入口，再用 Gradle 构建 Debug 和 Release 两个 APK。

编辑器按 `COCOS_CREATOR` 环境变量、`/Applications/Cocos/Creator/3.8.x`、`C:\Program Files\CocosDashboard\editors\Creator\3.8.x` 的顺序自动查找，取最新的 3.8.x。构建参数优先复用上次生成的 `build/android/cocos.compile.config.json`（包含本机 SDK、NDK、JDK 与签名设置）；首次构建没有该文件时，改用仓库内的 `tools/android.config.json`，并从 `ANDROID_HOME`、`JAVA_HOME` 查找本机 SDK、NDK（优先 r23）与 JDK 17。包名固定为 `com.yichuandaodi.game`，需要改签名或 SDK 时直接在 Creator 构建面板里设置一次，之后 `npm run android` 会沿用。

只运行 Gradle 会重复打包上次导出的 `build/android/data`，无法带上最新 TypeScript 改动。输出目录为 `build/android/proj/build/CocosGame/outputs/apk/`。使用与已安装版本相同的签名进行覆盖安装，例如调试版可运行以下命令。

```sh
adb install -r build/android/proj/build/CocosGame/outputs/apk/debug/CocosGame-debug.apk
```

## 打包 iOS / Android 接入原生震动

在 Cocos 构建面板导出 Android / iOS 工程后，`NativeBridge.ts` 会通过 `native.bridge.sendToNative("haptic", style)` 发送触感指令（`light` / `medium` / `heavy` / `success` / `error`）：

- **Android (`AppActivity.java`)**：在 `onCreate` 中调用 `JsbBridge.setCallback((arg0, arg1) -> { ... })`，当 `arg0` 为 `"haptic"` 时通过 `Vibrator` / `VibrationEffect.createOneShot(...)` 触发震动（需在 `AndroidManifest.xml` 添加 `android.permission.VIBRATE`）。
- **iOS (`AppDelegate.mm`)**：通过 `[JsbBridgeWrapper sharedInstance]` 注册 `"haptic"` 监听，分别调用 `UIImpactFeedbackGenerator` 与 `UINotificationFeedbackGenerator`；并将 `AVAudioSession` 设为 `AVAudioSessionCategoryAmbient` 以遵守物理静音键。

## 重新导出资源

游戏直接加载 `assets/resources/textures/` 下的透明 PNG。五种水果（`S` 草莓、`O` 橙子、`P` 梨、`B` 蓝莓、`G` 葡萄）、水果串 `skewer` 和标题 `logo` 使用独立绘制的 PNG。替换时保留原文件名和对应的 `.meta`，由 Cocos Creator 更新裁剪信息。水果和水果串为 192×192，标题为 900×300。

木制托盘和图标的矢量源文件放在 `tools/art/`。若修改了这些 SVG，安装 resvg 命令行工具后，在项目根目录执行以下命令。它会重新渲染 SVG 并生成 16 个 WAV 音效，保留水果、水果串和标题。

```sh
python3 tools/export_assets.py
```

只更新音效可用 `python3 tools/export_assets.py --audio-only`，无需安装 resvg。
