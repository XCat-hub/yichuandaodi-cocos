# 修改记录

## 2026-12-16 上线前关卡与内容评估

### 要求

现在只有 20 个关卡。要发布上线的话，从资深游戏规划师的视角，还需不需要调整；如果需要，怎样调整才能让游戏更丰满、更吸引人。

### 结论

需要调整。本次只做评估，未改动代码。20 关可用于小范围测试，不足以支撑正式上线。

### 依据（来自 `npm run levels` 与代码）

- 难度分从第 1 关 0.27 升到第 20 关 12.64，平均每关升 0.65，没有回落。
- 可通关开局数从 24 降到 2 至 4（第 18、19 关只有 2 个）。
- 每关 6 至 10 签，全部内容估算 30 至 60 分钟（未实测）。
- 第 20 关通关后只打开选关面板，没有后续内容。
- 关卡外只有最佳签数，没有星级、每日内容或收集。
- 全部 20 关是同一套规则：6×6 满盘、7 格竹签、无特殊水果。
- 提示从第 3 关起要看广告，撤销免费不限次。

### 方案

| 优先级 | 调整 | 落点 |
| --- | --- | --- |
| P0 | 扩到 60 至 80 关，把现有 20 关的难度跨度摊开，平均每关升约 0.2 | `Campaign.ts`，用 `npm run levels:build` 产候选 |
| P0 | 按 10 关一章做锯齿曲线，章首回落、章末小高峰 | `tools/report.mjs` 里 0.35 至 1.05 的相邻差校验改为按章校验 |
| P0 | 通关后有内容可玩：每日挑战，按日期从已校验的盘面池取题 | 新增入口与存档字段 |
| P1 | 三星评价：达到最少签数三星，多一签两星，其余一星 | 复用 `bestMoves` 和求解器的最少步数 |
| P1 | 每章引入一个新机制：异形果盘、挡签障碍、万能水果 | `GameEngine.ts`、`tools/difficulty.mjs` |
| P1 | 章节奖励：星星解锁竹签皮肤和背景 | 新增 |
| P2 | 金币、商店、签到、装修 | 留到留存数据验证之后 |

### 风险与待确认

- 难度分是模型值，真实通过率要靠埋点数据校准。
- 异形果盘需要同步调整进度计数（`TOTAL_CELLS`）、最佳签数校验（6 至 11）和 `difficulty.mjs` 的 36 格校验。
- 扩关会影响旧存档。已通关第 20 关的玩家存档停在第 20 关（`SaveManager.commit` 把 `currentLevel` 封顶在最后一关），扩关后要让他们直接解锁第 21 关。如果现有 20 关的盘面或顺序变了，还要像 v2 升 v3 那样做一次存档迁移。
- `AppConfig.ts` 的隐私政策地址仍是 `example.com`，微信激励视频广告位 ID 为空，上线前要填。

## 2026-12-16 最优解法排序、调试面板星级与盘面布局调整

### 要求

根据评估结论推进 P1 的三星评价落地，并调整游戏主界面布局与解法展示。

### 改动

- `SolutionCatalog.ts`：子分支按剩余最少步数升序排列（并列按移动序号），使 `getPath(0)` 恒为最少步数解（三星最优）；`OpeningGroup` 新增 `minSteps`，开局分组同样按最优优先排序，索引区间划分保持不变。
- `I18n.ts` / `GameApp.ts`：调试解法列表展示每条路线的星级（3★ 标为最佳），最优路线用高亮配色；文案新增中英文星级后缀。
- `GameApp.ts`：盘面与竹签槽上下对调（盘面 `y` 342 → 472.5，竹签槽 622.5 → 197.5，弹出文字 519 → 190），并调整节点构建顺序。
- `tools/test.mjs`：补充断言——开局按 `minSteps` 升序且等于 `sol.minSteps`、`getPath(0)` 恒为三星最优、最优路线经 `GameSession` 回放可通关，并逐关校验。

### 验证

