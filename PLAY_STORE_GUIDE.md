# Chuha AI — Android App & Google Play Store Guide

Ab **Chuha AI** (2D Video Studio + full **Svara Studio** voice suite) **Google Play Store publishing** ke liye Play Store release preparation mein hai; final signed AAB aur Play Console review abhi baaki hain:

- **GitHub Actions AAB Workflow:** `.github/workflows/android-build.yml` (manual trigger only; signed `.aab` only; no automatic APK builds)
- **GitHub Pages Web Workflow:** `.github/workflows/deploy.yml`
- **PWA Manifest + Service Worker:** `vite-plugin-pwa` (offline ready, standalone app)
- **App Icons & Play Store Feature Graphic (Chuha AI Mouse Mascot):**
  - `public/chuha-logo.png` (app header logo)
  - `public/pwa-192x192.png`, `public/pwa-512x512.png`, `public/pwa-maskable-512x512.png`
  - `public/feature-graphic.png` (**1024×500 PNG** — Play Console banner ready!)
  - `public/apple-touch-icon.png`, `public/favicon.ico`
  - `android/app/src/main/res/mipmap-*/ic_launcher*.png` (all 5 Android densities updated!)
- **Play Store Mandatory Policy Pages:**
  - `public/privacy-policy.html`
  - `public/delete-data.html`
- **Store Listing Copy-Paste Pack:** `play-store/STORE_LISTING.md`
- **Google Play TWA & Capacitor Config:** `twa-manifest.json`, `public/.well-known/assetlinks.json`, `capacitor.config.json`
- **Release Keystore Helper:** `scripts/generate-keystore.sh`

## Signed Release `.aab` (Google Play Store upload ke liye)

1. Apne computer par `bash scripts/generate-keystore.sh` chalayein → release `.jks` keystore banega.
2. GitHub repo → **Settings → Secrets and variables → Actions** me ye 4 secrets add karein:
   - `ANDROID_KEYSTORE_BASE64`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`
3. Build sirf zarurat par manually chalayein: **Actions → Build Signed Android AAB (manual release only) → Run workflow**. Har Play Store update ke liye higher `versionCode` dein. Workflow Android API 36 target karta hai aur APK nahi banata.
4. Actions run ke **Artifacts** se signed **`Chuha-AI-v...-AAB`** download karein. Signing secrets missing hone par workflow fail hoga aur unsigned AAB nahi banayega.

## Google AdMob Connect Karna (Play Store Release se Pehle)

App me **Google AdMob** (`@capacitor-community/admob` v7) pehle se integrate hai (Banner + policy-safe cooldown wala Interstitial + Rewarded helper). Default me Google ke **Test Ad IDs** lage hain taaki testing me account ban na ho.

Apne real AdMob account se connect karne ke liye:

1. [apps.admob.com](https://apps.admob.com/) par jayein → **Apps → Add app → Android** (`Chuha AI`, package `app.ChuhaAI.studio`).
2. **Ad units** me 3 ad units banayein:
   - **Banner**
   - **Interstitial**
   - **Rewarded**
3. GitHub repo → **Settings → Secrets and variables → Actions** me ye 5 secrets add karein (ya local build ke liye `android/app/src/main/res/values/strings.xml` + `.env` edit karein):
   - `ADMOB_APP_ID` (`ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY`)
   - `VITE_ADMOB_BANNER_ID` (`ca-app-pub-XXXXXXXXXXXXXXXX/1111111111`)
   - `VITE_ADMOB_INTERSTITIAL_ID` (`ca-app-pub-XXXXXXXXXXXXXXXX/2222222222`)
   - `VITE_ADMOB_REWARDED_ID` (`ca-app-pub-XXXXXXXXXXXXXXXX/3333333333`)
   - `VITE_ADMOB_TESTING` (`false`)
4. **Play Console → App content → Ads** me **"Yes, my app contains ads"** select karein aur Data Safety me **Advertising ID (Device or other IDs)** declare karein.
5. **Policy note:** Har single tap/click par full-screen interstitial dikhane se Google AdMob account ban kar deta hai. Isliye app me bottom **Banner** hamesha chalta hai aur **Interstitial** major actions (Video Generate, Export/Download, Templates, My Videos, Studio tab switch) par **25-second safe cooldown** ke saath aata hai (`src/config/admob.ts` me `interstitialCooldownMs`).

