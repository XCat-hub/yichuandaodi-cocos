/****************************************************************************
Copyright (c) 2015-2016 Chukong Technologies Inc.
Copyright (c) 2017-2018 Xiamen Yaji Software Co., Ltd.

http://www.cocos2d-x.org

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
****************************************************************************/
package com.cocos.game;

import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.util.Log;

import com.cocos.lib.CocosActivity;
import com.cocos.lib.CocosHelper;
import com.cocos.lib.JsbBridge;
import com.cocos.service.SDKWrapper;

import org.json.JSONObject;

public class AppActivity extends CocosActivity {

    private static final String TAG = "FruitSkewerActivity";
    private static volatile boolean sIsDebuggable = false;
    private static volatile PlayServicesManager sPlayServicesManager = null;

    private PlayServicesManager playServicesManager;
    private BillingManager billingManager;

    public static boolean isDebugBuild() {
        return sIsDebuggable;
    }

    public static boolean isPrivacyOptionsRequired() {
        PlayServicesManager manager = sPlayServicesManager;
        return manager != null && manager.isPrivacyOptionsRequired();
    }

    public static boolean isRewardedAdReady() {
        PlayServicesManager manager = sPlayServicesManager;
        return manager != null && manager.isRewardedAdReady();
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        sIsDebuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        // DO OTHER INITIALIZATION BELOW
        SDKWrapper.shared().init(this);
        playServicesManager = new PlayServicesManager(this);
        sPlayServicesManager = playServicesManager;
        setupNativeBridge();
        playServicesManager.init();
        billingManager = new BillingManager(this);
        billingManager.start();
    }

    private void setupNativeBridge() {
        JsbBridge.setCallback((arg0, arg1) -> {
            String payload = arg1 != null ? arg1 : "";
            if ("bridge_ready".equals(arg0)) {
                pushBridgeState();
            } else if ("haptic".equals(arg0)) {
                triggerHaptic(payload);
            } else if ("analytics".equals(arg0)) {
                if (playServicesManager != null) {
                    playServicesManager.logAnalyticsEvent(payload);
                }
            } else if ("rewarded_load".equals(arg0)) {
                if (playServicesManager != null) {
                    playServicesManager.loadRewardedAd();
                }
            } else if ("rewarded_show".equals(arg0)) {
                handleRewardedShow(payload);
            } else if ("privacy_options".equals(arg0)) {
                if (playServicesManager != null) {
                    playServicesManager.showPrivacyOptionsForm();
                }
            } else if ("open_url".equals(arg0)) {
                openExternalUrl(payload);
            } else if ("interstitial_load".equals(arg0)) {
                if (playServicesManager != null) {
                    playServicesManager.loadInterstitialAd();
                }
            } else if ("interstitial_show".equals(arg0)) {
                handleInterstitialShow(payload);
            } else if ("banner_show".equals(arg0)) {
                if (playServicesManager != null) {
                    playServicesManager.showBannerAd();
                }
            } else if ("banner_hide".equals(arg0)) {
                if (playServicesManager != null) {
                    playServicesManager.hideBannerAd();
                }
            } else if ("billing_query".equals(arg0)) {
                if (billingManager != null) billingManager.handleQuery(payload);
            } else if ("billing_purchase".equals(arg0)) {
                if (billingManager != null) billingManager.handlePurchase(payload);
            } else if ("billing_restore".equals(arg0)) {
                if (billingManager != null) billingManager.handleRestore(payload);
            }
        });
    }

    private void pushBridgeState() {
        boolean privacyRequired = playServicesManager != null && playServicesManager.isPrivacyOptionsRequired();
        boolean adReady = playServicesManager != null && playServicesManager.isRewardedAdReady();
        final String json = "{\"adEnabled\":true,\"adReady\":" + adReady + ",\"privacyRequired\":" + privacyRequired + "}";
        CocosHelper.runOnGameThread(() -> JsbBridge.sendToScript("bridge_state", json));
    }

    private void handleRewardedShow(String payload) {
        int requestId = 0;
        String placement = "";
        try {
            if (!payload.isEmpty()) {
                JSONObject obj = new JSONObject(payload);
                requestId = obj.optInt("requestId", 0);
                placement = obj.optString("placement", "");
            }
        } catch (Throwable t) {
            Log.w(TAG, "Failed to parse rewarded_show payload: " + t.getMessage());
        }
        if (playServicesManager != null) {
            playServicesManager.showRewardedAd(requestId, placement);
        } else {
            final int id = requestId;
            CocosHelper.runOnGameThread(() ->
                JsbBridge.sendToScript("rewarded_result", "{\"requestId\":" + id + ",\"status\":\"unavailable\"}")
            );
        }
    }

