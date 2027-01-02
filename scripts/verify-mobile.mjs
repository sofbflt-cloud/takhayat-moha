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
  ['Android bridge never allocates a probe WebGL context before Three.js', !bridge.includes('getContext(\'webgl2\'') && bridge.includes('typeof WebGL2RenderingContext') && bridge.includes('game renderer must own the first context')],
  ['Android bridge preserves the real main-bundle startup error for diagnostics', bridge.includes('__tekhyatEngineStartupError') && bridge.includes('rememberEngineStartupError')],
  ['landscape orientation configured', manifest.includes('android:screenOrientation="sensorLandscape"')],
  ['immersive full-screen mode configured', java.includes('WindowInsetsController') && java.includes('IMMERSIVE_STICKY')],
  ['secure WebViewAssetLoader origin configured', java.includes('WebViewAssetLoader') && java.includes('appassets.androidplatform.net')],
  ['file access disabled in WebView', java.includes('setAllowFileAccess(false)') && java.includes('setAllowContentAccess(false)')],
  ['WASM and GLB MIME types configured', java.includes('application/wasm') && java.includes('model/gltf-binary')],
  ['game assets copied into APK at build time', gradle.includes('../../game') && gradle.includes('generated/mobileAssets')],
  ['WebView asset path does not duplicate game prefix', java.includes('String assetPath = clean;') && !java.includes('\"game/\" + clean')],
  ['mobile bridge injected before game modules', java.includes('../mobile-bridge.js') && (html.includes('type="module"') || configOnly)],
  ['mobile bridge exposes Android exit handler', bridge.includes('NatiruAndroid') && bridge.includes('exitApp')],
  ['native game URL activates the phone renderer profile and disables MSAA', java.includes('/assets/game/index.html?phone&aa=0')],
  ['mobile bridge defaults to eco graphics without overriding player preference', bridge.includes("localStorage.getItem('tekhyat.mobile.profile') !== 'balanced-v2'") && bridge.includes("localStorage.setItem('tekhyat.graphics', 'normal')")],
  ['WebView renderer is protected from low-memory background kills', java.includes('setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true)')],
  ['WebView renderer crashes are handled without silently killing the Activity', java.includes('onRenderProcessGone') && java.includes('detail.didCrash()')],
  ['Android launches the game directly without an activation screen', java.includes('loadGame();') && !java.includes('showActivationDialog') && !java.includes('ACCESS_CODE') && !exists('activation.cjs')],
  ['touch steering arrows are packaged with keyboard and wheel steering', exists('game/features/touch-arrows.mjs') && exists('game/features/mobile-controls.css') && read('game/features/boot.mjs').includes('TouchArrows') && read('game/features/controls.mjs').includes('touch.steerArrows') && html.includes('mobile-controls.css')],
  ['Arabic/French toggle and bilingual catalogs are included in the mobile APK', exists('game/features/language.mjs') && exists('game/texts/fr.json') && exists('game/texts/ar.json') && html.includes('features/language.mjs') && read('game/features/text-runtime.mjs').includes('setLocale(locale)')],
  ['mobile result panel, skip action and touch controls use refined responsive styling', read('game/assets/index-DsxnDef8.css').includes('.phone #crash .row button') && read('game/assets/index-DsxnDef8.css').includes('.phone .ped') && read('game/assets/index-DsxnDef8.css').includes('.opening .opening-skip')],
  ['custom extension settings UI is removed', !read('game/features/boot.mjs').includes('FeatureUI') && !read('game/features/boot.mjs').includes('HudEditor') && !exists('game/features/ui.mjs') && !exists('game/features/hud-editor.mjs')],
  ['editable text loader is loaded before the game feature bootstrap', exists('game/features/text-loader.mjs') && exists('game/features/text-runtime.mjs') && html.indexOf('text-loader.mjs') >= 0 && html.indexOf('text-loader.mjs') < html.indexOf('features/boot.mjs')],
  ['external text catalog contains editable phrases and source references', exists('game/texts/ar.json') && read('game/texts/ar.json').includes('"references"') && read('game/texts/ar.json').includes('"texts"')],
  ['Android build workflow present', exists('.github/workflows/android-build.yml')] ,
  ['Gradle Android plugin configured', read('mobile/android/build.gradle.kts').includes('com.android.application')] ,
  ['Android Lint runs in CI to catch unsupported platform APIs', read('.github/workflows/android-build.yml').includes('lintDebug')],
  ['BuildConfig generation enabled for debug logging', gradle.includes('buildConfig = true')],
  ['Dark Android theme configured for system error dialogs', read('mobile/android/app/src/main/res/values/styles.xml').includes('Theme.Material.NoActionBar')],
  ['game WebGL files available', hasGameAssets || configOnly],
  ['language selector is inside the original Settings panel', read('game/features/language.mjs').includes('tekh-language-setting') && !read('game/features/language.mjs').includes('n11-language-toggle')],
  ['one saved Settings choice switches between arrows and steering wheel', read('game/features/language.mjs').includes('tekh-steering-mode-setting') && read('game/features/language.mjs').includes('STEERING_MODE_KEY') && read('game/features/language.mjs').includes("const arrows = selected === 'arrows'")],
  ['large arrows occupy the wheel zone and are hidden in wheel mode', read('game/features/touch-arrows.mjs').includes('setEnabled(enabled)') && read('game/features/mobile-controls.css').includes('width:clamp(64px,20vw,86px)') && read('game/features/mobile-controls.css').includes('data-steering-mode="wheel"') && read('game/features/mobile-controls.css').includes('data-steering-mode="arrows"')],
  ['translation loader is asynchronous and runs after the main bundle', html.indexOf('./assets/index-BKADp_PW.js') < html.indexOf('./features/text-loader.mjs') && read('game/features/text-loader.mjs').includes('const textCatalogReady = (async () =>')],
  ['French catalog translates all Arabic source keys without Arabic script in values', (() => {
    try {
      const ar = JSON.parse(read('game/texts/ar.json'));
      const fr = JSON.parse(read('game/texts/fr.json'));
      const arabic = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
      return Object.keys(ar.texts).filter(key => arabic.test(key)).every(key => typeof fr.texts[key] === 'string' && !arabic.test(String(fr.texts[key]).replaceAll('نطيرو', '')));
    } catch { return false; }
  })()],
  ['fixed-key Android release signing is configured through protected CI secrets', gradle.includes('ANDROID_KEYSTORE_FILE') && read('.github/workflows/android-build.yml').includes('ANDROID_KEYSTORE_BASE64') && read('.github/workflows/android-build.yml').includes('ANDROID_KEY_ALIAS')],
  ['Android application display name is exactly نطيرو', manifest.includes('android:label="نطيرو"')],
  ['Android native bridge and diagnostic screen use Natiru branding', bridge.includes('NatiruAndroid') && bridge.includes('نطيرو mobile compatibility report') && java.includes('private static final String TAG = "NatiruMobile";')],
  ['Android includes the new time picker and theme assets', html.includes('features/time-picker.mjs') && html.includes('features/natiru-theme.css') && exists('game/features/time-picker.mjs') && exists('game/features/natiru-theme.css')],
  ['Android release version is 1.5.0', gradle.includes('versionCode = 150') && gradle.includes('versionName = "1.5.0"')],
  ['Algerian city route data is included in Android assets', exists('game/features/algerian-routes.json')],
  ['Arabic map labels match the native place names in both map datasets', (() => {
    try {
      const catalog = JSON.parse(read('game/texts/ar.json'));
      return ['game/map/algiers.json', 'game/map/oran.json'].every(path => {
        const map = JSON.parse(read(path));
        const names = new Map();
        for (const place of map.places || []) {
          if (!place[3] || !place[4]) continue;
          if (!names.has(place[4])) names.set(place[4], new Set());
          names.get(place[4]).add(place[3]);
        }
        return [...names].every(([name, labels]) => labels.has(catalog.texts[name]));
      });
    } catch { return false; }
  })()],
  ['Arabic driving UI labels are localized', (() => {
    const catalog = JSON.parse(read('game/texts/ar.json'));
    return ['Droit sur la route (Entrée)', 'Échap pour revenir', 'Copier le défi', 'Même route, mêmes voitures, contre ton fantôme'].every(key => typeof catalog.texts[key] === 'string' && catalog.texts[key] !== key);
  })()],
  ['Android starts extensions without waiting for the full 3D asset pipeline', exists('game/features/runtime-readiness.mjs') && read('game/features/boot.mjs').includes("from './runtime-readiness.mjs'") && read('game/features/runtime-readiness.mjs').includes('Promise.resolve(ready).catch') && !read('game/features/runtime-readiness.mjs').includes('await withTimeout')],
];
for (const [label, ok] of checks) console.log(`${ok ? (label === 'game WebGL files available' && !hasGameAssets ? 'SKIP' : 'PASS') : 'FAIL'} ${label}`);
if (checks.some(([, ok]) => !ok)) process.exitCode = 1;
else console.log(`Mobile static verification passed (${checks.length}/${checks.length}${configOnly && !hasGameAssets ? '; game assets pending full-source upload' : ''}).`);
