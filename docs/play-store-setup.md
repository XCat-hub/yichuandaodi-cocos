# Fruit Skewer (一串到底) — Google Play Store 上架与配置清单

本文档汇总已接入的多语言、Firebase Analytics、AdMob 激励视频与 GDPR/UMP 合规配置，以及正式发版前替换正式 ID 的操作步骤。

---

## 一、正式发版前需要替换的 3 处配置

### 1. AdMob ID 按 debug / release 自动分离（无需手动替换）
AdMob ID 在 `native/engine/android/app/build.gradle` 的 `buildTypes` 中用 `resValue` 定义：
- **debug**：Google 官方测试 ID
  - `admob_app_id`：`ca-app-pub-3940256099942544~3347511713`
  - `admob_rewarded_ad_unit_id`：`ca-app-pub-3940256099942544/5224354917`
  - `admob_interstitial_ad_unit_id`：`ca-app-pub-3940256099942544/1033173712`
  - `admob_banner_ad_unit_id`：`ca-app-pub-3940256099942544/6300978111`
- **release**（含 `bundleRelease` 产出的 AAB）：Fruit Skewer 生产 ID
  - `admob_app_id`：`ca-app-pub-4760444532791306~1511765784`
  - `admob_rewarded_ad_unit_id`：`ca-app-pub-4760444532791306/4431085936`
  - `admob_interstitial_ad_unit_id`：`ca-app-pub-4760444532791306/6264885663`
  - `admob_banner_ad_unit_id`：`ca-app-pub-4760444532791306/3211543031`

`AndroidManifest.xml` 通过 `@string/admob_app_id` 读取 App ID，Java 代码按名字读取两个广告单元 ID，因此会自动取到当前 buildType 的值。
`native/engine/android/res/values/admob_config.xml` 不再定义这三个 string；请不要在任何 `res/values*` 文件里重新添加，否则会与 `resValue` 产生 duplicate resources 错误。
`native/engine/android/res/raw/keep.xml` 防止 release 的资源收缩删掉按名字读取的广告单元 ID。

### Banner 展示规则
- 第 1–10 关不展示 banner；从第 11 关起按概率展示。
- 概率常量：`APP_CONFIG.BANNER.SHOW_CHANCE = 0.4`（40%），在每次关卡开始（`startLevel`）时掷一次骰，当次关卡尝试内不重掷。
- 已购买 `remove_ads` 的用户永不展示；购买/恢复后若 banner 正在显示会立即隐藏。
- Banner 贴在 Android Activity 底部（标准 `BANNER` 尺寸），位于游戏底部留白/花饰区域，不遮挡工具栏。
`node tools/android.mjs` 会在运行 Gradle 前清理 `build/android/proj` 中旧导出残留的同名定义，并在导出的 `build.gradle` 缺少上述 `resValue` 时报错。
- 同时在 AdMob 后台 **Privacy & messaging → European regulations (GDPR)** 中开启并发布同意消息（UMP 会自动读取该配置并向欧洲用户弹窗）。

