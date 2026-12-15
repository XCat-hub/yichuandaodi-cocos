# Fruit Skewer (一串到底) — iOS App Store 上架与配置清单

本文档说明 iOS 原生桥接结构、工程配置以及接入 AdMob / UMP / ATT / Firebase 后的上架准备步骤。

---

## 一、已完成的 iOS 平台解耦与基础配置

- **TS 层**：[`assets/scripts/platform/adapters/IOSAdapter.ts`](../assets/scripts/platform/adapters/IOSAdapter.ts) 复用 `JsbBaseAdapter` 统一协议，禁用返回键退出，并按 `IOSPlatformBridge.isRewardedAdEnabled` 控制广告开关（未接 AdMob 前自动降级，避免锁死界面）。
- **原生桥接**：
  - `native/engine/ios/bridge/IOSPlatformBridge.h/.mm`：注册 `JsbBridge` 回调，处理 `bridge_ready` / `haptic` / `analytics` / `rewarded_load` / `rewarded_show` / `privacy_options` / `open_url`；初始化时将 `AVAudioSession` 设为 `AVAudioSessionCategoryAmbient`（遵守物理静音键且不打断背景音乐）。
  - `native/engine/ios/bridge/IOSHapticManager.h/.mm`：基于 `UIImpactFeedbackGenerator` 与 `UINotificationFeedbackGenerator` 提供 5 种触感。
- **工程与合规**：
  - `native/engine/ios/Info.plist` 已锁定竖屏（`UIInterfaceOrientationPortrait`）。
  - `native/engine/ios/PrivacyInfo.xcprivacy` 已声明 `UserDefaults` / `SystemBootTime` / `FileTimestamp` 隐私清单原因，并通过 `native/engine/ios/CMakeLists.txt` 自动打入包内。
  - `tools/ios.config.json` 与 `npm run ios`：默认 Bundle ID `com.yichuandaodi.game`、最低系统版本 `iOS 13.0`、Metal 渲染。

---

## 二、正式接入 iOS AdMob / UMP / ATT / Firebase 步骤

### 1. 生成 Xcode 工程
在 macOS 根目录执行：

```sh
npm run ios
```

打开 `build/ios/proj/yichuandaodi.xcodeproj`，在 **Signing & Capabilities** 确认 Bundle Identifier（`com.yichuandaodi.game`）与 Apple Development Team。

### 2. 添加 SDK 依赖（推荐 Swift Package Manager 或 CocoaPods）
- **Google Mobile Ads SDK**（内含 Google UMP）：`https://github.com/googleads/swift-package-manager-google-mobile-ads`
- **Firebase iOS SDK**（勾选 `FirebaseAnalytics`）：`https://github.com/firebase/firebase-ios-sdk`

### 3. 放入配置文件与 `Info.plist` 键值
1. 将 Firebase 后台下载的 `GoogleService-Info.plist` 放入 `native/engine/ios/GoogleService-Info.plist`（已在 `.gitignore` 忽略，不提交密钥）并在 `AppDelegate.mm` 调用 `[FIRApp configure]`。
2. 在 `native/engine/ios/Info.plist` 补充：
   - `GADApplicationIdentifier`：正式 iOS AdMob App ID（测试可用 `ca-app-pub-3940256099942544~1458002511`）
   - `NSUserTrackingUsageDescription`：ATT 弹窗文案（例如：`This identifier will be used to deliver personalized ads to you.`，并在 `zh-Hans.lproj/InfoPlist.strings` 提供中文文案）
   - `SKAdNetworkItems`：按 Google Mobile Ads 官方文档填入完整 SKAdNetwork ID 列表。
3. 在 `IOSPlatformBridge.mm` 的 `handleRewardedLoad` / `handleRewardedShow` / `handlePrivacyOptions` 中接入 `GADRewardedAd`、`UMPConsentInformation` 与 `ATTrackingManager`，并将 `self.adEnabled = YES` 后通过 `[self pushBridgeState]` 通知 JS。

---

## 三、App Store Connect 隐私与合规核对

- **隐私政策链接**：托管 [`docs/privacy-policy.html`](./privacy-policy.html) 后，同时填入 `assets/scripts/platform/AppConfig.ts` 与 App Store Connect。
- **App Privacy（隐私营养标签）**：接入 AdMob + Firebase 后需声明收集 *Usage Data (Product Interaction / Advertising Data)*、*Identifiers (Device ID)*、*Location (Coarse Location)*，不关联用户身份（Not Linked to You）；若启用 ATT 需声明 Tracking。
- **PrivacyInfo.xcprivacy**：接入 AdMob / Firebase 后，若启用追踪，将 `NSPrivacyTracking` 同步更新为 `true` 并按官方 SDK 说明保持一致。
