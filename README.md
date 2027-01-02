# TEKHYAT N11 — Android application

TEKHYAT N11 includes a native Android application under `mobile/android/`. The app hosts the existing Three.js/WebGL game in an accelerated Android WebView and packages the game and its assets locally in the APK.

## Android compatibility

- Minimum Android version: **Android 5.0 (API 21)**.
- The APK is a single, universal APK; the Android wrapper has no ABI-specific native libraries.
- The game engine is Three.js r188 and requires **WebGL 2**. Actual playability therefore also depends on the device GPU, its graphics driver, and an up-to-date Android System WebView. Android version alone cannot guarantee WebGL 2 support.
- The app checks WebGL 2 at startup. Unsupported devices display a compatibility explanation instead of leaving the player with a blank game screen.
- The mobile profile starts with the low graphics preset, disables MSAA, and keeps the existing player settings if they were already selected.
- If the renderer exits or loading fails, the app records the device, Android, WebView, JavaScript-console, HTTP, and renderer details. The diagnostic report can be copied from the in-app error prompt.

The Android and Windows desktop versions now open the game directly without an access-code screen. The Android shell keeps its native bridge for exit, clipboard, and Telegram actions. Game files are served from a local HTTPS origin through `WebViewAssetLoader`; direct file access is disabled.

## Editing game text and settings

All editable display phrases are centralized in `game/texts/ar.json`. Change the value on the right side of an entry in `texts`, and keep the original phrase on the left unchanged. The `references` section maps each phrase to the original source file where it appears. The runtime loader applies the catalog to game text and dynamically created interface elements.

The original game settings interface is retained; the additional extension settings panel and HUD editor have been removed. The interface now supports Arabic and French with a persistent language switch, a faster introduction with a dedicated skip button, and refreshed mobile result and driving controls. Mobile steering supports the on-screen wheel and dedicated left/right buttons, while keyboard arrows and physical Gamepad/steering-wheel axes are supported. Android starts with balanced normal graphics and keeps adaptive quality scaling enabled.

## Build and verification

Build requirements: JDK 17, Android SDK Platform 35, Android Build Tools 35.0.0, and Gradle 8.11.1.

```bash
npm test
npm run verify
npm run mobile:verify
npm run mobile:build:debug
```

The universal debug APK is produced at:

`mobile/android/app/build/outputs/apk/debug/app-debug.apk`

GitHub Actions runs the feature tests, Android static verification, Android Lint (including minimum-API checks), builds the APK, verifies the package name/version/minimum SDK, and uploads the APK artifact.

## Project layout

- `game/`: game client, maps, vehicle and traffic models, audio, fonts, Draco files, and extension modules.
- `game/features/`: vehicle systems, road rules, controller input, HUD editor, settings UI, text loader, and bootstrap.
- `game/texts/ar.json`: editable game text catalog and original-source references.
- `mobile/android/`: native Android app, WebView asset host, bridge, manifest, icon, and Gradle configuration.
- `.github/workflows/android-build.yml`: Android lint/build/artifact workflow.
- `scripts/`: bundle patch, integrity checks, release preflight, and Android verification.
- `test/features/`: Node.js unit tests for the game feature layer.

## Release and device testing

The debug APK is suitable for installation and testing outside the Play Store. A Play Store release still requires a production signing key, release-signing configuration, store compliance checks, and physical-device testing.

The CI build confirms compilation and packaging, not successful gameplay on every phone. The final compatibility matrix must be tested on real devices across Android versions, GPU families, and WebView providers. Devices without WebGL 2 are not supported by the current Three.js renderer; the app now reports that limitation explicitly.