- 本机 Node v22.14.0 缺少 `module.registerHooks`（需 22.15+），`npm test` 无法运行，需在较新 Node 环境下复跑。

## 2026-12-16 精简提示文案与选关面板布局

### 改动

- `Campaign.ts`：每关手写提示改为仅保留 4 个里程碑关卡的 `ONBOARDING_TIPS`（第 1、11、21、31 关：操作、星果、异形盘、木块），其余关卡提示为空。
- `I18n.ts`：删除未再使用的文案项（`feedbackWarn`、`tipDefault`、`tipDaily`、`tipGuide`、`tipLevel1DeadEnd`、`tipHintShown`、`tipCombo`、`pickerHintNormal`、`pickerStarRule`、`pickerProgress`、`pickerStatusBest`），长文案整体压缩；`tipRescued`、`winMessage`、`winDailyMessage`、`pickerLockedHint` 等签名简化。
- `GameApp.ts`：提示统一走 `setTip`/`showTransientTip`；删掉连消提示与失败后的连消残留；每日不再显示每日 tip；通关弹窗在未破纪录时不重复展示最佳成绩。
- `LevelPicker.ts`：面板高度 1080 → 1000，所有元素整体上移收紧；移除三星规则图例，锁定提示改为点击锁格时才显示。
- `tools/report.mjs` / `tools/test.mjs`：提示校验改为只校验 4 个里程碑关卡，其余关卡断言提示为空。

### 验证

- 本机 Node 版本过低（缺 `module.registerHooks`），未能运行 `npm test`。

## 2026-12-16 每日挑战改为工具栏模式切换

### 改动

- `GameApp.ts`：工具栏「选关」按钮改为「每日 / 主线」模式切换（`ModeSwitchBtn`），带手绘日历图标与主线返回图标；每日与主线互相切换时暂存各自进度并提示（`tipDailySaved` / `tipCampaignSaved`）；每日模式点顶栏关卡胶囊改为打开每日概览弹窗（日期、机制标签、三星、连胜/累计、继续或返回主线）。
- 每日入口不再放选关面板里，选关面板移除每日横幅，整体重排（标题 362、章节页签 228、格子起始 48 等）；底部按钮改为引导冲三星 / 全清重玩（`pickerChaseThreeStar`、`pickerAllPerfect`）；关卡格会识别当前关的进行中存档也显示「继续」。
- `SaveManager.ts`：新增 `lastMode`，用于启动时若上次在每日且今日有进度则直接续玩今日挑战；`hasDailyResume` / `shouldResumeDailyOnLaunch`，通关或离开后清理。
- `AppConfig.ts`：新增 `DAILY_BADGE_UNLOCK_LEVEL = 5`，主线解锁到第 6 关（或做过每日）后才在按钮上显示每日红点；徽章状态区分 unset/dot/resume/done。
- `DrawHelper.ts`：新增 `drawDailyIcon`、`drawMainlineIcon`、`drawDailyBadge`。
- `I18n.ts` / `tools/test.mjs`：新增模式切换与每日概览文案，移除面板内每日文案；补充对应断言。

### 验证

- 本机 Node 版本过低（缺 `module.registerHooks`），未能运行 `npm test`。

## 2026-12-17 移除每日挑战以聚焦主线首发

### 要求

- 去掉每日（Daily）功能以便尽快上线；排行榜等社交功能暂不做（后续有需要再评估）。

### 改动

