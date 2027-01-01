# TEKHYAT N11

The repository is being prepared for the complete TEKHYAT N11 Electron project and its feature integrations.

## Current upload status

The full application archive (including maps, 3D models, audio, fonts, wasm and other binary assets) is available in the project ZIP provided in the ChatGPT conversation. The GitHub repository does not yet contain that complete application tree. The GitHub-connected execution environment can write repository text files, but cannot upload the 45 MB mixed binary archive, and its shell cannot resolve github.com for a direct git push.

The branch `feature/selected-vehicle-road-hud-systems` contains the build configuration, validation scripts, documentation, and a PowerShell import helper:
`scripts/push-complete-source.ps1`.

## Upload the full source

1. Extract `TEKHYAT-N11-Original-Integrated.zip` on a Windows machine with Git installed and GitHub authentication configured.
2. Open PowerShell in the extracted `Tekhyat-main` project folder.
3. Run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\push-complete-source.ps1 -SourceDirectory (Get-Location).Path
```

The helper creates `feature/full-project-source`, copies the complete source tree and binary assets (excluding generated dependencies/build output), commits and pushes it.

## Build and verify

The Windows GitHub Actions workflow is installed on `main` and listens to pushes on `feature/**`. Once the full-source branch is pushed, it runs the project checks and builds a Windows x64 NSIS installer. The installer is uploaded as the `tekhyat-n11-windows-x64` Actions artifact.

Local validation of the supplied archive: 17/17 unit tests, 6/6 integration checks, and 13/13 release preflight paths passed. A local EXE was not produced in the offline ChatGPT execution environment because `electron-builder` could not be installed there.

See the open Pull Request #1 for the integration and build configuration:
https://github.com/sofbflt-cloud/takhayat-moha/pull/1
