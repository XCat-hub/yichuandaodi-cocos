# Fruit Skewer (一串到底) — 微信小游戏接入与发版清单

本文档说明微信小游戏（`wechatgame`）在项目中的适配边界、配置项以及 4MB 主包优化要点。

---

## 一、已完成的微信小游戏适配

微信小游戏运行在纯 JS 环境，不走 `native/engine/` 与 `JsbBridge`，所有能力封装在 [`assets/scripts/platform/adapters/WeChatAdapter.ts`](../assets/scripts/platform/adapters/WeChatAdapter.ts)：

- **顶部胶囊避让**：`Platform.getSafeAreaRect()` 自动读取 `wx.getMenuButtonBoundingClientRect()`，将顶部安全区压到系统胶囊按钮下方，避免右上角静音按钮被遮挡。
- **隐私合规**：游戏内「隐私政策」按钮直接调用 `wx.openPrivacyContract()`（不外跳外部浏览器），隐藏海外 GDPR 隐私设置按钮。
- **激励视频广告**：封装 `wx.createRewardedVideoAd` 单例缓存、`onClose`（校验 `res.isEnded`）、`onError` 与超时保护；在未填入广告位 ID 前自动降级为免费提示，不会卡死界面。
- **震动与音效**：映射 `wx.vibrateShort`（`light` / `medium` / `heavy`），并在初始化时设置 `wx.setInnerAudioOption({ obeyMuteSwitch: true })` 遵守 iOS 静音键。
- **数据统计与分享**：接入 `wx.reportEvent`、`wx.showShareMenu` 与 `wx.onShareAppMessage`。
- **Debug 判定**：自动根据 `wx.getAccountInfoSync().miniProgram.envVersion` 在开发版（`develop`）/ 体验版（`trial`）开启调试条，正式版（`release`）自动关闭。

---

## 二、正式发版前需要配置的 3 处

1. **填写微信小游戏 AppID**：
   编辑 `tools/wechat.config.json` 中的 `packages.wechatgame.appid`（或在 Cocos 构建面板修改一次，`build/wechatgame/cocos.compile.config.json` 会自动沿用）。
2. **填写激励视频广告位 ID（开通流量主后）**：
   编辑 [`assets/scripts/platform/AppConfig.ts`](../assets/scripts/platform/AppConfig.ts) 中的 `APP_CONFIG.WECHAT.REWARDED_AD_UNIT_ID`（形如 `adunit-xxxxxxxxxxxxxxxx`）。留空时第 3 关起提示仍免费可用。
3. **微信公众平台隐私指引**：
   在微信公众平台 → 设置 → 用户隐私保护指引中补充完善指引并提交审核，确保 `wx.openPrivacyContract()` 可正常打开。

---

## 三、构建命令与 4MB 主包红线检查

在项目根目录执行：

```sh
npm run wechat
```

脚本会通过 Cocos Creator 3.8 导出到 `build/wechatgame`，并自动统计构建产物总大小。

### 若超过 4MB 主包上限的优化方案
当前 `assets/resources/` 约 **2.0 MB**（纹理 1.2 MB + 16 个未压缩 `.wav` 音效 752 KB），加上引擎 JS 较接近 4 MB 上限，可按优先级优化：
1. **音频压缩**：将 `assets/resources/audio/*.wav` 转为 MP3/AAC（约可从 752 KB 压至 ~120 KB），或在 Cocos 资源压缩配置中针对微信小游戏平台启用压缩。
2. **微信分包（Subpackage）**：在 Cocos Creator 中将 `resources` 或单独的音频/纹理目录配置为小游戏分包（主包只需承载首屏与启动脚本）。
3. **编译裁剪**：`Platform.ts` 已使用 `cc/env` 的 `WECHAT` 常量，打微信包时会自动剔除 Android / iOS / JSB 相关代码。