- 删除 `assets/scripts/core/DailyChallenge.ts` 及对应 `.meta`。
- `GameApp.ts`：工具栏恢复为「选关（`SelectLevelBtn` + `icon_grid`）」入口，同时兼容构建脚本中的 `SelectLevelBtn` 校验；移除每日模式切换、每日红点徽章、每日概览弹窗、顶栏绿色每日样式、通关后跳转每日等逻辑，埋点参数恢复主线字段。
- `GameSession.ts` / `SaveManager.ts`：移除 `DailyResumeState`、`validDailyResume`、`forDaily`、`dailyRecords`、`dailyResume`、`lastMode` 及每日统计方法；旧存档中的遗留每日字段解码时自动忽略，不影响主线进度。
- `I18n.ts` / `DrawHelper.ts` / `LevelPicker.ts` / `AppConfig.ts`：恢复 `btnLevels` 文案，移除每日专用文案、绘制函数（`drawDailyIcon`、`drawMainlineIcon`、`drawDailyBadge`）、`isPlayingDaily` 参数和 `DAILY_BADGE_UNLOCK_LEVEL` 配置；保留选关面板的 70 关分章、三星评价与冲三星引导。
- `tools/test.mjs` / `tools/report.mjs`：移除每日盘面池与每日存档测试，保留主线 70 关、特殊机制、存档迁移与解法目录校验。

### 验证

- 使用 Node v22.23.5 运行 `tools/test.mjs` 与 `tools/report.mjs --check` 全部通过（70 关 7 章与核心逻辑、迁移、解法目录校验均通过）。
- 使用 Node `stripTypeScriptTypes` 对 `assets/scripts/` 全部 TS 文件语法校验通过。

## 2026-12-17 移除万能水果（星果）机制

### 要求

- 去掉万能水果（彩虹星果 `W`）功能，保留 70 关 7 章的锯齿难度曲线以及异形果盘、挡签木块机制。

### 改动

- `GameEngine.ts`：移除 `WILD_FRUIT`、`NormalFruitCode`、`NORMAL_FRUIT_CODES`、`isNormalFruit`、`isWildFruit`、`canMatchThree` 及 `BoardFeatures.wildCount` / `hasWild`；恢复精确三连匹配与仅校验五种普通水果（`S/O/P/B/G`）的 `validateBoard`。
- `Campaign.ts`：保持 70 关 7 章锯齿曲线，替换原含星果的第 2、5、7 章盘面——第 2 章改为「巧穿连消 / Sweet Chains」（经典进阶）、第 5 章改为「巧盘纵横 / Shaped Mastery」（异形进阶）、第 7 章「果摊之巅 / Grand Finale」改为异形果盘 + 挡签木块终章；移除第 11 关星果引导提示（保留第 1、21、31 关引导）。
- `GameApp.ts` / `LevelPicker.ts` / `I18n.ts` / `AudioManager.ts` / `AssetLoader.ts`：移除星果光环渲染、彩虹果汁粒子、百搭消除飘字与音效（`playWild` / `popWild`）、选关星果角标及对应纹理/音频加载项，更新帮助页与升级提示文案。
- 删除未再使用的星果美术与音频资源：`assets/resources/textures/W.png`、`W_skewered.png`、`assets/resources/audio/wild.wav`（含 `.meta`）以及 `tools/art/W.svg`、`W_skewered.svg`；清理 `tools/export_assets.py` 中的 `synth_wild`。
- `tools/difficulty.mjs` / `tools/generate.mjs` / `tools/report.mjs` / `tools/test.mjs`：移除星果生成参数、列项与测试，新增拒绝 `'W'` 盘面校验以及第 5、6、7 章机制断言。

### 验证

- 使用 Node v22.23.5 运行 `tools/test.mjs` 与 `tools/report.mjs --check` 全部通过（70 关 7 章，章内难度差 `0.1497..0.6385`）。
- 使用 Node `stripTypeScriptTypes` 对 `assets/scripts/` 全部 22 个 TS 文件语法校验通过。

## 2026-12-17 应用图标与启动页品牌统一

### 要求

- 统一 Android / iOS 应用图标与启动页视觉，使用浅绿果摊主题背景，减少启动白屏。

### 改动

