# Windows build

## Requirements
- Windows 10/11 x64 for the supported NSIS installer target.
- Node.js 22 and npm.
- Network access during first dependency installation so npm can download Electron and electron-builder.

## Local commands
```powershell
npm install
npm test
npm run verify
npm run check:release
npm run build:win
```

The release preflight checks the packaged game bundle, maps, models, Electron entry points and feature bootstrap before packaging. The build command runs tests and integrity verification first. It stops before packaging if the original project payload is incomplete.

## Continuous integration
`.github/workflows/windows-build.yml` verifies the source and creates a Windows x64 NSIS installer on a Windows runner. The installer is uploaded as a workflow artifact.

## Current execution limitation
The ChatGPT execution container has no DNS/network access to GitHub or npm and no preinstalled Electron runtime or electron-builder. Therefore a local installer cannot be produced in this environment. A successful installer must be confirmed from a network-enabled Windows GitHub Actions run.
