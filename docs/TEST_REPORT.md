# TEKHYAT N11 — Test report

## Unit tests
- 17/17 Node.js tests passed.
- Coverage includes input merging, Gamepad axes and button edges, input remapping, settings persistence, traffic signal fines, toll payment, parking charges, landmark rewards, roundabout yielding, ignition, manual clutch/gear, cruise control, wiper integration, and safe model actuator fallback.

## Static integration verification
- 6/6 build-integrity assertions passed.
- Feature bootstrap is referenced once.
- ES module MIME type is registered.
- ABS guard appears once and original ABS expression is absent.
- All feature modules and unit test files are present.

## Release preflight
- `npm run check:release`: PASS (13 required paths found in the supplied project).
- `npm test`: PASS (17/17).
- `npm run verify`: PASS (6/6).
- `npm run build:win`: preflight, patch and verify passed; packaging then stopped because `electron-builder` is not installed in this offline execution environment.
- `npm install --offline`: blocked because Electron packages are not cached and this environment cannot reach npm.

No Windows installer was generated here. The GitHub Actions workflow is configured to build the installer on a network-enabled Windows runner after the complete project tree is uploaded.
