package com.cocos.game;

import android.app.Activity;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import androidx.annotation.NonNull;

import com.cocos.lib.CocosHelper;
import com.cocos.lib.JsbBridge;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;

import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;
import com.google.firebase.FirebaseApp;
import com.google.firebase.analytics.FirebaseAnalytics;

import org.json.JSONObject;

import java.util.Iterator;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Manages Google UMP (GDPR consent), AdMob Rewarded / Interstitial / Banner ads, and Firebase Analytics on Android.
 * Fails gracefully when google-services.json is not yet present or when offline.
 */
public final class PlayServicesManager {
    private static final String TAG = "FruitSkewerPlay";
    private static final String FALLBACK_TEST_REWARDED_ID = "ca-app-pub-3940256099942544/5224354917";
    private static final String FALLBACK_TEST_INTERSTITIAL_ID = "ca-app-pub-3940256099942544/1033173712";
    private static final String FALLBACK_TEST_BANNER_ID = "ca-app-pub-3940256099942544/6300978111";

    private final Activity activity;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final AtomicBoolean mobileAdsStarted = new AtomicBoolean(false);

    private ConsentInformation consentInformation;
    private FirebaseAnalytics firebaseAnalytics;
    private volatile RewardedAd rewardedAd;
    private volatile boolean loadingRewardedAd = false;
    private volatile InterstitialAd interstitialAd;
    private volatile boolean loadingInterstitialAd = false;
    private volatile AdView bannerAdView;
    private volatile boolean bannerVisibleRequested = false;
    private volatile boolean loadingBannerAd = false;
    private volatile boolean privacyOptionsRequired = false;

    public PlayServicesManager(Activity activity) {
        this.activity = activity;
    }

    public void init() {
        initFirebaseSafely();
        initConsentAndAds();
    }

    public boolean isPrivacyOptionsRequired() {
        return privacyOptionsRequired;
    }

    public boolean isRewardedAdReady() {
        return rewardedAd != null;
    }

    private void initFirebaseSafely() {
        try {
            if (!FirebaseApp.getApps(activity).isEmpty()) {
                firebaseAnalytics = FirebaseAnalytics.getInstance(activity);
                Log.i(TAG, "Firebase Analytics initialized.");
            } else {
                Log.i(TAG, "FirebaseApp not configured (google-services.json missing); analytics will log locally.");
            }
        } catch (Throwable t) {
            Log.w(TAG, "Firebase Analytics unavailable: " + t.getMessage());
        }
    }

