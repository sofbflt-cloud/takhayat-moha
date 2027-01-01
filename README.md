# TEKHYAT N11

This branch adds a modular feature layer and Windows build configuration for the supplied TEKHYAT N11 Electron project.

## Important repository status

The GitHub repository initially contained only a README and the planning PR. The complete original application archive is present in the user-provided project bundle, but its large binary runtime assets (game bundle, map data, GLB models, audio, fonts and WASM files) have not yet been uploaded into GitHub by this execution environment. The ChatGPT runner has no DNS/network route for a direct `git push`, and the GitHub connector can create text files but cannot transfer the attached 45 MB binary project archive as a repository tree.

The branch therefore contains the build configuration, documentation, preflight and a PowerShell helper for importing the complete project from a network-enabled Windows machine. Do not treat the repository as a complete checkout until `feature/full-project-source` has been uploaded with that helper.

## Project layout in the supplied archive

- `main.cjs`, `preload.cjs`, `activation.cjs`: Electron shell and activation flow.
- `game/`: client, maps, models, audio, fonts, and feature modules.
- `game/features/`: vehicle systems, road rules, controller input, HUD editor, UI and bootstrap.
- `test/features/`: Node.js unit tests.
- `scripts/`: guarded bundle patch, integrity verification, release preflight and upload helper.
- `docs/`: engineering plan, build notes, algorithm, road authoring and test report.

## Verify and build

Requirements: Node.js 22+, npm, Windows 10/11 x64, and internet access for first install.

```powershell
npm install
npm test
npm run verify
npm run check:release
npm run build:win
```

The Windows installer is created under `release/`. GitHub Actions in `.github/workflows/windows-build.yml` runs verification and the Windows NSIS packaging job after the complete project is on the branch.

## Upload the complete project to GitHub

From PowerShell on a machine that has Git and GitHub authentication, run the helper from the extracted project root:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\push-complete-source.ps1 -SourceDirectory (Get-Location).Path
```

It clones this repository, copies the complete project (including binary assets) into `feature/full-project-source`, commits and pushes that branch. Review the branch and open a PR before merging.

## Validation boundary

The supplied project passed 17/17 unit tests, 6/6 build-integrity checks and release preflight. The local Windows installer build was blocked because this container has neither Electron nor electron-builder installed and cannot reach npm. No EXE has been generated here.