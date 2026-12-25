package ru.simaklaw.wizardchess3d;

import android.util.Log;
import android.content.pm.ApplicationInfo;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.yandex.mobile.ads.appopenad.AppOpenAd;
import com.yandex.mobile.ads.appopenad.AppOpenAdEventListener;
import com.yandex.mobile.ads.appopenad.AppOpenAdLoadListener;
import com.yandex.mobile.ads.appopenad.AppOpenAdLoader;
import com.yandex.mobile.ads.common.AdError;
import com.yandex.mobile.ads.common.AdRequest;
import com.yandex.mobile.ads.common.AdRequestError;
import com.yandex.mobile.ads.common.ImpressionData;
import com.yandex.mobile.ads.common.YandexAds;
import com.yandex.mobile.ads.rewarded.Reward;
import com.yandex.mobile.ads.rewarded.RewardedAd;
import com.yandex.mobile.ads.rewarded.RewardedAdEventListener;
import com.yandex.mobile.ads.rewarded.RewardedAdLoadListener;
import com.yandex.mobile.ads.rewarded.RewardedAdLoader;

@CapacitorPlugin(name = "YandexAds")
public class YandexAdsPlugin extends Plugin {
    private static final String TAG = "WizardChessAds";
    private String appOpenUnitId() {
        boolean debug = (getContext().getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        return debug ? "demo-appopenad-yandex" : "R-M-20738783-1";
    }

    private String rewardedUnitId() {
        boolean debug = (getContext().getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        return debug ? "demo-rewarded-yandex" : "R-M-20738783-3";
    }

    private AppOpenAdLoader appOpenLoader;
    private AppOpenAd appOpenAd;
    private RewardedAdLoader rewardedLoader;
    private RewardedAd rewardedAd;
    private PluginCall pendingAppOpenCall;
    private boolean sdkReady = false;
    private boolean appOpenLoading = false;
    private boolean rewardedLoading = false;

    @PluginMethod
    public void initialize(PluginCall call) {
        if (sdkReady) {
            call.resolve();
            return;
        }
        // Until an explicit consent flow is added, request contextual/non-personalized ads only.
        YandexAds.setUserConsent(false);
        YandexAds.setAgeRestricted(false); // The game is intended for players aged 13 and older.
        YandexAds.setLocationTracking(false);
        YandexAds.setAppAdAnalyticsReporting(false);
        YandexAds.initialize(getContext(), () -> {
            sdkReady = true;
            appOpenLoader = new AppOpenAdLoader(getContext());
            rewardedLoader = new RewardedAdLoader(getContext());
            loadAppOpen();
            call.resolve();
        });
    }

    private void loadAppOpen() {
        if (!sdkReady || appOpenLoader == null || appOpenLoading) return;
        appOpenLoading = true;
        appOpenLoader.loadAd(new AdRequest.Builder(appOpenUnitId()).build(),
            new AppOpenAdLoadListener() {
                @Override
                public void onAdLoaded(@NonNull AppOpenAd ad) {
                    appOpenLoading = false;
                    appOpenAd = ad;
                    if (pendingAppOpenCall != null) {
                        PluginCall call = pendingAppOpenCall;
                        pendingAppOpenCall = null;
                        showLoadedAppOpen(call);
                    }
                }

                @Override
                public void onAdFailedToLoad(@NonNull AdRequestError error) {
                    appOpenLoading = false;
                    Log.w(TAG, "App-open ad load failed: " + error.getDescription());
                    if (pendingAppOpenCall != null) {
                        pendingAppOpenCall.reject("App-open ad unavailable: " + error.getDescription());
                        pendingAppOpenCall = null;
                    }
                    loadRewarded();
                }
            });
    }

    @PluginMethod
    public void showAppOpen(PluginCall call) {
        if (appOpenAd != null) {
            showLoadedAppOpen(call);
            return;
        }
        if (pendingAppOpenCall != null) {
            call.reject("App-open ad request already pending");
            return;
        }
        pendingAppOpenCall = call;
        loadAppOpen();
    }

    private void showLoadedAppOpen(PluginCall call) {
        final AppOpenAd ad = appOpenAd;
        appOpenAd = null;
        if (ad == null || getActivity() == null) {
            call.reject("App-open ad is not ready");
            loadAppOpen();
            return;
        }
        ad.setAdEventListener(new AppOpenAdEventListener() {
            @Override public void onAdShown() { Log.d(TAG, "App-open ad shown"); }
            @Override public void onAdFailedToShow(@NonNull AdError error) {
                call.reject("App-open ad failed to show: " + error);
                loadRewarded();
                loadAppOpen();
            }
            @Override public void onAdDismissed() {
                call.resolve();
                loadRewarded();
                loadAppOpen();
            }
            @Override public void onAdClicked() {}
            @Override public void onAdImpression(@Nullable ImpressionData data) {}
        });
        ad.show(getActivity());
    }

    private void loadRewarded() {
        if (!sdkReady || rewardedLoader == null || rewardedLoading) return;
        rewardedLoading = true;
        rewardedLoader.loadAd(new AdRequest.Builder(rewardedUnitId()).build(),
            new RewardedAdLoadListener() {
                @Override
                public void onAdLoaded(@NonNull RewardedAd ad) {
                    rewardedLoading = false;
                    rewardedAd = ad;
                    Log.d(TAG, "Rewarded ad loaded");
                }

                @Override
                public void onAdFailedToLoad(@NonNull AdRequestError error) {
                    rewardedLoading = false;
                    Log.w(TAG, "Rewarded ad load failed: " + error.getDescription());
                }
            });
    }

    @PluginMethod
    public void showRewardedUndo(PluginCall call) {
        final RewardedAd ad = rewardedAd;
        rewardedAd = null;
        if (ad == null || getActivity() == null) {
            call.reject("Rewarded ad is not ready. Please try again.");
            loadRewarded();
            return;
        }
        final boolean[] rewarded = { false };
        ad.setAdEventListener(new RewardedAdEventListener() {
            @Override public void onAdShown() { Log.d(TAG, "Rewarded ad shown"); }
            @Override public void onAdFailedToShow(@NonNull AdError error) {
                call.reject("Rewarded ad failed to show: " + error);
                loadRewarded();
            }
            @Override public void onAdDismissed() {
                JSObject result = new JSObject();
                result.put("rewarded", rewarded[0]);
                call.resolve(result);
                loadRewarded();
            }
            @Override public void onAdClicked() {}
            @Override public void onAdImpression(@Nullable ImpressionData data) {}
            @Override public void onRewarded(@NonNull Reward reward) {
                rewarded[0] = true;
            }
        });
        ad.show(getActivity());
    }

    @Override
    protected void handleOnDestroy() {
        if (appOpenAd != null) appOpenAd.setAdEventListener(null);
        if (rewardedAd != null) rewardedAd.setAdEventListener(null);
        if (appOpenLoader != null) appOpenLoader.cancelLoading();
        if (rewardedLoader != null) rewardedLoader.cancelLoading();
        appOpenAd = null;
        rewardedAd = null;
        super.handleOnDestroy();
    }
}