    private void handleInterstitialShow(String payload) {
        int requestId = 0;
        String placement = "";
        try {
            if (!payload.isEmpty()) {
                JSONObject obj = new JSONObject(payload);
                requestId = obj.optInt("requestId", 0);
                placement = obj.optString("placement", "");
            }
        } catch (Throwable t) {
            Log.w(TAG, "Failed to parse interstitial_show payload: " + t.getMessage());
        }
        if (playServicesManager != null) {
            playServicesManager.showInterstitialAd(requestId, placement);
        } else {
            final int id = requestId;
            CocosHelper.runOnGameThread(() ->
                JsbBridge.sendToScript("interstitial_result", "{\"requestId\":" + id + ",\"status\":\"unavailable\"}")
            );
        }
    }

    private void openExternalUrl(String url) {
        if (url == null || url.isEmpty()) {
            return;
        }
        String lower = url.toLowerCase();
        if (!lower.startsWith("https://") && !lower.startsWith("http://")) {
            return;
        }
        runOnUiThread(() -> {
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                startActivity(intent);
            } catch (Throwable t) {
                Log.w(TAG, "Failed to open URL: " + t.getMessage());
            }
        });
    }

    private void triggerHaptic(String style) {
        try {
            Vibrator vibrator;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                vibrator = vm != null ? vm.getDefaultVibrator() : null;
            } else {
                vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (vibrator == null || !vibrator.hasVibrator()) {
                return;
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if ("success".equals(style)) {
                    vibrator.vibrate(VibrationEffect.createWaveform(new long[]{0, 16, 40, 26}, new int[]{0, 120, 0, 180}, -1));
                } else if ("error".equals(style)) {
                    vibrator.vibrate(VibrationEffect.createWaveform(new long[]{0, 30, 40, 30}, new int[]{0, 180, 0, 180}, -1));
                } else if ("heavy".equals(style)) {
                    vibrator.vibrate(VibrationEffect.createOneShot(36, 200));
                } else if ("medium".equals(style)) {
                    vibrator.vibrate(VibrationEffect.createOneShot(20, 140));
                } else {
                    vibrator.vibrate(VibrationEffect.createOneShot(10, 80));
                }
            } else {
                long ms = "heavy".equals(style) ? 36 : ("medium".equals(style) ? 20 : 10);
                vibrator.vibrate(ms);
            }
        } catch (Throwable ignored) {
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (playServicesManager != null) {
            playServicesManager.resumeBannerAd();
        }
        SDKWrapper.shared().onResume();
        if (billingManager != null) {
            billingManager.onResume();
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (playServicesManager != null) {
            playServicesManager.pauseBannerAd();
        }
        SDKWrapper.shared().onPause();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (playServicesManager != null) {
            playServicesManager.destroyBannerAd();
        }
        if (sPlayServicesManager == playServicesManager) {
            sPlayServicesManager = null;
        }
        if (billingManager != null) {
            billingManager.destroy();
            billingManager = null;
        }
        // Workaround in https://stackoverflow.com/questions/16283079/re-launch-of-activity-on-home-button-but-only-the-first-time/16447508
        if (!isTaskRoot()) {
            return;
        }
        SDKWrapper.shared().onDestroy();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        SDKWrapper.shared().onActivityResult(requestCode, resultCode, data);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        SDKWrapper.shared().onNewIntent(intent);
    }

    @Override
    protected void onRestart() {
        super.onRestart();
        SDKWrapper.shared().onRestart();
    }

    @Override
    protected void onStop() {
        super.onStop();
        SDKWrapper.shared().onStop();
    }

    @Override
    public void onBackPressed() {
        SDKWrapper.shared().onBackPressed();
        super.onBackPressed();
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        SDKWrapper.shared().onConfigurationChanged(newConfig);
        super.onConfigurationChanged(newConfig);
    }

    @Override
    protected void onRestoreInstanceState(Bundle savedInstanceState) {
        SDKWrapper.shared().onRestoreInstanceState(savedInstanceState);
        super.onRestoreInstanceState(savedInstanceState);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        SDKWrapper.shared().onSaveInstanceState(outState);
        super.onSaveInstanceState(outState);
    }

    @Override
    protected void onStart() {
        SDKWrapper.shared().onStart();
        super.onStart();
    }

    @Override
    public void onLowMemory() {
        SDKWrapper.shared().onLowMemory();
        super.onLowMemory();
    }
}
