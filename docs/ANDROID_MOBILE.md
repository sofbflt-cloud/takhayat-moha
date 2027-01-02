# TEKHYAT N11 — Android mobile application

## Architecture
The Android app is a native Java Activity hosting the existing Three.js/WebGL game inside Android System WebView. The project does not wrap Electron: `main.cjs` and `preload.cjs` remain desktop-only. Both Android and Windows builds start the game directly without an access-code screen. Android uses a small native bridge for exit, clipboard and Telegram actions.

Game files are copied by Gradle from `../../game` to the generated APK assets directory under `game/`. The WebView loads `https://appassets.androidplatform.net/assets/game/index.html` through `WebViewAssetLoader`, preserving ES module, WASM, GLB, audio, font and map requests on one secure origin. Local file access and cleartext networking are disabled.

The game is locked to sensor landscape with immersive system bars hidden. The original touch wheel remains available, with new left/right touch buttons added beside it. Keyboard arrow keys and physical Gamepad/steering-wheel axes feed the same steering input. The extension settings panel and HUD editor have been removed; the original game settings screen remains. Android uses balanced normal graphics with adaptive scaling and MSAA disabled for a clarity/performance balance. The shared editable phrase catalog is loaded from `game/texts/ar.json` before the game feature UI. Its `references` map connects each phrase to the original project file.

## Build requirements
- JDK 17
- Android SDK Platform 35 and Build Tools 35.0.0
- Gradle 8.11.1

## Build commands
From the repository root:

```bash
npm test
npm run verify
npm run mobile:verify
npm run mobile:build:debug
```

Or from `mobile/android`:

```bash
gradle --no-daemon assembleDebug
```

APK output: `mobile/android/app/build/outputs/apk/debug/app-debug.apk`.

## CI
`.github/workflows/android-build.yml` runs feature unit tests, verifies the native Android project, checks that the complete game assets are present, then builds and uploads a debug APK artifact. When a branch contains only code but not the binary game files, the workflow explicitly skips APK packaging instead of presenting a false success.

## Release gate
The debug APK is for installation/testing. A Play Store release requires a signing key stored in GitHub Actions secrets, a signed release variant, privacy/store metadata, and physical device testing across GPU/WebView versions. No signed production APK is claimed by this repository setup.

## Editable text and settings

Edit the values in `game/texts/ar.json` under `texts`; keep each original phrase key unchanged. The `references` map points to the corresponding source file. The original in-game settings interface is retained without the additional extension control-center or HUD-editor overlays.
