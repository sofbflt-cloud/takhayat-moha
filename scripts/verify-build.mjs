import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');
const html = read('game/index.html');
const main = read('main.cjs');
const boot = read('game/features/boot.mjs');
const buildPatcher = read('scripts/patch-build.mjs');
const controls = read('game/features/controls.mjs');
const bundleName = html.match(/src=["']\.\/assets\/(index-[^"']+\.js)["']/)?.[1];
if (!bundleName) throw new Error('Game bundle reference is missing');
const bundle = read(`game/assets/${bundleName}`);

// Static string checks cannot detect a malformed minified engine bundle.
// Parse it as an ES module with the same Node runtime used by CI.
const syntaxCheck = spawnSync(process.execPath, ['--check', '--input-type=module', '-'], {
  input: bundle,
  encoding: 'utf8',
  maxBuffer: 16 * 1024 * 1024
});
if (syntaxCheck.error || syntaxCheck.status !== 0) {
  const parserOutput = syntaxCheck.error?.message || syntaxCheck.stderr || syntaxCheck.stdout || 'Unknown parser failure';
  const parserMessage = parserOutput.match(/SyntaxError: ([^\\r\\n]+)/)?.[1] || parserOutput.slice(0, 500);
  const parserLine = parserOutput.match(/\\[stdin\\]:(\\d+)/)?.[1];
  const caretLine = parserOutput.split(/\\r?\\n/).find((line) => /^\\s*\\^/.test(line));
  const parserColumn = caretLine ? caretLine.indexOf('^') + 1 : null;
  const location = parserLine ? `line ${parserLine}${parserColumn ? `, column ${parserColumn}` : ''}` : '';
  throw new Error(`Game bundle has invalid JavaScript module syntax${location ? ` at ${location}` : ''}: ${parserMessage}`);
}
console.log(`PASS game bundle parses as an ES module (${bundleName})`);

