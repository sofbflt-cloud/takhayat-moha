import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => fs.existsSync(path.join(root, name)) ? fs.readFileSync(path.join(root, name), 'utf8') : '';
const exists = (name) => fs.existsSync(path.join(root, name));
const java = read('mobile/android/app/src/main/java/dz/tekhyat/n11/MainActivity.java');
const gradle = read('mobile/android/app/build.gradle.kts');
const manifest = read('mobile/android/app/src/main/AndroidManifest.xml');
const bridge = read('mobile/android/app/src/main/assets/mobile-bridge.js');
const html = read('game/index.html');
const activation = read('activation.cjs');
const configOnly = process.argv.includes('--config-only');
const hasGameAssets = exists('game/assets/index-BKADp_PW.js') && exists('game/map/algiers.bin') && exists('game/models/cars');
const checks = [
  ['Android application manifest present', exists('mobile/android/app/src/main/AndroidManifest.xml')],
  ['native Android activity present', java.includes('class MainActivity extends android.app.Activity')],
  ['landscape orientation configured', manifest.includes('android:screenOrientation="sensorLandscape"')],
  ['immersive full-screen mode configured', java.includes('WindowInsetsController') && java.includes('IMMERSIVE_STICKY')],
  ['secure WebViewAssetLoader origin configured', java.includes('WebViewAssetLoader') && java.includes('appassets.androidplatform.net')],
  ['file access disabled in WebView', java.includes('setAllowFileAccess(false)') && java.includes('setAllowContentAccess(false)')],
  ['WASM and GLB MIME types configured', java.includes('application/wasm') && java.includes('model/gltf-binary')],
  ['game assets copied into APK at build time', gradle.includes('../../game') && gradle.includes('generated/mobileAssets')],
  ['WebView asset path does not duplicate game prefix', java.includes('String assetPath = clean;') && !java.includes('"game/" + clean')],
  ['mobile bridge injected before game modules', java.includes('../mobile-bridge.js') && (html.includes('type="module"') || configOnly)],
  ['mobile bridge exposes Android exit handler', bridge.includes('TekhyatAndroid') && bridge.includes('exitApp')],
  ['existing offline activation code retained', java.includes('ESSS0122') && (activation.includes('ESSS0122') || configOnly)],
  ['Android build workflow present', exists('.github/workflows/android-build.yml')],
  ['Gradle Android plugin configured', read('mobile/android/build.gradle.kts').includes('com.android.application')],
  ['BuildConfig generation enabled for debug logging', gradle.includes('buildConfig = true')],
  ['Dark Android theme configured for activation dialog', read('mobile/android/app/src/main/res/values/styles.xml').includes('Theme.Material.NoActionBar')],
  ['game WebGL files available', hasGameAssets || configOnly],
];
for (const [label, ok] of checks) {
  const status = label === 'game WebGL files available' && !hasGameAssets ? 'SKIP' : ok ? 'PASS' : 'FAIL';
  console.log(`${status} ${label}`);
}
if (checks.some(([, ok]) => !ok)) process.exitCode = 1;
else console.log(`Mobile static verification passed (${checks.length}/${checks.length}${configOnly && !hasGameAssets ? '; game assets pending full-source upload' : ''}).`);
