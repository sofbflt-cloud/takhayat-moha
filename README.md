# TEKHYAT N11

TEKHYAT N11 includes a native Android mobile application project and the modular feature integration layer for the existing Three.js/WebGL driving game. The desktop Electron shell remains separate from the Android runtime.

## Android mobile app

Android source is in `mobile/android/`. It uses a native Activity and Android System WebView with WebViewAssetLoader on a secure local HTTPS origin. It launches in landscape immersive mode, keeps the game's touch controls, serves maps/models/audio/fonts/WASM from APK assets, retains the existing offline activation gate, and exposes a small Android bridge for exit, clipboard and Telegram actions.

Build requirements: JDK 17, Android SDK Platform 35, Build Tools 35.0.0, Gradle 8.11.1.

```bash
npm test
npm run verify
npm run mobile:verify
npm run mobile:build:debug
```

Debug APK output: `mobile/android/app/build/outputs/apk/debug/app-debug.apk`.

GitHub Actions in `.github/workflows/android-build.yml` builds and uploads the debug APK only after the complete game bundle, maps and model assets exist in the branch. A signed Play Store release still requires signing secrets and physical-device testing.

## Full project asset upload status

The complete application ZIP (game bundle, maps, GLB models, audio, WASM, fonts and Electron shell) is available in the supplied project delivery, but those large binary assets have not yet been transferred into GitHub. The GitHub connector in this session can write text source files, while the shell has no direct network route for a full binary git push.

To import every project file from a network-enabled Windows machine, extract the latest project ZIP, open PowerShell in the extracted `Tekhyat-main` root and run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\push-complete-source.ps1 -SourceDirectory (Get-Location).Path
```

This creates and pushes `feature/full-project-source` with the complete source and binary assets. That push triggers the Android APK build workflow.

The project-level feature PR is [Pull Request #1](https://github.com/sofbflt-cloud/takhayat-moha/pull/1).
