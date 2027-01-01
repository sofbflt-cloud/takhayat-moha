# TEKHYAT N11

TEKHYAT N11 includes the original Electron desktop shell and a separate native Android mobile application.

## Android mobile app

The mobile app is under mobile/android/. It is a native Android Activity with a secure WebView host for the existing Three.js/WebGL driving game. It runs in landscape immersive mode, loads all game assets locally from the APK, retains the offline activation gate, and exposes native exit/clipboard/Telegram actions.

Build requirements: JDK 17, Android SDK Platform 35, Build Tools 35.0.0 and Gradle 8.11.1.

```bash
npm test
npm run verify
npm run mobile:verify
npm run mobile:build:debug
```

The debug APK output is mobile/android/app/build/outputs/apk/debug/app-debug.apk. GitHub Actions in .github/workflows/android-build.yml builds and uploads this APK after the full game assets are present in the branch. A signed Play Store APK still requires signing secrets and physical device testing.

## Complete source upload status

The complete project ZIP is available from the project delivery, but GitHub does not yet contain all large binary game assets (maps, GLB models, audio, WASM and the compiled WebGL bundle). The current GitHub environment can create repository text files but cannot push the uploaded 45 MB mixed binary archive as a tree; its shell has no route to github.com.

Use the PowerShell helper from the extracted project root on a network-enabled Windows computer:

```powershell
powershell -ExecutionPolicy Bypass -File .\\scripts\\push-complete-source.ps1 -SourceDirectory (Get-Location).Path
```

It pushes the complete source and binary assets to feature/full-project-source. That push triggers the Android workflow and creates a downloadable APK artifact if the build passes.

See the feature PR for the selected game feature integration and build configuration:
https://github.com/sofbflt-cloud/takhayat-moha/pull/1
