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
