# Chuha AI — Android App & Google Play Store Guide

Ab **Chuha AI** (2D Video Studio + full **Svara Studio** voice suite) **Google Play Store publishing** ke liye Play Store release preparation mein hai; final signed AAB aur Play Console review abhi baaki hain:

- **GitHub Actions AAB Workflow:** `.github/workflows/android-build.yml` (manual trigger only; signed `.aab` only; no automatic APK builds)
- **Android toolchain:** Android Gradle Plugin 8.9.1 + Gradle 8.11.1 (minimum AGP for API 36)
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

## Personal Developer Account — testing requirement

Agar aapka Personal developer account 13 November 2023 ke baad create hua hai, to Production access apply karne se pehle Closed testing me kam-se-kam 12 testers ko lagatar 14 din opted-in rehna hoga. Internal testing is requirement ka replacement nahi hai. Play Console ki current eligibility screen ko final authority maanein.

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

Owner ne app me ads rakhne ki pushti ki hai. Is waqt repository config Google ke TEST Ad Unit IDs aur TEST App ID par fallback karti hai. Ye development/testing ke liye hain, production monetization ke liye nahi. Real AdMob account aur real IDs ke bina production AAB upload na karein.

App me **Google AdMob** (`@capacitor-community/admob` v7) pehle se integrate hai (Banner, cooldown-limited Interstitial, and Rewarded helper). Default me Google ke **Test Ad IDs** lage hain taaki testing me account ban na ho.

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
5. **Policy note:** Interstitial ad frequency, placement, and user experience must be checked against current AdMob policies and tested in the final app. The code currently uses a 25-second cooldown, but a cooldown alone does not guarantee policy compliance. Avoid surprising, repetitive, or disruptive full-screen ads. Use Google's test ad units during development; never click your own live ads.



## Play Console completion checklist (Personal account + Ads: Yes)

- [ ] Confirm the developer account's creation date. If created after 13 November 2023, complete the required Closed test with at least 12 continuously opted-in testers for 14 days before applying for Production access.
- [ ] In App content → Ads, declare **Yes, my app contains ads**.
- [ ] Complete Data safety using the final app build, including the AdMob SDK and any cloud AI / voice providers. Do not guess collection or sharing answers from permissions alone.
- [ ] Publish the Privacy Policy and Data Deletion pages and verify both URLs are publicly accessible.
- [ ] Replace Google's sample AdMob App ID and all sample Ad Unit IDs with the real IDs from the owner's AdMob account before the production build. Keep test IDs during development and testing.
- [ ] Confirm the final app's ad consent / privacy choices and regional requirements before release.
- [ ] Capture 2–8 genuine screenshots from the final Android app; do not use mockups as actual app screenshots.
- [ ] Create and securely back up the upload keystore; add the four Android signing secrets.
- [ ] Manually run the signed AAB workflow only after the above checks. APK generation remains disabled; do not run a build unless explicitly requested.
- [ ] Run internal and closed testing, fix crashes and broken flows, then apply for Production access when eligible.

**Voice Cloner protection:** Play Store preparation changes must not modify Voice Cloner source files, models, ONNX runtime, decoder, backend, or UI.
