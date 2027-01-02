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
  ['Android 5.0 minimum supported by the WebView dependency', /minSdk\s*=\s*21/.test(gradle)],
  ['legacy-safe asset path validation avoids String.isBlank API 33', java.includes('clean.trim().isEmpty()') && !java.includes('clean.isBlank()')],
  ['WebView and JavaScript startup failures are recorded for diagnostics', java.includes('onReceivedError') && java.includes('onReceivedHttpError') && bridge.includes("addEventListener('error'") && java.includes('public void logError')],
  ['device diagnostic report can be copied from the Android app', java.includes('copyDiagnosticsToClipboard') && java.includes('public void copyDiagnostics')],
  ['renderer callback is annotated for Android 8 and newer', java.includes('@androidx.annotation.RequiresApi(api = Build.VERSION_CODES.O)')],
  ['HTTP diagnostics callback is guarded for Android 6 and newer', java.includes('@androidx.annotation.RequiresApi(api = Build.VERSION_CODES.M)')],
  ['WebGL 2 preflight uses the real canvas and leaves context retrieval to Three.js', bridge.includes("getElementById('view')") && bridge.includes('window.__tekhyatWebGL2Context = gl') && !bridge.includes("document.createElement('canvas')") && !read('game/assets/index-BKADp_PW.js').includes('context:window.__tekhyatWebGL2Context??null') && read('game/assets/index-BKADp_PW.js').includes('this.renderer=new r3({canvas:e,antialias:')],
  ['WebGL 2 capability has a visible fallback message', bridge.includes("getElementById('view')") && bridge.includes('هذا الهاتف لا يوفّر WebGL 2')],
  ['mobile graphics Eco preset is bounded to DPR 1 and 256px shadows', read('game/assets/index-BKADp_PW.js').includes('eco:{dpr:1,lines:300') && read('game/assets/index-BKADp_PW.js').includes('shadow:256')],
  ['native app records uncaught exceptions for next launch', exists('mobile/android/app/src/main/java/dz/tekhyat/n11/TekhyatApplication.java') && java.includes('tekhyat-crash.txt')],
  ['Android 11+ historical process exit reasons are inspected', java.includes('getHistoricalProcessExitReasons') && java.includes('REASON_LOW_MEMORY')],
  ['Android app declares OpenGL ES 3 as required', manifest.includes('android:glEsVersion="0x00030000" android:required="true"')],
  ['landscape orientation configured', manifest.includes('android:screenOrientation="sensorLandscape"')],
  ['immersive full-screen mode configured', java.includes('WindowInsetsController') && java.includes('IMMERSIVE_STICKY')],
  ['secure WebViewAssetLoader origin configured', java.includes('WebViewAssetLoader') && java.includes('appassets.androidplatform.net')],
  ['file access disabled in WebView', java.includes('setAllowFileAccess(false)') && java.includes('setAllowContentAccess(false)')],
  ['WASM and GLB MIME types configured', java.includes('application/wasm') && java.includes('model/gltf-binary')],
  ['game assets copied into APK at build time', gradle.includes('../../game') && gradle.includes('generated/mobileAssets')],
  ['WebView asset path does not duplicate game prefix', java.includes('String assetPath = clean;') && !java.includes('\"game/\" + clean')],
  ['mobile bridge injected after canvas but before deferred modules', java.includes('source.replace("</body>", mobileScript + "</body>")') && html.includes('<canvas id="view"')],
  ['mobile bridge exposes Android exit handler', bridge.includes('TekhyatAndroid') && bridge.includes('exitApp')],
  ['native game URL activates the phone renderer profile and disables MSAA', java.includes('/assets/game/index.html?phone&aa=0')],
  ['mobile bridge defaults to eco graphics without overriding player preference', bridge.includes("localStorage.getItem('tekhyat.graphics') === null") && bridge.includes("localStorage.setItem('tekhyat.graphics', 'eco')")],
  ['WebView renderer is protected from low-memory background kills', java.includes('setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true)')],
  ['WebView renderer crashes are handled without silently killing the Activity', java.includes('onRenderProcessGone') && java.includes('detail.didCrash()')],
  ['existing offline activation code retained', java.includes('ESSS0122') && (activation.includes('ESSS0122') || configOnly)],
  ['Android build workflow present', exists('.github/workflows/android-build.yml')] ,
  ['Gradle Android plugin configured', read('mobile/android/build.gradle.kts').includes('com.android.application')] ,
  ['Android Lint runs in CI to catch unsupported platform APIs', read('.github/workflows/android-build.yml').includes('lintDebug')],
  ['BuildConfig generation enabled for debug logging', gradle.includes('buildConfig = true')],
  ['Dark Android theme configured for activation dialog', read('mobile/android/app/src/main/res/values/styles.xml').includes('Theme.Material.NoActionBar')],
  ['game WebGL files available', hasGameAssets || configOnly],
];
for (const [label, ok] of checks) console.log(`${ok ? (label === 'game WebGL files available' && !hasGameAssets ? 'SKIP' : 'PASS') : 'FAIL'} ${label}`);
if (checks.some(([, ok]) => !ok)) process.exitCode = 1;
else console.log(`Mobile static verification passed (${checks.length}/${checks.length}${configOnly && !hasGameAssets ? '; game assets pending full-source upload' : ''}).`);
