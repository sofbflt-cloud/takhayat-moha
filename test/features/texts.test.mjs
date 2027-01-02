import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { translateText, transliterateArabic } from '../../game/features/text-runtime.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'game/texts/ar.json'), 'utf8'));

test('catalog translates exact source phrases and preserves surrounding whitespace', () => {
  assert.equal(translateText('  يلا نسوقو  ', { 'يلا نسوقو': 'ابدأ القيادة' }), '  ابدأ القيادة  ');
});

test('unknown and empty phrases remain untouched', () => {
  const dictionary = { 'يلا نسوقو': 'ابدأ القيادة' };
  assert.equal(translateText('عبارة غير موجودة', dictionary), 'عبارة غير موجودة');
  assert.equal(translateText('', dictionary), '');
  assert.equal(translateText('   ', dictionary), '   ');
});

test('catalog contains valid editable strings with an original source path', () => {
  assert.equal(catalog.version, 1);
  assert.ok(Object.keys(catalog.texts).length >= 100);
  for (const key of Object.keys(catalog.texts)) {
    const references = catalog.references[key];
    assert.ok(Array.isArray(references) && references.length > 0, `missing source reference: ${key}`);
    assert.ok(references.every((reference) => fs.existsSync(path.join(root, reference))), `source file missing: ${key}`);
  }
});

test('every source reference contains its original phrase', () => {
  for (const [phrase, references] of Object.entries(catalog.references)) {
    assert.ok(references.some((reference) => fs.readFileSync(path.join(root, reference), 'utf8').includes(phrase)), phrase);
  }
});

test('Canvas text drawing and measurement use the editable catalog', () => {
  const runtime = fs.readFileSync(path.join(root, 'game/features/text-runtime.mjs'), 'utf8');
  assert.ok(runtime.includes("'fillText', 'strokeText', 'measureText'"));
  assert.ok(runtime.includes('CanvasRenderingContext2D'));
});

test('text loader is placed after the game bundle and before the UI bootstrap', () => {
  const html = fs.readFileSync(path.join(root, 'game/index.html'), 'utf8');
  const bundle = html.indexOf('./assets/index-BKADp_PW.js');
  const loader = html.indexOf('./features/text-loader.mjs');
  const bootstrap = html.indexOf('./features/boot.mjs');
  assert.ok(bundle >= 0 && loader > bundle && bootstrap > loader);
});


test('Algerian Arabic replacements are the visible values and legacy settings entries are removed', () => {
  const values = Object.values(catalog.texts);
  for (const phrase of [
    'الصابلات! واش رايكم نوقفو نشربو قهوة؟',
    'المطار قريب، بصح مازال ما حانش وقت الطيارة!',
    'الملعب! نهار الديربي، ما تدوزش من هنا!',
    'باب الواد! يا سلام على ريحة السردين!',
    'بالشوية، هاذ الطريق كامل دورانات!',
    'الرويبة؟ وقيلا فوتنا الطريق تاع الدار!',
    'الجاية قريبة ·',
    'الفلاشر'
  ]) assert.ok(values.includes(phrase), phrase);
  assert.ok(!Object.values(catalog.references).some(refs => refs.includes('game/features/ui.mjs')));
  assert.ok(!Object.values(catalog.references).some(refs => refs.includes('game/features/hud-editor.mjs')));
});


test('French catalog translates the main Arabic driving controls and result actions', () => {
  const fr = JSON.parse(fs.readFileSync(path.join(root, 'game/texts/fr.json'), 'utf8'));
  assert.equal(fr.locale, 'fr');
  assert.equal(translateText('فراني', fr.texts), 'Freiner');
  assert.equal(translateText('عطيها', fr.texts), 'Accélérer');
  assert.equal(translateText('يلا نسوقو', fr.texts), 'Conduire');
  assert.equal(translateText('الكراج', fr.texts), 'Garage');
  assert.equal(translateText('تحدّى صاحبك', fr.texts), 'Défie un ami');
});

test('both locales preserve source keys and are available to the runtime', () => {
  const fr = JSON.parse(fs.readFileSync(path.join(root, 'game/texts/fr.json'), 'utf8'));
  assert.ok(Object.keys(fr.texts).length >= 80);
  assert.ok(fr.references['فراني']?.length);
  const runtime = fs.readFileSync(path.join(root, 'game/features/text-runtime.mjs'), 'utf8');
  const loader = fs.readFileSync(path.join(root, 'game/features/text-loader.mjs'), 'utf8');
  assert.ok(runtime.includes('function setLocale(locale)'));
  assert.ok(runtime.includes('sourceNodes'));
  assert.ok(loader.includes("loadCatalog('fr')"));
  assert.ok(loader.includes("localStorage.getItem('tekhyat.locale')"));
});