- 新增品牌源图：`tools/art/app_icon_1024.png`、`tools/art/play_store_icon_512.png`、`tools/art/splash_master_9x20.png` 与 `settings/splash_bg.png`。
- Android：更新各密度 `ic_launcher.png`，新增自适应图标资源（`mipmap-anydpi-v26`、`ic_launcher_foreground.png`、`values/colors.xml` 底色 `#DBF6DF`），新增 `values/styles.xml` / `values-v31/styles.xml`（`AppTheme`、`windowSplashScreenBackground`）与 `drawable/launch_screen.xml`、`drawable-nodpi/launch_screen_bg.jpg`，`AndroidManifest.xml` 改用 `@style/AppTheme`。
- iOS：更新 `AppIcon.appiconset` 全部尺寸图标与 `LaunchScreenBackground*.png`。
- 构建配置与场景：`settings/v2/packages/builder.json` 增加自定义启动图与背景色（`#DBF6DF`，展示 1200ms），`Main.scene` 背景色同步为 `#DBF6DF`。

### 验证

- 使用 Node v22.23.5 运行 `tools/test.mjs` 与 `tools/report.mjs --check` 全部通过。

## 2026-12-18 关卡精简为 50 关 5 章并重排节奏

### 要求

- 试玩第 2 章的几个关卡，感觉难度都一样，有点乏味。调整关卡让它更吸引人。
- 关卡数不必到 70，少很多也可以，但不能少到不像一个上线的游戏。

### 诊断（`tools/report.mjs` 对原 70 关的数据）

- 第 2 章首关 1.78 比第 1 章末关 2.66 还低，第 5 到 15 关连续 11 关的难度分都在 1.6 至 3.0。
- 第 2 章十关里，最少签数有 7 关是 7，横竖切换有 8 关是 1 次，可通关开局 8 至 11 个，9 关没有无消除步。难度分从 1.78 涨到 4.46，但这些玩家能感知的指标基本不变。
- 前 20 关都是 6×6 满盘，第 21 关才有异形果盘，第 31 关才有木块。
- 校验规则要求章内相邻关难度差在 0.10 至 0.70，只有匀速爬坡，没有高潮和喘息。

### 方案

- 70 关 7 章改为 50 关 5 章，每章仍是 10 关。全部盘面从原 70 关里挑选重排，没有新造盘面，最少签数沿用原值。
- 新机制提前：异形果盘从第 21 关提到第 11 关，木块从第 31 关提到第 21 关，第 28、30 关开始出现异形加木块的组合盘。
- 每章节奏：爬坡到中段小高峰，第 6 或第 7 关安排一关喘息，再爬到章末最难关。
- 第 4 章异形盘和组合盘交替出现，相邻关盘形不重复。

| 章 | 关卡 | 内容 | 难度分 | 取自原关卡 |
| --- | --- | --- | --- | --- |
| 1 初试果摊 | 1 至 10 | 经典满盘 | 0.27 至 4.46 | 1、2、3、4、7、10、12、15、18、20 |
| 2 奇形果盘 | 11 至 20 | 异形果盘 | 3.42 至 6.38 | 21、22、23、25、27、24、26、28、29、30 |
| 3 木块拦路 | 21 至 30 | 木块，末段两关组合盘 | 4.74 至 8.37 | 31、32、33、35、37、34、38、51、40、53 |
| 4 木桩迷阵 | 31 至 40 | 异形盘与组合盘交替 | 6.61 至 10.18 | 41、43、52、46、54、55、44、49、50、58 |
| 5 果摊之巅 | 41 至 50 | 异形加木块 | 9.32 至 13.75 | 56、61、63、64、66、60、67、68、69、70 |

删掉的 20 关：原第 5、6、8、9、11、13、14、16、17、19、36、39、42、45、47、48、57、59、62、65 关。章节名去掉「巧穿连消」「巧盘纵横」。

### 改动

