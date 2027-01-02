# TEKHYAT N11 — Android Mobile App

This is a native Android application shell around the existing TEKHYAT N11 WebGL driving game. It is not the Windows Electron app and does not require Electron at runtime.

## Mobile implementation

- Android Activity + WebView with hardware acceleration and landscape immersive mode.
- Local game assets are copied into the APK at build time from the repository's `game/` directory.
- WebViewAssetLoader serves the game from the secure virtual HTTPS origin `appassets.androidplatform.net`; no file:// access or cleartext HTTP is enabled.
- WebAssembly, Draco, GLB, audio, fonts, maps, ES modules and styles have explicit MIME types.
- The game opens directly; there is no activation-code screen.
- Touch input remains the game's own implementation; Android back/exit and copy/Telegram bridges are native.
- The shared text catalog at `game/texts/ar.json` is included in the APK and loaded at runtime. Edit values in `texts` and keep each original phrase key unchanged.
- Arabic and French are selectable from an on-screen language switch; the choice is saved locally and the text runtime updates live without stacking both languages.
- The introduction has a dedicated skip button and faster text reveal. The result screen, steering arrows, wheel, pedals and action buttons use a refreshed responsive design.
- The original game settings UI is retained; no extra extension settings panel or HUD editor is injected. Mobile driving includes the original touch wheel plus separate left/right steering buttons. Arrow keys and physical Gamepad/steering-wheel axes are supported.
- The mobile graphics profile defaults to balanced normal quality with the game's adaptive scaling enabled; anti-aliasing stays disabled in the Android WebView to reduce GPU overhead.
- WebView debugging is enabled only in debug builds.

## Build

Requirements: JDK 17, Android SDK Platform 35, Android Build Tools installed, Gradle 8.11.1.

From this directory:

```bash
gradle --no-daemon assembleDebug
```

APK output:

`app/build/outputs/apk/debug/app-debug.apk`

The debug APK is installable for testing. For a public Play Store release, configure an Android signing key in CI secrets, replace the debug target with a signed release build, and complete device/GPU testing.

## Editing game text

Edit `game/texts/ar.json`. Each `texts` key is the original phrase and its value is the visible phrase. The `references` object lists the source path(s) for each key. The catalog loader observes the main document and open Shadow DOM panels, so changes also apply to UI created while playing.

## Project source

Gradle copies `../../game` into generated APK assets, preserving the `game/` path. Do not copy Electron's `main.cjs` or `preload.cjs` into Android: they are desktop-only. The Android shell uses a minimal bridge for native exit/clipboard/Telegram functions.