test('intro copy contains an accessible skip button and faster typing interval', () => {
  const bundle = fs.readFileSync(path.join(root, 'game/assets/index-BKADp_PW.js'), 'utf8');
  assert.ok(bundle.includes('opening-skip'));
  assert.ok(bundle.includes('Passer l’introduction'));
  assert.ok(bundle.includes('/.014'));
  assert.ok(bundle.includes('Bienvenue dans نطيرو.'));
});


test('French catalog references each original source phrase', () => {
  const fr = JSON.parse(fs.readFileSync(path.join(root, 'game/texts/fr.json'), 'utf8'));
  for (const [phrase, references] of Object.entries(fr.references)) {
    assert.ok(references.some(reference => fs.readFileSync(path.join(root, reference), 'utf8').includes(phrase)), phrase);
  }
});

test('new intro skip label replaces the obsolete skip prompt', () => {
  assert.ok(catalog.texts['تخطي المقدمة']);
  assert.ok(!Object.prototype.hasOwnProperty.call(catalog.texts, 'أي زر باش تفوت'));
});


test('every Arabic source phrase has a French value without Arabic-script leakage', () => {
  const fr = JSON.parse(fs.readFileSync(path.join(root, 'game/texts/fr.json'), 'utf8'));
  const arabicScript = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
  for (const key of Object.keys(catalog.texts)) {
    if (!arabicScript.test(key)) continue;
    assert.ok(Object.prototype.hasOwnProperty.call(fr.texts, key), `missing French translation: ${key}`);
    assert.doesNotMatch(String(fr.texts[key]).replaceAll('نطيرو', ''), arabicScript, `Arabic characters remain in French value: ${key}`);
  }
});

test('French fallback localizes common dialogue and transliterates unknown Arabic labels', () => {
  assert.equal(translateText('الصابلات! نحبسو على كريمة؟', {}, 'fr'), 'Les Sablettes ! On s’arrête prendre une glace ?');
  assert.equal(translateText('باب الزوار', {}, 'fr'), 'Bab Ezzouar');
  assert.doesNotMatch(transliterateArabic('عين طاية'), /[\u0600-\u06FF]/);
  assert.doesNotMatch(translateText('عين طاية', {}, 'fr'), /[\u0600-\u06FF]/);
  assert.equal(translateText('  عين طاية  ', {}, 'fr'), '  ' + transliterateArabic('عين طاية') + '  ');
});

test('language and optional touch controls are configured from the original Settings panel', () => {
  const language = fs.readFileSync(path.join(root, 'game/features/language.mjs'), 'utf8');
  const arrows = fs.readFileSync(path.join(root, 'game/features/touch-arrows.mjs'), 'utf8');
  const mobileCss = fs.readFileSync(path.join(root, 'game/features/mobile-controls.css'), 'utf8');
  assert.ok(language.includes('tekh-language-setting'));
  assert.ok(language.includes('tekh-steering-mode-setting'));
  assert.ok(language.includes('applySteeringMode'));
  assert.ok(language.includes("document.getElementById('tekh-arrows-setting')?.remove()"));
  assert.ok(language.includes("document.getElementById('tekh-wheel-setting')?.remove()"));
  assert.ok(!language.includes('n11-language-toggle'));
  assert.ok(arrows.includes('setEnabled(enabled)'));
  assert.ok(mobileCss.includes('data-steering-mode="arrows"'));
  assert.ok(mobileCss.includes('data-steering-mode="wheel"'));
  assert.ok(mobileCss.includes('width:clamp(64px,20vw,86px)'));
});

test('text catalog startup runs asynchronously after the main game bundle', () => {
  const html = fs.readFileSync(path.join(root, 'game/index.html'), 'utf8');
  const loader = fs.readFileSync(path.join(root, 'game/features/text-loader.mjs'), 'utf8');
  assert.ok(html.indexOf('./assets/index-BKADp_PW.js') < html.indexOf('./features/text-loader.mjs'));
  assert.ok(!loader.includes('await loadCatalog') || loader.includes('const textCatalogReady = (async () =>'));
});


test('Arabic map labels use the Arabic names supplied by both map datasets', () => {
  const mapNames = new Map();
  for (const relativePath of ['game/map/algiers.json', 'game/map/oran.json']) {
    const map = JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8'));
    for (const place of map.places || []) {
      const arabicName = place[3];
      const sourceName = place[4];
      if (!arabicName || !sourceName) continue;
      const labels = mapNames.get(sourceName) || new Set();
      labels.add(arabicName);
      mapNames.set(sourceName, labels);
    }
  }
  for (const [sourceName, labels] of mapNames) {
    assert.ok(labels.has(catalog.texts[sourceName]), `Arabic map label missing: ${sourceName}`);
  }
});