- `Campaign.ts`：关卡表改为 50 关，章节名改为 5 个，异形盘和木块的引导提示从序号 20、30 移到 10、20。
- `SaveManager.ts`：关卡序号变了，存档键从 `yichuandaodi_save_v5` 升到 `v6`。v5 存档按原有迁移规则处理：解锁进度封顶到新的最后一关，只保留第 1 关的最佳签数，旧存档保留不删。
- `tools/report.mjs`：关卡数和章节数改为 50 和 5；章内校验由匀速爬坡改为每章恰好一关喘息（第 6 或第 7 关，回落至少 0.30）、其余关上升至少 0.10、相对章内最高分一次最多上升 1.00、章末关为全章最难；各章机制断言按新章节对应。
- `tools/test.mjs`：关卡数、章节范围、引导提示序号、解法目录抽查关卡同步更新，新增 v5 到 v6 的迁移用例。

### 验证

- 使用 Node v24.24.0 运行 `tools/test.mjs` 与 `tools/report.mjs --check` 全部通过（50 关 5 章，最小上升 0.1328，最大爬升 0.8924）。
- 脚本核对：50 个盘面都在原 70 关里，最少签数一致，没有重复。
- 没有在 Cocos 编辑器或真机上试玩。

### 风险与待确认

- 难度分是模型值。原第 2 章分数在涨而体感是平的，说明低分段它和体感对不上，新曲线是否好玩要靠试玩确认。
- 第 1 章末关从 2.66 提到 4.46，新手前 10 关的坡度变陡了。
- 第 3 章前 7 关都是三块木块贴边的同一类盘面，可能又会显得重复。
- 撤销免费且不限次，失败没有代价，这一点同样会削弱难度体感，本次没有改。

## 2026-12-25 应用内隐私政策链接改为公开 Google 文档

### 要求

- 同步改 app 的隐私政策链接。
- 将应用内打开的隐私政策从占位地址 `https://example.com/fruit-skewer/privacy-policy.html` 改为公开 Google 文档：`https://docs.google.com/document/d/1n2xkW0SusUWd_jFpgbrQneCRAwHvDAdaMaKb6_EzNMo/view`。
- 文档标题为 “Privacy Policy — Fruit Skewer”，仅英文，持链接者可查看。
- 找出应用自身使用该隐私政策 URL 的全部位置并指向该 Google 文档。上架说明文档仅在它记录了应用当前隐私政策 URL 时才改，不改写无关的上架步骤。
- 不改广告、计费或其他行为；不发布到 Google Play；不提交密钥。
- 打开 Pull Request，不合并，不直接推送到 main。
- 随后改为：隐私政策 URL 更新后直接合入 main，并将 main 推送到 GitHub；若已打开 Pull Request 则合并该 PR。不发布到 Google Play。

### 方案

- 应用内 Android / iOS / Web 的「隐私政策」按钮最终都读取 `assets/scripts/platform/AppConfig.ts` 的 `APP_CONFIG.PRIVACY_POLICY_URL`，再经 `JsbBaseAdapter.openPrivacyPolicy()` 或 `WebAdapter.openPrivacyPolicy()` 打开。微信小游戏走 `wx.openPrivacyContract()`，不使用该 URL。
- 只改 `AppConfig.ts` 中这一处常量。`docs/play-store-setup.md` 与 `docs/app-store-setup.md` 写的是托管 `docs/privacy-policy.html` 的上架步骤，没有把 `example.com` 记为应用当前链接，因此不改。
- 不改广告、计费、原生 `open_url` 实现或其他配置。
- 按后续要求将上述提交合入 `main` 并推送到 GitHub，不发布到 Google Play。

### 改动

- `AppConfig.ts`：`PRIVACY_POLICY_URL` 改为上述 Google 文档 view 链接。
- `history.md`：记录本次要求与方案。

### 验证

- 全仓库检索确认应用代码中不再出现 `https://example.com/fruit-skewer/privacy-policy.html`。
- 公开导出该 Google 文档文本，确认标题为 “Privacy Policy — Fruit Skewer”，且无需登录即可读取。
- `npm test` 通过。
- 未在 Cocos 编辑器或真机上点击「隐私政策」按钮。
- 按后续要求将变更合入 main 并推送到 GitHub。
