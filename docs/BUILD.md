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

The release preflight checks the packaged game bundle, maps, models, Electron entry points and feature bootstrap before packaging. The build command runs the test suite and integrity verifier first. It stops before packaging if the original project payload is incomplete.

## Continuous integration
`.github/workflows/windows-build.yml` runs the verification job and creates a Windows x64 NSIS installer on GitHub Actions when the complete project tree is present. The installer is uploaded as a workflow artifact.

## Current environment limitation
The ChatGPT execution container has no DNS/network access to GitHub or npm and no preinstalled Electron runtime or electron-builder. Therefore a local installer cannot be produced in this environment. The GitHub Actions workflow is provided for a network-enabled Windows runner; a successful artifact must be confirmed from the workflow run itself.

## Upload the complete project source to GitHub (Windows)

The ChatGPT execution container cannot transfer the 60 MB expanded project tree to GitHub directly. The helper script below performs the full upload from a machine that has Git, network access and GitHub authentication:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\push-complete-source.ps1 -SourceDirectory 'C:\path\to\Tekhyat-main'
```

It clones the authorized repository, bases a new branch on the feature/build branch, copies the complete project including binary maps/models/audio, commits, and pushes. It excludes only `.git`, `node_modules`, `release`, `dist`, and log files. Review the resulting diff before merging.
