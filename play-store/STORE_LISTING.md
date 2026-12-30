# Chuha AI — Google Play Console Store Listing

## App Details
- **App Name (max 30 chars):** `Chuha AI`
- **Package ID:** `app.ChuhaAI.studio`
- **Default Language:** Hindi (India); add English translation in Play Console
- **App Category:** Video Players & Editors
- **Free or Paid:** Free

## Short Description (max 80 chars)
`Create 2D animated videos with Hindi voice and creator tools.`

## Full Description
Turn your ideas into animated videos with **Chuha AI**, a mobile creator app combining a 2D animation studio and voice tools.

This single Android app combines two full creator studios:

1. **Chuha AI Video Studio**
- Generate 2D animated scenes from Hindi, Hinglish, or English text prompts.
- Build multi-shot storyboards with camera moves, keyframes, transitions, and layers.
- Edit character motion, expressions, backgrounds, and timing directly on the timeline.
- Built-in emotional Text to Voice for quick dialogues inside the video editor.
- Export ready-to-share videos and save projects locally on your device.

2. **Svara Studio (Dedicated Voice Tab — All 5 Tabs Included)**
- **Clone Studio:** Use the available cloud-based Hindi voice-cloning workflow. When cloning is requested, the selected reference audio and script are sent to the configured cloud endpoint for processing; provider terms and retention practices apply.
- **Text to Voice:** Built-in device speech synthesis with pitch, speed, volume controls, voice auditioning, WAV capture, and SRT subtitles.
- **My Voices:** Record or import voice samples, analyze vocal pitch and tonal balance, and store reusable profiles locally in IndexedDB.
- **Recording Booth:** Read scripts on an auto-scrolling teleprompter with live mic visualization and studio mastering (EQ presets, warmth, presence, high-pass, normalize, compress).
- **Exports:** Play, preview waveforms, download WAV/SRT files, and apply any voiceover directly onto your active 2D animation scene with one tap.

## Release blockers — complete before production upload
- Replace all Google sample AdMob IDs with the real AdMob App ID and Banner / Interstitial / Rewarded ad unit IDs. The repository currently falls back to Google's test IDs; do not upload a production AAB with test IDs.
- Keep AdMob test mode enabled during development and tester builds. Switch to live IDs and production mode only for the approved release build.
- Verify the privacy policy, in-app disclosures, consent flow where required, and Play Console Data safety answers against the exact AdMob SDK and all other network features included in the release.
- Do not claim that third-party cloud voice data is deleted by uninstalling the app; use the provider's deletion process.

## Graphics Checklist
- App icon: `public/pwa-512x512.png` (Chuha AI mouse mascot logo)
- Maskable icon: `public/pwa-maskable-512x512.png` (with safe-zone padding)
- Feature graphic: `public/feature-graphic.png` (1024x500 PNG)
- Phone screenshots: capture 2-8 screenshots from the final Android build (include both Video Studio and Svara Studio tabs).

## Privacy & Data Safety
- **Privacy Policy:** `https://khajuraho-ki.github.io/Chuha-AI/privacy-policy.html`
- **Data Deletion Instructions:** `https://khajuraho-ki.github.io/Chuha-AI/delete-data.html`
- **Account creation:** No Chuha AI account creation required.
- **Ads:** Yes — the Android app includes Google AdMob advertising. The Play Console listing must be marked “Contains ads”.
- **Advertising ID:** The Android manifest declares `com.google.android.gms.permission.AD_ID`; complete the Data safety declaration based on the final AdMob SDK version and its actual behavior.
- **Permissions:** `INTERNET` (for optional AI director and cloud voice cloning), `RECORD_AUDIO` and `MODIFY_AUDIO_SETTINGS` (optional, for Svara Studio mic recording and voice profiles).