test('Arabic driving UI includes localized labels and prompts', () => {
  assert.equal(catalog.texts['Droit sur la route (Entrée)'], 'القيادة للأمام (Enter)');
  assert.equal(catalog.texts['Échap pour revenir'], 'اضغط Esc للعودة');
  assert.equal(catalog.texts['Copier le défi'], 'نسخ التحدي');
  assert.equal(catalog.texts['Même route, mêmes voitures, contre ton fantôme'], 'نفس الطريق ونفس السيارات في مواجهة مسارك السابق');
  assert.equal(catalog.texts['Vertical, prêt pour une story. Rien n’est envoyé.'], 'عمودي وجاهز للنشر في القصة. لن يتم إرسال أي شيء.');
});


test('the complete game identity is exactly نطيرو', () => {
  const html = fs.readFileSync(path.join(root, 'game/index.html'), 'utf8');
  const bundle = fs.readFileSync(path.join(root, 'game/assets/index-BKADp_PW.js'), 'utf8');
  assert.ok(html.includes('<title>نطيرو</title>'));
  assert.ok(bundle.includes('globalThis.__natiruWorldVersion=1'));
  assert.ok(bundle.includes('Bienvenue dans نطيرو.'));
  assert.ok(!bundle.includes('TEKHYAT N11'));
  assert.ok(!bundle.includes('تخياط N11'));
});

test('new Algerian car models are selectable in the showroom', () => {
  const bundle = fs.readFileSync(path.join(root, 'game/assets/index-BKADp_PW.js'), 'utf8');
  for (const id of ['taxi-sedan', 'van-compact']) {
    assert.ok(bundle.includes('id:"' + id + '"'), 'missing selectable Algerian vehicle: ' + id);
  }
  // These two models already existed in the original catalogue; they must not be appended twice.
  assert.ok(bundle.includes('id:`hatch-ace`'));
  assert.ok(bundle.includes('id:`hatch-milano`'));
  assert.equal(bundle.split('id:`hatch-ace`').length - 1, 1);
  assert.equal(bundle.split('id:`hatch-milano`').length - 1, 1);
});

test('Algerian city routes are connected and have multiple named waypoints', () => {
  const catalogRoutes = JSON.parse(fs.readFileSync(path.join(root, 'game/features/algerian-routes.json'), 'utf8')).routes;
  const bundle = fs.readFileSync(path.join(root, 'game/assets/index-BKADp_PW.js'), 'utf8');
  assert.equal(catalogRoutes.length, 10);
  for (const route of catalogRoutes) {
    assert.ok(route.places.length >= 6, 'route needs connected city waypoints: ' + route.id);
    assert.ok(bundle.includes(route.id), 'route missing from game: ' + route.id);
    assert.ok(bundle.includes(route.city), 'city map missing from game: ' + route.city);
  }
});

test('mobile steering controls fit side-by-side at the former wheel location', () => {
  const mobileCss = fs.readFileSync(path.join(root, 'game/features/mobile-controls.css'), 'utf8');
  assert.ok(mobileCss.includes('width:min(66vw,230px)'));
  assert.ok(mobileCss.includes('bottom:12px'));
  assert.ok(mobileCss.includes('width:clamp(64px,20vw,86px)'));
});


test('new inter-city route maps use an available source map and retain their own titles', () => {
  const routes = JSON.parse(fs.readFileSync(path.join(root, 'game/features/algerian-routes.json'), 'utf8')).routes;
  const bundle = fs.readFileSync(path.join(root, 'game/assets/index-BKADp_PW.js'), 'utf8');
  for (const route of routes) {
    assert.ok(['algiers', 'oran'].includes(route.mapCity), 'unsupported map source: ' + route.id);
    assert.ok(bundle.includes('mapCity:cfg.mapCity'));
  }
  assert.ok(bundle.includes('this.city.el.querySelector(`.chead b`).textContent=t.ar'));
  assert.ok(bundle.includes('this.cities.get(t.mapCity??t.city)'));
});

test('route rebuild refreshes embedded cities from the JSON catalog', () => {
  const patch = fs.readFileSync(path.join(root, 'scripts/patch-build.mjs'), 'utf8');
  assert.ok(patch.includes("routeStart = bundle.indexOf('const ntRoutes=')"));
  assert.ok(patch.includes("JSON.stringify(routeCatalog.routes)"));
  assert.ok(patch.includes('mapCity:cfg.mapCity'));
});
