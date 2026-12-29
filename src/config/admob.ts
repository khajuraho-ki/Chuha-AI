/**
 * Central Google AdMob configuration for Chuha AI (Android / Capacitor).
 *
 * Replace these Google TEST Ad Unit IDs with your own IDs from:
 *   https://apps.admob.com/ -> Apps -> Chuha AI -> Ad units
 * Or set VITE_ADMOB_* env vars / GitHub Actions secrets when building your AAB.
 *
 * Also update android/app/src/main/res/values/strings.xml -> admob_app_id
 * with your real AdMob App ID (ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY).
 */

const TEST_BANNER_ID = 'ca-app-pub-3940256099942544/6300978111';
const TEST_INTERSTITIAL_ID = 'ca-app-pub-3940256099942544/1033173712';
const TEST_REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917';

const bannerId = (import.meta.env.VITE_ADMOB_BANNER_ID || '').trim() || TEST_BANNER_ID;
const interstitialId =
  (import.meta.env.VITE_ADMOB_INTERSTITIAL_ID || '').trim() || TEST_INTERSTITIAL_ID;
const rewardedId = (import.meta.env.VITE_ADMOB_REWARDED_ID || '').trim() || TEST_REWARDED_ID;

const envTestingFlag = (import.meta.env.VITE_ADMOB_TESTING || '').trim().toLowerCase();
const isUsingTestUnitIds =
  bannerId === TEST_BANNER_ID ||
  interstitialId === TEST_INTERSTITIAL_ID ||
  rewardedId === TEST_REWARDED_ID;

export const ADMOB_CONFIG = {
  bannerId,
  interstitialId,
  rewardedId,
  /**
   * Automatically stays in test mode whenever Google test Ad Unit IDs are used
   * so you never trigger invalid traffic while testing.
   */
  isTesting: envTestingFlag === 'false' ? false : envTestingFlag === 'true' || isUsingTestUnitIds,
  /**
   * Minimum gap between two full-screen interstitial ads (ms).
   * Showing full-screen ads on literally every click violates Google AdMob &
   * Play Store policy and can ban your AdMob account. 25s keeps ad frequency
   * high while staying policy-safe.
   */
  interstitialCooldownMs: 25_000,
  /**
   * Allow the first interstitial after app open once user takes an action.
   */
  firstAdDelayMs: 8_000,
} as const;
