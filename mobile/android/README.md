# TEKHYAT N11 — Android Mobile App

This is a native Android application shell around the existing TEKHYAT N11 WebGL driving game. It is not the Windows Electron app and does not require Electron at runtime.

## Mobile implementation

- Android Activity + WebView with hardware acceleration and landscape immersive mode.
- Local game assets are copied into the APK at build time from the repository's `game/` directory.
- WebViewAssetLoader serves the game from the secure virtual HTTPS origin `appassets.androidplatform.net`; no file:// access or cleartext HTTP is enabled.
- WebAssembly, Draco, GLB, audio, fonts, maps, ES modules and styles have explicit MIME types.
- Original offline activation gate is retained using the same access code and locally persisted activation state.
- Touch input remains the game's own implementation; Android back/exit and copy/Telegram bridges are native.
- WebView debugging is enabled only in debug builds.

## Build

Requirements: JDK 17, Android SDK Platform 35, Android Build Tools 35.0.0, Gradle 8.11.1.

From this directory:

```bash
gradle --no-daemon assembleDebug
```

APK output:
`app/build/outputs/apk/debug/app-debug.apk`

The debug APK is installable for testing. A Play Store release requires a signing key, signed release build, and physical device/GPU testing.

Gradle copies the root `game/` directory to APK assets under `game/`. Electron-specific `main.cjs` and `preload.cjs` are not included in the Android runtime.