### 2. 启用 Firebase Analytics（放入 1 个文件）
1. 在 [Firebase Console](https://console.firebase.google.com/) 创建项目并添加 Android 应用（包名 `com.yichuandaodi.game`）。
2. 下载 `google-services.json`，放到：`native/engine/android/app/google-services.json`。
3. 重新执行构建：`native/engine/android/app/build.gradle` 会自动检测该文件并启用 `com.google.gms.google-services` 插件，以下 12 个事件自动上报：
   - `level_start`（`level`, `resumed`, `lang`）
   - `level_complete`（`level`, `moves`, `best_moves`）
   - `level_fail`（`level`, `moves`, `remaining_fruits`, `stack_count`）
   - `level_retry`（`level`, `from_status`, `moves_before`）
   - `move_undo`（`level`, `step_after`）
   - `hint_used`（`level`, `via_ad`, `rescued`, `steps_rewound`）
   - `rescue_used`（`level`, `steps_rewound`）
   - `ad_rewarded_request` / `ad_rewarded_completed` / `ad_rewarded_dismissed` / `ad_rewarded_failed`
   - `privacy_options_opened` / `language_changed`

### 3. 托管隐私政策页面并填入真实链接
1. 将 `docs/privacy-policy.html` 中的 `support@example.com` 改为你的开发者邮箱。
2. 通过 GitHub Pages（Settings → Pages → Deploy from branch `/docs`）或自己的域名托管该 HTML。
3. 将线上链接填入：
   - `assets/scripts/platform/AppConfig.ts` 中的 `PRIVACY_POLICY_URL`
   - Google Play Console → App content → Privacy policy

---

## 二、Play Store 商店文案（英文默认 + 简体中文）

### English (`en-US`, Default Listing)
- **App Name**: `Fruit Skewer`
- **Short Description** (≤80 chars):
  `Skewer a whole row or column, match 3 fruits in a row, and clear the tray!`
- **Full Description**:
  > Welcome to the coziest fruit stall puzzle!
  >
  > **Fruit Skewer** is a fresh, tactile match-3 skewer puzzle where every swipe picks up an entire row or column of juicy fruits onto a 7-slot bamboo stick. Line up 3 matching fruits in a row to pop them—and chain double or triple combos in a single skewer!
  >
  > **How to Play**
  > - Tap any edge arrow or swipe across the 6×6 wooden tray to skewer a full line (gaps are skipped).
  > - Match 3 identical fruits in a row on the skewer to pop them immediately; leftovers stay for your next move.
  > - Watch your 7-slot capacity—clear every fruit on the tray and stick to win!
  >
  > **Features**
  > - Hand-crafted, solver-verified levels with a smooth difficulty curve.
  > - Free Undo and Restart anytime—plus optional rewarded hints & smart rescue when stuck.
  > - Crisp juicy sound effects, tactile haptics, and automatic progress saving.
  > - English and Chinese language support with instant switching.

### 简体中文 (`zh-CN`)
- **应用名称**：`一串到底`
- **简短说明**：`横竖一滑串起整行水果，三连即消，清空果盘就能过关！`
- **完整说明**：
  > 欢迎来到治愈系水果摊！
  >
  > 《一串到底》是一款轻松又烧脑的水果穿串消除益智游戏。点击果盘四周箭头或直接滑动，一次串起整行或整列水果，竹签上连续三个相同水果立即消除，巧妙规划还能触发畅快连消！
  >
  > **玩法特点**
  > - 6×6 木制果盘 + 7 格竹签容量，规则一眼看懂、越玩越有策略感。
  > - 每一关均经求解器验证可解，难度逐关递进。
  > - 支持免费撤销、重来、选关与自动断点续玩；卡关时可看激励视频获取提示或一键回到最近可解局面。
  > - 支持中英文实时切换。

---

## 三、商店截图拍摄建议（推荐 4~5 张 1080×1920 竖屏截图）

使用 Android 模拟器或真机运行 **Release 英文版** 截取：
1. **核心玩法图（Level 1）**：第 1 关开局高亮发光箭头，展示「Swipe to Skewer & Pop」核心卖点。
2. **爽快连消图（Level 2 / 3）**：触发 `2x COMBO!` 弹出与果汁粒子飞溅瞬间。
3. **策略紧张感图（中后期关卡）**：竹签装到 `5 / 7` 红色警示态 + 棋盘留空，突出益智策略深度。
4. **选关界面图**：打开 `Select Level` 面板展示已通关最佳签数与递进关卡。
5. **失败救援/通关弹窗图**：展示 `Tray Cleared!` 胜利庆祝界面。

---

## 四、Google Play Console 数据安全表（Data Safety）参考填写

- **是否收集或分享用户数据**：是（因接入 AdMob + Firebase Analytics）
- **数据类型**：
  - *App activity*（App interactions — 用于 Analytics & Advertising）
  - *Device or other IDs*（Advertising ID / App instance ID — 用于 Analytics & Advertising）
  - *Approximate location*（由 AdMob/Firebase 基于 IP 推导 — 用于 Analytics & Advertising）
- **传输加密**：是（Firebase & AdMob 全程 HTTPS/TLS）
- **广告声明（Ads declaration）**：是，应用包含广告（AdMob 激励视频 / 插屏 / Banner）
- **目标受众（Target audience）**：建议选择 **13+ / 16+ / 18+**（非面向儿童的 Families 计划），与 UMP `setTagForUnderAgeOfConsent(false)` 保持一致。