const hasAlgerianImport = fs.existsSync(path.join(root, 'assets/algerian-pack/manifest.json'));
const readGlbDocument = (relative) => {
  const file = fs.readFileSync(path.join(root, relative));
  if (file.toString('ascii', 0, 4) !== 'glTF' || file.readUInt32LE(4) !== 2 || file.readUInt32LE(8) !== file.length) return null;
  const jsonLength = file.readUInt32LE(12);
  try { return JSON.parse(file.toString('utf8', 20, 20 + jsonLength).trim()); } catch { return null; }
};
const checks = [
  ['feature bootstrap referenced once', html.split('./features/boot.mjs').length - 1 === 1],
  ['Windows app launches directly without an activation page', main.includes('show(HOME)') && !main.includes('activation.cjs') && !main.includes('gate.html')],
  ['legacy activation source and screen removed', !fs.existsSync(path.join(root, 'activation.cjs')) && !fs.existsSync(path.join(root, 'shell/gate.html'))],
  ['custom settings and HUD overlays are removed', !boot.includes('FeatureUI') && !boot.includes('HudEditor') && !fs.existsSync(path.join(root, 'game/features/ui.mjs')) && !fs.existsSync(path.join(root, 'game/features/hud-editor.mjs'))],
  ['touch arrows, keyboard arrows and original wheel share steering input', boot.includes('TouchArrows') && controls.includes('touch.steerArrows') && controls.includes("ArrowLeft") && controls.includes("ArrowRight") && fs.existsSync(path.join(root, 'game/features/mobile-controls.css')) && html.includes('./features/mobile-controls.css')],
  ['Arabic and French catalogs and live locale switching are installed', fs.existsSync(path.join(root, 'game/texts/ar.json')) && fs.existsSync(path.join(root, 'game/texts/fr.json')) && fs.existsSync(path.join(root, 'game/features/language.mjs')) && html.includes('./features/language.mjs') && read('game/features/text-runtime.mjs').includes('setLocale(locale)')],
  ['intro has a visible skip button and faster typewriter timing', bundle.includes('opening-skip') && bundle.includes('Passer l’introduction') && bundle.includes('/.014') && bundle.includes('Bienvenue dans نطيرو.')],
  ['result actions use a responsive grid and driving controls have refreshed styling', read('game/assets/index-DsxnDef8.css').includes('.phone #crash .row + .row') && read('game/assets/index-DsxnDef8.css').includes('.phone .ped') && read('game/assets/index-DsxnDef8.css').includes('.opening .opening-skip')],
  ['external text loader is non-blocking and runs after the game bundle', html.indexOf('./assets/' + bundleName) >= 0 && html.indexOf('./assets/' + bundleName) < html.indexOf('./features/text-loader.mjs') && html.indexOf('./features/text-loader.mjs') < html.indexOf('./features/boot.mjs') && read('game/features/text-loader.mjs').includes('const textCatalogReady = (async () =>')],
  ['external editable text catalog and runtime loader exist', fs.existsSync(path.join(root, 'game/texts/ar.json')) && fs.existsSync(path.join(root, 'game/features/text-runtime.mjs'))],
  ['text catalog keys have original-file references', (() => { const catalog = JSON.parse(read('game/texts/ar.json')); return Object.keys(catalog.texts || {}).length > 0 && Object.keys(catalog.texts).every((key) => Array.isArray(catalog.references?.[key]) && catalog.references[key].length > 0); })()],
  ['ES module MIME type registered', main.includes("'.mjs': 'text/javascript; charset=utf-8'")],
  ['ABS guard applied once', bundle.split('this.absEnabled!==false&&M>1&&b>3').length - 1 === 1],
  ['ABS original expression absent', !bundle.includes('this.abs+=(+(M>1&&b>3)-this.abs)*s(M>1?30:12),')],
  ['runtime readiness reports main-engine constructor failures directly', read('game/features/runtime-readiness.mjs').includes('getStartupError') && read('game/features/runtime-readiness.mjs').includes('formatStartupError') && bundle.includes('window.__tekhyatEngineStartupError={source:`game engine`')],
  ['runtime readiness starts extensions without waiting for 3D assets', read('game/features/runtime-readiness.mjs').includes('hasUsableGameApi(api)') && read('game/features/runtime-readiness.mjs').includes('Promise.resolve(ready).catch') && !read('game/features/runtime-readiness.mjs').includes('await ready') && !read('game/features/runtime-readiness.mjs').includes('await withTimeout')],
  ['startup failure stays visible and offers a retry action', boot.includes('إعادة المحاولة') && boot.includes('window.location.reload()') && !boot.includes('message.remove()')],
  ['all feature modules present', ['boot.mjs','runtime-readiness.mjs','core.mjs','controls.mjs','touch-arrows.mjs','mobile-controls.css','vehicle-systems.mjs','road-systems.mjs','road-events.json','text-loader.mjs','text-runtime.mjs'].every((name) => fs.existsSync(path.join(root, 'game/features', name)))],
  ['unit tests present', fs.existsSync(path.join(root, 'test/features')) && fs.readdirSync(path.join(root, 'test/features')).filter((name) => name.endsWith('.test.mjs')).length >= 4],
  ['brand is exactly نطيرو and no prior visible N11 remains', (() => { const old = String.fromCharCode(78,49,49); return html.includes('<title>نطيرو</title>') && html.includes('content="نطيرو"') && bundle.includes('globalThis.__natiruWorldVersion=1') && !bundle.includes(old) && !html.includes(old) && html.includes('نطيرو: تجربة قيادة ثلاثية الأبعاد عبر طرق ومدن الجزائر'); })()],
  ['Algerian player catalogue includes a Hilux and minibus', ['taxi-sedan','van-compact','hatch-ace','hatch-milano','pickup-hilux','minibus-shvan'].every(id => bundle.includes('id:"' + id + '"'))],
  ['vehicle catalogue preserves the words dictionary boundary', bundle.includes('"police-suv":{name:`SUV Police DZ`,engine:`3.0 Diesel`}},words:{نفطال:') && !bundle.includes('"police-suv":{name:`SUV Police DZ`,engine:`3.0 Diesel`}}{نفطال:')],
  ['Algerian inter-city route graph is packaged and injected', (() => { try { const routes = JSON.parse(read('game/features/algerian-routes.json')).routes; return routes.length >= 7 && routes.every(route => route.places.length >= 6 && bundle.includes(route.id)); } catch { return false; } })()],
  ['steering selection is mutually exclusive and saved', read('game/features/language.mjs').includes('tekh-steering-mode-setting') && read('game/features/language.mjs').includes('STEERING_MODE_KEY') && read('game/features/language.mjs').includes("document.getElementById('tekh-arrows-setting')?.remove()") && read('game/features/language.mjs').includes("document.getElementById('tekh-wheel-setting')?.remove()")],
  ['large arrows occupy the wheel zone and wheel mode hides them', read('game/features/mobile-controls.css').includes('width:clamp(64px,20vw,86px)') && read('game/features/mobile-controls.css').includes('data-steering-mode="wheel"') && read('game/features/mobile-controls.css').includes('data-steering-mode="arrows"')],
  ['steering buttons have enough shared width for two large arrows', read('game/features/mobile-controls.css').includes('width:min(66vw,230px)') && read('game/features/mobile-controls.css').includes('width:clamp(64px,20vw,86px)')],
  ['each route has its own city title and individual sign profile', (() => { try { const routes = JSON.parse(read('game/features/algerian-routes.json')).routes; return routes.length >= 7 && routes.every(route => ['algiers','oran'].includes(route.mapCity) && route.signProfile?.length >= 8) && bundle.includes('mapCity:cfg.mapCity??') && bundle.includes('cfg.signProfile') && bundle.includes('this.city.el.querySelector(`.chead b`).textContent=t.ar') && bundle.includes('this.cities.get(t.mapCity??t.city)'); } catch { return false; } })()],
  ['Sahara dusk theme and time picker are loaded', fs.existsSync(path.join(root,'game/features/natiru-theme.css')) && read('game/features/natiru-theme.css').includes('--gold:#d7b476') && html.includes('./features/natiru-theme.css') && html.includes('./features/time-picker.mjs') && read('game/features/time-picker.mjs').includes('sky.on?.hour?.(hour)')],
  ['traffic model URLs resolve to their real GLB folders', bundle.includes('file:e===`renault-symbol`?`cars/hd/${e}.glb`:e===`polo-mk6`||e===`renault-master`?`cars/real/${e}.glb`')],
  ['all three nested traffic GLB files exist', ['cars/hd/renault-symbol.glb','cars/real/polo-mk6.glb','cars/real/renault-master.glb'].every((file) => fs.existsSync(path.join(root, 'game/models', file)))],
  ['paint selection updates every model paint material', bundle.includes('paintVariants=[]') && bundle.includes('this.spec.paintMaterials?.includes(t.name)') && bundle.includes('for(let t of this.paintVariants)t.color.set(e.color)')],
  ['Algerian asset import contains five runtime vehicles and four city models', !hasAlgerianImport || (() => { try { const pack = JSON.parse(read('assets/algerian-pack/manifest.json')); const cities = JSON.parse(read('game/models/cities/manifest.json')); return pack.activeVehicles.length === 5 && pack.unriggedVehicleLibrary.length === 6 && pack.cityModels.length === 4 && cities.cities.length === 4; } catch { return false; } })()],
  ['Algerian police, civil-protection and truck GLBs are valid and rigged', !hasAlgerianImport || ['police-sprinter','bri-armored','civil-protection','mercedes-zetros','police-suv'].every((id) => { const doc = readGlbDocument('game/models/cars/' + id + '.glb'); const names = new Set((doc?.nodes || []).map((node) => node.name)); return !!doc && ['wheel_FL','wheel_FR','wheel_RL','wheel_RR'].every((name) => names.has(name)); })],
  ['Algerian runtime models are registered as selectable cars and traffic', !hasAlgerianImport || ['police-sprinter','bri-armored','civil-protection','mercedes-zetros','police-suv'].every((id) => bundle.includes('id:"' + id + '"') && bundle.includes('"file":"cars/' + id + '.glb"'))],
  ['Android skips three oversized Algerian models during eager startup while desktop retains them', buildPatcher.includes('if(globalThis.tekhyatMobile)h=h.filter') && bundle.includes('if(globalThis.tekhyatMobile)h=h.filter') && bundle.includes('].filter(entry=>!globalThis.tekhyatMobile||!["bri-armored","civil-protection","police-suv"].includes(entry.id))')],
  ['feature bootstrap waits only for core APIs with a bounded timeout', boot.includes("from './runtime-readiness.mjs'") && read('game/features/runtime-readiness.mjs').includes('timeoutMs = 15000') && read('game/features/runtime-readiness.mjs').includes('لم تُنشأ واجهة محرك نطيرو')],
  ['Four Algerian city-centre GLBs are present and valid', !hasAlgerianImport || ['algiers-center','bejaia-center','constantine-center','oran-center'].every((id) => !!readGlbDocument('game/models/cities/' + id + '.glb'))],
  ['Unrigged Algerian source models are preserved separately with licensing status', !hasAlgerianImport || (() => { try { const pack = JSON.parse(read('assets/algerian-pack/manifest.json')); return pack.unriggedVehicleLibrary.every((item) => fs.existsSync(path.join(root, item.target))) && pack.licensing.includes('no LICENSE'); } catch { return false; } })()],
];
for (const [label, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
if (checks.some(([, ok]) => !ok)) process.exitCode = 1;
