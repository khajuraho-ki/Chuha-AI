import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import {
  AdMob,
  BannerAdPluginEvents,
  BannerAdPosition,
  BannerAdSize,
  InterstitialAdPluginEvents,
  RewardAdPluginEvents,
  type AdMobBannerSize,
} from '@capacitor-community/admob';
import { ADMOB_CONFIG } from '../config/admob';

let initialized = false;
let initPromise: Promise<void> | null = null;
let interstitialLoaded = false;
let interstitialLoading = false;
let rewardedLoaded = false;
let rewardedLoading = false;
let bannerVisible = false;
let lastInterstitialShownAt = 0;
let appStartedAt = Date.now();
let listenersRegistered = false;
let listenerHandles: PluginListenerHandle[] = [];

function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

function setBannerHeightCssVar(px: number): void {
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty('--admob-banner-height', `${Math.max(0, Math.round(px))}px`);
}

async function registerListeners(): Promise<void> {
  if (listenersRegistered || !isNativeAndroid()) return;
  listenersRegistered = true;

  try {
    const handles = await Promise.all([
      AdMob.addListener(BannerAdPluginEvents.SizeChanged, (info: AdMobBannerSize) => {
        if (bannerVisible && info?.height > 0) {
          setBannerHeightCssVar(info.height);
        }
      }),
      AdMob.addListener(BannerAdPluginEvents.FailedToLoad, () => {
        setBannerHeightCssVar(0);
      }),
      AdMob.addListener(InterstitialAdPluginEvents.Loaded, () => {
        interstitialLoaded = true;
        interstitialLoading = false;
      }),
      AdMob.addListener(InterstitialAdPluginEvents.FailedToLoad, () => {
        interstitialLoaded = false;
        interstitialLoading = false;
      }),
      AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
        interstitialLoaded = false;
        lastInterstitialShownAt = Date.now();
        void preloadInterstitial();
      }),
      AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => {
        interstitialLoaded = false;
        void preloadInterstitial();
      }),
      AdMob.addListener(RewardAdPluginEvents.Loaded, () => {
        rewardedLoaded = true;
        rewardedLoading = false;
      }),
      AdMob.addListener(RewardAdPluginEvents.FailedToLoad, () => {
        rewardedLoaded = false;
        rewardedLoading = false;
      }),
      AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
        rewardedLoaded = false;
        void preloadRewarded();
      }),
    ]);
    listenerHandles = handles;
  } catch {
    listenersRegistered = false;
  }
}

export async function initAdMob(): Promise<void> {
  if (!isNativeAndroid()) return;
  if (initialized) return;
  if (initPromise) return initPromise;

  appStartedAt = Date.now();
  initPromise = (async () => {
    try {
      // UMP consent must be checked before initializing or requesting ads.
      // If consent cannot be confirmed, keep the app usable but do not request ads.
      let consent = await AdMob.requestConsentInfo();
      if (consent.isConsentFormAvailable && consent.status === 'REQUIRED') {
        consent = await AdMob.showConsentForm();
      }
      if (!consent.canRequestAds) return;

      await AdMob.initialize({
        initializeForTesting: ADMOB_CONFIG.isTesting,
      });

      await registerListeners();
      initialized = true;

      await showBannerAd();
      void preloadInterstitial();
      void preloadRewarded();
    } catch {
      // Never crash the app if ads cannot initialize (e.g. offline mode)
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

export async function showBannerAd(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    if (!initialized) {
      await initAdMob();
      return;
    }
    if (bannerVisible) return;
    bannerVisible = true;
    await AdMob.showBanner({
      adId: ADMOB_CONFIG.bannerId,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: 0,
      isTesting: ADMOB_CONFIG.isTesting,
    });
  } catch {
    bannerVisible = false;
    setBannerHeightCssVar(0);
  }
}

export async function hideBannerAd(): Promise<void> {
  if (!isNativeAndroid() || !bannerVisible) return;
  try {
    await AdMob.hideBanner();
    bannerVisible = false;
    setBannerHeightCssVar(0);
  } catch {
    // ignore
  }
}

export async function preloadInterstitial(): Promise<void> {
  if (!isNativeAndroid() || interstitialLoaded || interstitialLoading) return;
  interstitialLoading = true;
  try {
    await AdMob.prepareInterstitial({
      adId: ADMOB_CONFIG.interstitialId,
      isTesting: ADMOB_CONFIG.isTesting,
    });
    interstitialLoaded = true;
  } catch {
    interstitialLoaded = false;
  } finally {
    interstitialLoading = false;
  }
}

/**
 * Cooldown-limited interstitial trigger for selected transitions. The cooldown reduces
 * rapid repeats but does not guarantee policy compliance; placements and frequency must
 * still be reviewed against current AdMob policies and tested in the release app.
 */
export async function showInterstitialIfReady(ignoreFirstDelay = false): Promise<boolean> {
  if (!isNativeAndroid()) return false;
  if (!initialized) {
    void initAdMob();
    return false;
  }

  const now = Date.now();
  if (!ignoreFirstDelay && lastInterstitialShownAt === 0 && now - appStartedAt < ADMOB_CONFIG.firstAdDelayMs) {
    return false;
  }
  if (lastInterstitialShownAt > 0 && now - lastInterstitialShownAt < ADMOB_CONFIG.interstitialCooldownMs) {
    return false;
  }

  if (!interstitialLoaded) {
    void preloadInterstitial();
    return false;
  }

  try {
    lastInterstitialShownAt = now;
    interstitialLoaded = false;
    await AdMob.showInterstitial();
    return true;
  } catch {
    void preloadInterstitial();
    return false;
  }
}

export async function preloadRewarded(): Promise<void> {
  if (!isNativeAndroid() || rewardedLoaded || rewardedLoading) return;
  rewardedLoading = true;
  try {
    await AdMob.prepareRewardVideoAd({
      adId: ADMOB_CONFIG.rewardedId,
      isTesting: ADMOB_CONFIG.isTesting,
    });
    rewardedLoaded = true;
  } catch {
    rewardedLoaded = false;
  } finally {
    rewardedLoading = false;
  }
}

export async function showRewardedAd(): Promise<{ rewarded: boolean; shown: boolean }> {
  if (!isNativeAndroid()) return { rewarded: true, shown: false };
  if (!initialized) {
    await initAdMob();
  }
  if (!rewardedLoaded) {
    await preloadRewarded();
  }
  if (!rewardedLoaded) {
    return { rewarded: true, shown: false };
  }

  let earned = false;
  let rewardHandle: PluginListenerHandle | null = null;
  try {
    rewardHandle = await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
      earned = true;
    });
    rewardedLoaded = false;
    await AdMob.showRewardVideoAd();
    return { rewarded: earned, shown: true };
  } catch {
    return { rewarded: false, shown: false };
  } finally {
    await rewardHandle?.remove().catch(() => {});
    void preloadRewarded();
  }
}

export async function showAdPrivacyOptionsForm(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await AdMob.showPrivacyOptionsForm();
  } catch {
    // The form may be unavailable until a privacy message is configured in AdMob.
  }
}

export async function cleanupAdMobListeners(): Promise<void> {
  const handles = listenerHandles;
  listenerHandles = [];
  listenersRegistered = false;
  await Promise.all(handles.map((h) => h.remove().catch(() => {})));
}
