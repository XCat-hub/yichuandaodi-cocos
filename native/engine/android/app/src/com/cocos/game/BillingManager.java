package com.cocos.game;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.cocos.lib.CocosHelper;
import com.cocos.lib.JsbBridge;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Google Play Billing for the one-time, non-consumable "remove_ads" product. No backend:
 * ownership is read from queryPurchasesAsync and cached by the game on the JS side.
 *
 * JS -> Native: billing_query / billing_purchase / billing_restore, JSON { requestId }
 * Native -> JS: billing_result, JSON { requestId, status, owned, online }
 *               entitlement_state, JSON { owned, online } (unsolicited launch / resume sync)
 */
public final class BillingManager implements PurchasesUpdatedListener {
    public static final String REMOVE_ADS_PRODUCT_ID = "remove_ads";
    private static final String TAG = "FruitSkewerBilling";

    private interface ConnectionCallback {
        void onConnected();
        void onFailed(BillingResult result);
    }

    private interface OwnershipCallback {
        /** owned is only meaningful when online is true. */
        void onResult(boolean owned, boolean online);
    }

    private final Activity activity;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final BillingClient billingClient;
    private final List<ConnectionCallback> pendingConnections = new ArrayList<>();
    private boolean connecting = false;

    private int purchaseRequestId = -1;
    private volatile boolean ownedCache = false;
    private volatile boolean hasOnlineResult = false;

    public BillingManager(Activity activity) {
        this.activity = activity;
        billingClient = BillingClient.newBuilder(activity)
            .setListener(this)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection()
            .build();
    }

    public void start() {
        mainHandler.post(() -> refreshEntitlement(true));
    }

    public void onResume() {
        mainHandler.post(() -> refreshEntitlement(false));
    }

    public void destroy() {
        try {
            billingClient.endConnection();
        } catch (Throwable ignored) {
        }
    }

    private void refreshEntitlement(boolean launch) {
        queryOwnership((owned, online) -> {
            if (online || launch) {
                sendToJs("entitlement_state", "{\"owned\":" + owned + ",\"online\":" + online + "}");
            }
        });
    }

    // ---------------------------------------------------------------- connection

