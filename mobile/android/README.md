# TEKHYAT N11 — Android Mobile App

This is a native Android application shell around the existing TEKHYAT N11 WebGL driving game. It is not the Windows Electron app and does not require Electron at runtime.

## Mobile implementation

- Android Activity + WebView with hardware acceleration and landscape immersive mode.
- Local game assets are copied into the APK at build time from the repository's `game/` directory.
- WebViewAssetLoader serves the game from the secure virtual HTTPS origin `appassets.androidplatform.net`; no file:// access or cleartext HTTP is enabled.
- WebAssembly, Draco, GLB, audio, fonts, maps, ES modules and styles have explicit MIME types.
- The game opens directly; there is no activation-code screen.
- Touch input remains the game's own implementation; Android back/exit and copy/Telegram bridges are native.
- Arabic and French language selection is available inside the original Settings panel; the floating language pill is removed.
- Touch steering arrows and the steering-wheel graphic are optional Settings preferences. Both are hidden by default and saved locally; pedals and the original touch steering area remain usable.
- Translation catalogs load asynchronously after the main game bundle, so downloading dictionaries no longer blocks first paint or the main game bootstrap.
- French has complete coverage for Arabic source labels in the catalog. Any late, unknown Arabic phrase is transliterated as a final fallback so Arabic script does not remain in French mode.
- The introduction keeps its skip action and fast text reveal. Settings, controls and action buttons use responsive styling.
- The original game settings UI is retained; no separate extension settings panel or HUD editor is injected.
- The mobile graphics profile defaults to balanced normal quality with the game's adaptive scaling enabled; anti-aliasing stays disabled in the Android WebView to reduce GPU overhead.
- WebView debugging is enabled only in debug builds.

## Build

Requirements: JDK 17, Android SDK Platform 35, Android Build Tools installed, Gradle 8.11.1.

From the repository root:

```bash
npm test
npm run mobile:verify
gradle --no-daemon -p mobile/android assembleDebug
```

Debug APK output:

`mobile/android/app/build/outputs/apk/debug/app-debug.apk`

## Persistent release signing

The release variant is configured to use a fixed keystore supplied through protected GitHub Actions repository secrets. Do not commit a keystore or signing passwords to the repository.

Add these four repository secrets once in **Settings → Secrets and variables → Actions**:

- `ANDROID_KEYSTORE_BASE64`: Base64-encoded contents of the same `.jks` keystore.
- `ANDROID_KEYSTORE_PASSWORD`: keystore password.
- `ANDROID_KEY_ALIAS`: key alias.
- `ANDROID_KEY_PASSWORD`: private-key password.

The Android workflow always produces a debug artifact. When all four signing secrets are present, it also builds, verifies and uploads `tekhyat-n11-android-signed-release-1.4.3`. Future app updates must use the exact same keystore to install over the current signed app. Keep a secure backup of the keystore and its passwords.

## Editing game text

Edit both `game/texts/ar.json` and `game/texts/fr.json`. Each `texts` key is the original phrase and its value is the visible phrase. Keep the original phrase key unchanged. The French runtime has a final Arabic-to-Latin fallback for new dynamic strings.

## Project source

Gradle copies `../../game` into generated APK assets, preserving the `game/` path. Do not copy Electron's `main.cjs` or `preload.cjs` into Android: they are desktop-only. The Android shell uses a minimal bridge for native exit/clipboard/Telegram functions.