    private void initConsentAndAds() {
        try {
            ConsentRequestParameters params = new ConsentRequestParameters.Builder()
                .setTagForUnderAgeOfConsent(false)
                .build();

            consentInformation = UserMessagingPlatform.getConsentInformation(activity);
            consentInformation.requestConsentInfoUpdate(
                activity,
                params,
                () -> UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity, formError -> {
                    if (formError != null) {
                        Log.w(TAG, "UMP consent form error: " + formError.getMessage());
                    }
                    updatePrivacyOptionsState();
                    if (consentInformation.canRequestAds()) {
                        initializeMobileAds();
                    }
                }),
                requestError -> {
                    Log.w(TAG, "UMP consent info update failed: " + requestError.getMessage());
                    updatePrivacyOptionsState();
                    if (consentInformation.canRequestAds()) {
                        initializeMobileAds();
                    }
                }
            );

            // Returning users who already gave consent can initialize ads immediately.
            updatePrivacyOptionsState();
            if (consentInformation.canRequestAds()) {
                initializeMobileAds();
            }
        } catch (Throwable t) {
            Log.w(TAG, "UMP initialization error, falling back to MobileAds init: " + t.getMessage());
            initializeMobileAds();
        }
    }

    private void updatePrivacyOptionsState() {
        if (consentInformation == null) return;
        boolean required =
            consentInformation.getPrivacyOptionsRequirementStatus()
                == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED;
        privacyOptionsRequired = required;
        sendToJs("privacy_state", "{\"required\":" + required + "}");
    }

    public void showPrivacyOptionsForm() {
        mainHandler.post(() -> {
            if (activity.isFinishing() || activity.isDestroyed()) return;
            try {
                UserMessagingPlatform.showPrivacyOptionsForm(activity, formError -> {
                    if (formError != null) {
                        Log.w(TAG, "Privacy options form error: " + formError.getMessage());
                    }
                    updatePrivacyOptionsState();
                    if (consentInformation != null && consentInformation.canRequestAds()) {
                        initializeMobileAds();
                    }
                });
            } catch (Throwable t) {
                Log.w(TAG, "Failed to open privacy options form: " + t.getMessage());
            }
        });
    }

    private void initializeMobileAds() {
        if (!mobileAdsStarted.compareAndSet(false, true)) return;
        mainHandler.post(() -> {
            try {
                MobileAds.initialize(activity, initializationStatus -> loadRewardedAd());
            } catch (Throwable t) {
                mobileAdsStarted.set(false);
                Log.w(TAG, "MobileAds.initialize failed: " + t.getMessage());
            }
        });
    }

    private String getRewardedAdUnitId() {
        try {
            int resId = activity.getResources().getIdentifier(
                "admob_rewarded_ad_unit_id",
                "string",
                activity.getPackageName()
            );
            if (resId != 0) {
                String value = activity.getString(resId);
                if (value != null && !value.trim().isEmpty()) {
                    return value.trim();
                }
            }
        } catch (Throwable t) {
            Log.w(TAG, "Cannot read admob_rewarded_ad_unit_id: " + t.getMessage());
        }
        return FALLBACK_TEST_REWARDED_ID;
    }

    public void loadRewardedAd() {
        mainHandler.post(() -> {
            if (activity.isFinishing() || activity.isDestroyed()) return;
            if (rewardedAd != null || loadingRewardedAd) return;
            if (consentInformation != null && !consentInformation.canRequestAds()) return;
            if (!mobileAdsStarted.get()) {
                initializeMobileAds();
                return;
            }

            loadingRewardedAd = true;
            String adUnitId = getRewardedAdUnitId();
            AdRequest adRequest = new AdRequest.Builder().build();
            RewardedAd.load(activity, adUnitId, adRequest, new RewardedAdLoadCallback() {
                @Override
                public void onAdLoaded(@NonNull RewardedAd ad) {
                    loadingRewardedAd = false;
                    rewardedAd = ad;
                    sendToJs("ad_ready", "{\"ready\":true}");
                    Log.i(TAG, "Rewarded ad loaded.");
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError loadAdError) {
                    loadingRewardedAd = false;
                    rewardedAd = null;
                    sendToJs("ad_ready", "{\"ready\":false}");
                    Log.w(TAG, "Rewarded ad failed to load: " + loadAdError.getMessage());
                }
            });
        });
    }

    public void showRewardedAd(int requestId, String placement) {
        mainHandler.post(() -> {
            if (activity.isFinishing() || activity.isDestroyed()) {
                sendRewardedResult(requestId, "unavailable");
                return;
            }
            final RewardedAd ad = rewardedAd;
            if (ad == null) {
                loadRewardedAd();
                sendRewardedResult(requestId, "unavailable");
                return;
            }

            rewardedAd = null;
            sendToJs("ad_ready", "{\"ready\":false}");

            final boolean[] earned = { false };
            final boolean[] settled = { false };

            ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdDismissedFullScreenContent() {
                    if (!settled[0]) {
                        settled[0] = true;
                        sendRewardedResult(requestId, earned[0] ? "rewarded" : "dismissed");
                    }
                    loadRewardedAd();
                }

                @Override
                public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                    Log.w(TAG, "Rewarded ad failed to show (" + placement + "): " + adError.getMessage());
                    if (!settled[0]) {
                        settled[0] = true;
                        sendRewardedResult(requestId, "unavailable");
                    }
                    loadRewardedAd();
                }
            });

            try {
                ad.show(activity, rewardItem -> earned[0] = true);
            } catch (Throwable t) {
                Log.w(TAG, "Exception showing rewarded ad: " + t.getMessage());
                if (!settled[0]) {
                    settled[0] = true;
                    sendRewardedResult(requestId, "unavailable");
                }
                loadRewardedAd();
            }
        });
    }

    public void logAnalyticsEvent(String jsonPayload) {
        if (jsonPayload == null || jsonPayload.isEmpty()) return;
        try {
            JSONObject obj = new JSONObject(jsonPayload);
            String eventName = obj.optString("name", "");
            if (eventName.isEmpty()) return;

            JSONObject paramsObj = obj.optJSONObject("params");
            if (firebaseAnalytics == null) {
                Log.d(TAG, "[Analytics local] " + eventName + " " + (paramsObj != null ? paramsObj.toString() : "{}"));
                return;
            }

            Bundle bundle = new Bundle();
            if (paramsObj != null) {
                Iterator<String> keys = paramsObj.keys();
                while (keys.hasNext()) {
                    String key = keys.next();
                    Object val = paramsObj.opt(key);
                    if (val instanceof Integer) {
                        bundle.putLong(key, ((Integer) val).longValue());
                    } else if (val instanceof Long) {
                        bundle.putLong(key, (Long) val);
                    } else if (val instanceof Double) {
                        bundle.putDouble(key, (Double) val);
                    } else if (val instanceof Number) {
                        bundle.putDouble(key, ((Number) val).doubleValue());
                    } else if (val != null) {
                        bundle.putString(key, String.valueOf(val));
                    }
                }
            }
            firebaseAnalytics.logEvent(eventName, bundle);
        } catch (Throwable t) {
            Log.w(TAG, "logAnalyticsEvent failed: " + t.getMessage());
        }
    }

    private void sendRewardedResult(int requestId, String status) {
        sendToJs("rewarded_result", "{\"requestId\":" + requestId + ",\"status\":\"" + status + "\"}");
    }

    private void sendToJs(final String event, final String payload) {
        CocosHelper.runOnGameThread(() -> JsbBridge.sendToScript(event, payload));
    }

    // ------------------------------------------------------------ Interstitial

    private String getInterstitialAdUnitId() {
        try {
            int resId = activity.getResources().getIdentifier(
                "admob_interstitial_ad_unit_id",
                "string",
                activity.getPackageName()
            );
            if (resId != 0) {
                String value = activity.getString(resId);
                if (value != null && !value.trim().isEmpty()) {
                    return value.trim();
                }
            }
        } catch (Throwable t) {
            Log.w(TAG, "Cannot read admob_interstitial_ad_unit_id: " + t.getMessage());
        }
        return FALLBACK_TEST_INTERSTITIAL_ID;
    }

    public void loadInterstitialAd() {
        mainHandler.post(() -> {
            if (activity.isFinishing() || activity.isDestroyed()) return;
            if (interstitialAd != null || loadingInterstitialAd) return;
            if (consentInformation != null && !consentInformation.canRequestAds()) return;
            if (!mobileAdsStarted.get()) {
                initializeMobileAds();
                return;
            }

            loadingInterstitialAd = true;
            InterstitialAd.load(activity, getInterstitialAdUnitId(), new AdRequest.Builder().build(),
                new InterstitialAdLoadCallback() {
                    @Override
                    public void onAdLoaded(@NonNull InterstitialAd ad) {
                        loadingInterstitialAd = false;
                        interstitialAd = ad;
                        Log.i(TAG, "Interstitial ad loaded.");
                    }

                    @Override
                    public void onAdFailedToLoad(@NonNull LoadAdError loadAdError) {
                        loadingInterstitialAd = false;
                        interstitialAd = null;
                        Log.w(TAG, "Interstitial ad failed to load: " + loadAdError.getMessage());
                    }
                });
        });
    }

    public void showInterstitialAd(int requestId, String placement) {
        mainHandler.post(() -> {
            final InterstitialAd ad = interstitialAd;
            if (activity.isFinishing() || activity.isDestroyed() || ad == null) {
                sendInterstitialResult(requestId, "unavailable");
                loadInterstitialAd();
                return;
            }
            interstitialAd = null;
            final boolean[] settled = { false };
            ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdDismissedFullScreenContent() {
                    if (!settled[0]) {
                        settled[0] = true;
                        sendInterstitialResult(requestId, "shown");
                    }
                    loadInterstitialAd();
                }

                @Override
                public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                    Log.w(TAG, "Interstitial failed to show (" + placement + "): " + adError.getMessage());
                    if (!settled[0]) {
                        settled[0] = true;
                        sendInterstitialResult(requestId, "unavailable");
                    }
                    loadInterstitialAd();
                }
            });
            try {
                ad.show(activity);
            } catch (Throwable t) {
                Log.w(TAG, "Exception showing interstitial: " + t.getMessage());
                if (!settled[0]) {
                    settled[0] = true;
                    sendInterstitialResult(requestId, "unavailable");
                }
                loadInterstitialAd();
            }
        });
    }

    private void sendInterstitialResult(int requestId, String status) {
        sendToJs("interstitial_result", "{\"requestId\":" + requestId + ",\"status\":\"" + status + "\"}");
    }

    // ==================== Banner ====================

    private String resolveBannerAdUnitId() {
        try {
            int resId = activity.getResources().getIdentifier(
                "admob_banner_ad_unit_id",
                "string",
                activity.getPackageName()
            );
            if (resId != 0) {
                String id = activity.getString(resId);
                if (id != null && !id.isEmpty()) return id;
            }
        } catch (Throwable t) {
            Log.w(TAG, "Cannot read admob_banner_ad_unit_id: " + t.getMessage());
        }
        return FALLBACK_TEST_BANNER_ID;
    }

    public void showBannerAd() {
        mainHandler.post(() -> {
            bannerVisibleRequested = true;
            if (activity.isFinishing() || activity.isDestroyed()) return;
            if (consentInformation != null && !consentInformation.canRequestAds()) {
                Log.i(TAG, "Banner skipped: canRequestAds=false");
                return;
            }
            ensureBannerAdView();
            AdView view = bannerAdView;
            if (view == null) return;
            view.setVisibility(View.VISIBLE);
            if (!loadingBannerAd && !view.isLoading()) {
                // Reload when becoming visible so a stale empty view can recover.
                loadBannerAd();
            }
        });
    }

    public void hideBannerAd() {
        mainHandler.post(() -> {
            bannerVisibleRequested = false;
            AdView view = bannerAdView;
            if (view != null) {
                view.setVisibility(View.GONE);
            }
        });
    }

    private void ensureBannerAdView() {
        if (bannerAdView != null) return;
        try {
            AdView adView = new AdView(activity);
            adView.setAdSize(AdSize.BANNER);
            adView.setAdUnitId(resolveBannerAdUnitId());
            adView.setVisibility(View.GONE);
            adView.setAdListener(new AdListener() {
                @Override
                public void onAdLoaded() {
                    loadingBannerAd = false;
                    Log.i(TAG, "Banner loaded.");
                    if (!bannerVisibleRequested && bannerAdView != null) {
                        bannerAdView.setVisibility(View.GONE);
                    }
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError loadAdError) {
                    loadingBannerAd = false;
                    Log.w(TAG, "Banner failed to load: " + loadAdError.getMessage());
                }
            });

            FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT,
                FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL
            );
            ViewGroup root = activity.findViewById(android.R.id.content);
            if (root == null) {
                Log.w(TAG, "Banner: content root missing");
                return;
            }
            root.addView(adView, params);
            bannerAdView = adView;
            loadBannerAd();
        } catch (Throwable t) {
            Log.w(TAG, "Banner AdView setup failed: " + t.getMessage());
            bannerAdView = null;
        }
    }

    private void loadBannerAd() {
        if (loadingBannerAd) return;
        if (consentInformation != null && !consentInformation.canRequestAds()) return;
        final AdView view = bannerAdView;
        if (view == null) return;
        loadingBannerAd = true;
        try {
            view.loadAd(new AdRequest.Builder().build());
        } catch (Throwable t) {
            loadingBannerAd = false;
            Log.w(TAG, "Banner load exception: " + t.getMessage());
        }
    }

    public void pauseBannerAd() {
        mainHandler.post(() -> {
            AdView view = bannerAdView;
            if (view != null) {
                try { view.pause(); } catch (Throwable ignored) {}
            }
        });
    }

    public void resumeBannerAd() {
        mainHandler.post(() -> {
            AdView view = bannerAdView;
            if (view != null) {
                try { view.resume(); } catch (Throwable ignored) {}
            }
        });
    }

    public void destroyBannerAd() {
        mainHandler.post(() -> {
            bannerVisibleRequested = false;
            AdView view = bannerAdView;
            bannerAdView = null;
            loadingBannerAd = false;
            if (view != null) {
                try {
                    ViewGroup parent = (ViewGroup) view.getParent();
                    if (parent != null) parent.removeView(view);
                    view.destroy();
                } catch (Throwable t) {
                    Log.w(TAG, "Banner destroy failed: " + t.getMessage());
                }
            }
        });
    }

}