    private void ensureConnected(ConnectionCallback callback) {
        if (billingClient.isReady()) {
            callback.onConnected();
            return;
        }
        pendingConnections.add(callback);
        if (connecting) return;
        connecting = true;
        try {
            billingClient.startConnection(new BillingClientStateListener() {
                @Override
                public void onBillingSetupFinished(@NonNull BillingResult result) {
                    mainHandler.post(() -> {
                        connecting = false;
                        List<ConnectionCallback> callbacks = new ArrayList<>(pendingConnections);
                        pendingConnections.clear();
                        for (ConnectionCallback cb : callbacks) {
                            if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                                cb.onConnected();
                            } else {
                                cb.onFailed(result);
                            }
                        }
                    });
                }

                @Override
                public void onBillingServiceDisconnected() {
                    // enableAutoServiceReconnection() reconnects on the next API call.
                    Log.i(TAG, "Billing service disconnected.");
                }
            });
        } catch (Throwable t) {
            connecting = false;
            Log.w(TAG, "startConnection failed: " + t.getMessage());
            List<ConnectionCallback> callbacks = new ArrayList<>(pendingConnections);
            pendingConnections.clear();
            for (ConnectionCallback cb : callbacks) cb.onFailed(null);
        }
    }

    private static boolean isOfflineCode(int code) {
        return code == BillingClient.BillingResponseCode.SERVICE_UNAVAILABLE
            || code == BillingClient.BillingResponseCode.SERVICE_DISCONNECTED
            || code == BillingClient.BillingResponseCode.NETWORK_ERROR
            || code == BillingClient.BillingResponseCode.BILLING_UNAVAILABLE;
    }

    // ---------------------------------------------------------------- ownership

    private void queryOwnership(OwnershipCallback callback) {
        ensureConnected(new ConnectionCallback() {
            @Override
            public void onConnected() {
                try {
                    billingClient.queryPurchasesAsync(
                        QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),
                        (result, purchases) -> mainHandler.post(() -> {
                            if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                                Log.w(TAG, "queryPurchases failed: " + result.getResponseCode());
                                callback.onResult(ownedCache, false);
                                return;
                            }
                            boolean owned = false;
                            if (purchases != null) {
                                for (Purchase purchase : purchases) {
                                    if (isRemoveAds(purchase)
                                        && purchase.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                                        owned = true;
                                        acknowledgeIfNeeded(purchase);
                                    }
                                }
                            }
                            ownedCache = owned;
                            hasOnlineResult = true;
                            callback.onResult(owned, true);
                        })
                    );
                } catch (Throwable t) {
                    Log.w(TAG, "queryPurchases exception: " + t.getMessage());
                    callback.onResult(ownedCache, false);
                }
            }

            @Override
            public void onFailed(BillingResult result) {
                callback.onResult(ownedCache, false);
            }
        });
    }

    private static boolean isRemoveAds(Purchase purchase) {
        if (purchase == null) return false;
        if (purchase.getProducts().contains(REMOVE_ADS_PRODUCT_ID)) return true;
        for (Purchase.Product product : purchase.getProductsList()) {
            if (REMOVE_ADS_PRODUCT_ID.equals(product.getProductId())) return true;
        }
        return false;
    }

    private void acknowledgeIfNeeded(Purchase purchase) {
        if (purchase.isAcknowledged()) return;
        try {
            AcknowledgePurchaseParams params = AcknowledgePurchaseParams.newBuilder()
                .setPurchaseToken(purchase.getPurchaseToken())
                .build();
            billingClient.acknowledgePurchase(params, result -> {
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    Log.i(TAG, "remove_ads acknowledged.");
                } else {
                    // Will be retried on the next ownership query (launch / resume).
                    Log.w(TAG, "acknowledgePurchase failed: " + result.getResponseCode());
                }
            });
        } catch (Throwable t) {
            Log.w(TAG, "acknowledgePurchase exception: " + t.getMessage());
        }
    }

    // ---------------------------------------------------------------- JS requests

    public void handleQuery(String payload) {
        final int requestId = parseRequestId(payload);
        mainHandler.post(() -> queryOwnership((owned, online) ->
            sendBillingResult(requestId, "query", owned, online)));
    }

    public void handleRestore(String payload) {
        final int requestId = parseRequestId(payload);
        mainHandler.post(() -> queryOwnership((owned, online) -> {
            if (!online) {
                sendBillingResult(requestId, "unavailable", owned, false);
            } else {
                sendBillingResult(requestId, owned ? "restored" : "not_owned", owned, true);
            }
        }));
    }

    public void handlePurchase(String payload) {
        final int requestId = parseRequestId(payload);
        mainHandler.post(() -> {
            if (purchaseRequestId != -1) {
                sendBillingResult(requestId, "error", ownedCache, hasOnlineResult);
                return;
            }
            queryOwnership((owned, online) -> {
                if (owned && online) {
                    sendBillingResult(requestId, "already_owned", true, true);
                    return;
                }
                launchPurchaseFlow(requestId);
            });
        });
    }

    private void launchPurchaseFlow(int requestId) {
        ensureConnected(new ConnectionCallback() {
            @Override
            public void onConnected() {
                QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                    .setProductList(Collections.singletonList(
                        QueryProductDetailsParams.Product.newBuilder()
                            .setProductId(REMOVE_ADS_PRODUCT_ID)
                            .setProductType(BillingClient.ProductType.INAPP)
                            .build()))
                    .build();
                try {
                    billingClient.queryProductDetailsAsync(params, (result, detailsResult) -> mainHandler.post(() -> {
                        if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                            sendBillingResult(requestId,
                                isOfflineCode(result.getResponseCode()) ? "unavailable" : "error", ownedCache, false);
                            return;
                        }
                        ProductDetails details = null;
                        List<ProductDetails> list = detailsResult != null ? detailsResult.getProductDetailsList() : null;
                        if (list != null) {
                            for (ProductDetails d : list) {
                                if (REMOVE_ADS_PRODUCT_ID.equals(d.getProductId())) details = d;
                            }
                        }
                        if (details == null) {
                            Log.w(TAG, "remove_ads product not found in Play Console.");
                            sendBillingResult(requestId, "unavailable", ownedCache, true);
                            return;
                        }
                        BillingFlowParams.ProductDetailsParams.Builder productParams =
                            BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(details);
                        List<ProductDetails.OneTimePurchaseOfferDetails> offers =
                            details.getOneTimePurchaseOfferDetailsList();
                        if (offers != null && !offers.isEmpty() && offers.get(0).getOfferToken() != null) {
                            productParams.setOfferToken(offers.get(0).getOfferToken());
                        }
                        BillingFlowParams flowParams = BillingFlowParams.newBuilder()
                            .setProductDetailsParamsList(Collections.singletonList(productParams.build()))
                            .build();
                        if (activity.isFinishing() || activity.isDestroyed()) {
                            sendBillingResult(requestId, "unavailable", ownedCache, true);
                            return;
                        }
                        purchaseRequestId = requestId;
                        BillingResult launch = billingClient.launchBillingFlow(activity, flowParams);
                        int code = launch.getResponseCode();
                        if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
                            purchaseRequestId = -1;
                            queryOwnership((owned, online) ->
                                sendBillingResult(requestId, "already_owned", owned || online, online));
                        } else if (code != BillingClient.BillingResponseCode.OK) {
                            purchaseRequestId = -1;
                            sendBillingResult(requestId, isOfflineCode(code) ? "unavailable" : "error", ownedCache, true);
                        }
                    }));
                } catch (Throwable t) {
                    Log.w(TAG, "queryProductDetails exception: " + t.getMessage());
                    sendBillingResult(requestId, "error", ownedCache, false);
                }
            }

            @Override
            public void onFailed(BillingResult result) {
                sendBillingResult(requestId, "unavailable", ownedCache, false);
            }
        });
    }

    @Override
    public void onPurchasesUpdated(@NonNull BillingResult result, @Nullable List<Purchase> purchases) {
        mainHandler.post(() -> {
            final int requestId = purchaseRequestId;
            purchaseRequestId = -1;
            int code = result.getResponseCode();

            if (code == BillingClient.BillingResponseCode.OK && purchases != null) {
                boolean pending = false;
                for (Purchase purchase : purchases) {
                    if (!isRemoveAds(purchase)) continue;
                    if (purchase.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                        acknowledgeIfNeeded(purchase);
                        ownedCache = true;
                        hasOnlineResult = true;
                        if (requestId != -1) sendBillingResult(requestId, "purchased", true, true);
                        else sendToJs("entitlement_state", "{\"owned\":true,\"online\":true}");
                        return;
                    } else if (purchase.getPurchaseState() == Purchase.PurchaseState.PENDING) {
                        pending = true;
                    }
                }
                if (requestId != -1) {
                    sendBillingResult(requestId, pending ? "pending" : "error", ownedCache, true);
                }
                return;
            }

            if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
                queryOwnership((owned, online) -> {
                    if (requestId != -1) sendBillingResult(requestId, "already_owned", owned, online);
                    else if (online) sendToJs("entitlement_state", "{\"owned\":" + owned + ",\"online\":true}");
                });
                return;
            }

            if (requestId == -1) return;
            if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
                sendBillingResult(requestId, "cancelled", ownedCache, true);
            } else if (isOfflineCode(code)) {
                sendBillingResult(requestId, "unavailable", ownedCache, false);
            } else {
                sendBillingResult(requestId, "error", ownedCache, true);
            }
        });
    }

    private static int parseRequestId(String payload) {
        try {
            if (payload != null && !payload.isEmpty()) {
                return new JSONObject(payload).optInt("requestId", 0);
            }
        } catch (Throwable t) {
            Log.w(TAG, "Bad billing payload: " + t.getMessage());
        }
        return 0;
    }

    private void sendBillingResult(int requestId, String status, boolean owned, boolean online) {
        sendToJs("billing_result", "{\"requestId\":" + requestId + ",\"status\":\"" + status
            + "\",\"owned\":" + owned + ",\"online\":" + online + "}");
    }

    private void sendToJs(final String event, final String payload) {
        CocosHelper.runOnGameThread(() -> JsbBridge.sendToScript(event, payload));
    }
}
