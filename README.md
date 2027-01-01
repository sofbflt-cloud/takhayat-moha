# TEKHYAT N11 — Android-first mobile project

TEKHYAT N11 now includes a native Android application project that hosts the existing Three.js/WebGL driving game. The Electron desktop shell is retained as a separate target; Android does not run Electron.

## Android mobile app

The native Android project is under `mobile/android/`. It uses an Android Activity and a hardware-accelerated WebView with `WebViewAssetLoader` on a secure local HTTPS origin. The application starts in landscape immersive mode, packages the game files locally inside the APK, keeps the original touch controls, retains the offline activation gate, and exposes a restricted native bridge for exit, clipboard, and Telegram actions.

Build requirements: JDK 17, Android SDK Platform 35, Android Build Tools 35.0.0, and Gradle 8.11.1.

```bash
npm test
npm run verify
npm run mobile:verify
npm run mobile:build:debug
```

The debug APK is produced at `mobile/android/app/build/outputs/apk/debug/app-debug.apk`. GitHub Actions in `.github/workflows/android-build.yml` builds and uploads the APK after all game assets are present in the repository. A Play Store release still requires a signing key, release signing configuration, and physical-device testing.

## Project layout

- `main.cjs`, `preload.cjs`, `activation.cjs`: Electron desktop shell and its offline activation flow.
- `game/`: game client, maps, vehicle and traffic models, audio, fonts, Draco files, and extension modules.
- `game/features/`: vehicle systems, road rules, controller input, HUD editor, UI, and bootstrap.
- `mobile/android/`: native Android app, WebView asset host, manifest, icon, and Gradle configuration.
- `test/features/`: Node.js unit tests for the game feature layer.
- `scripts/`: guarded bundle patch, integrity checks, release preflight, mobile verification, and source-upload helper.
- `docs/`: engineering plan, algorithms, Android notes, and road-event authoring instructions.

The core WebGL client under `game/assets/index-*.js` is the supplied production bundle. New gameplay features are kept in separate ES modules under `game/features/`.

## Full source upload to GitHub

The GitHub repository currently has the application configuration and Android project files, but the large binary game files (compiled WebGL bundle, maps, GLB models, audio, fonts, and WASM assets) still need to be transferred. The ChatGPT execution environment cannot push this 45 MB binary project archive directly.

On a network-connected Windows computer, extract the complete project ZIP, open PowerShell in the extracted `Tekhyat-main` folder, and run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\push-complete-source.ps1 -SourceDirectory (Get-Location).Path
```

This creates `feature/full-project-source`, copies the complete project (excluding generated build/cache folders), commits it, and pushes it. The Android workflow then detects the game assets and creates the debug APK if the build passes. Open a PR from that branch to `main` after reviewing the uploaded tree.

## Verification boundary

Local checks: 17/17 feature unit tests, 6/6 bundle integrity checks, 13/13 release preflight inputs, and 15/15 Android static integration checks passed. The Android SDK and Gradle are not installed in the ChatGPT execution environment, so an APK has not yet been compiled here. The GitHub Android workflow currently verifies its configuration but skips the APK build while the large game assets are absent from the repository.
