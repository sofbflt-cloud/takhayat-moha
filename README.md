# TEKHYAT N11 — Android application

TEKHYAT N11 packages the full game inside a native Android app using an accelerated WebView and a secure local HTTPS origin provided by `WebViewAssetLoader`.

## Android compatibility and startup stability

- Minimum Android API: 21. The APK is a single universal package and the wrapper has no ABI-specific native libraries.
- The game engine is Three.js r188 and requires WebGL 2 / OpenGL ES 3-capable GPU drivers and a current Android System WebView.
- OpenGL ES 3 is declared as a required hardware feature so compatible stores can filter devices that cannot meet the renderer's minimum graphics capability.
- The Android bridge initializes WebGL 2 on the actual game canvas. Three.js obtains the already-created context from that same canvas; no disposable probe canvas or second WebGL context is created.
- The default phone Eco profile is capped at DPR 1, uses 256px shadows, lower world detail, and fewer nearby traffic models to reduce GPU and memory pressure on entry-level phones.
- The WebView renderer uses a recoverable bound priority. Under memory pressure Android can terminate the renderer separately; `onRenderProcessGone` keeps the native Activity alive and offers a restart/diagnostic report.
- Uncaught Java exceptions are saved to an internal crash report. On Android 11+, the app also reads Android's historical process-exit reason (low memory, native crash, ANR, etc.). On the next launch, an abnormal prior exit is reported and can be copied for support.
- WebView page errors, HTTP asset errors, JavaScript exceptions/rejections, renderer exits, and memory-pressure callbacks are written to a persistent diagnostic log.

A device still needs WebGL 2 support in its WebView and GPU driver. An APK cannot make hardware without a WebGL 2 implementation run a Three.js r188 renderer; unsupported hardware receives an explicit compatibility screen rather than a silent blank view.

## Build and verification

Requirements: JDK 17, Android SDK Platform 35, Android Build Tools 35.0.0, and Gradle 8.11.1.

```bash
npm test
npm run verify
npm run mobile:verify
npm run mobile:build:debug
```

GitHub Actions runs feature tests, Android static checks, Android Lint, a universal APK build, and package metadata validation.

## Physical-device verification boundary

A passing build proves compilation and packaging only. Runtime stability must still be verified on physical phones across GPU families and Android/WebView versions. The copied diagnostic report identifies the previous Android process-exit reason when the OS exposes it.
