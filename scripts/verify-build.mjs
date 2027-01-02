import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');
const html = read('game/index.html');
const main = read('main.cjs');
const boot = read('game/features/boot.mjs');
const controls = read('game/features/controls.mjs');
const bundleName = html.match(/src=["']\.\/assets\/(index-[^"']+\.js)["']/)?.[1];
if (!bundleName) throw new Error('Game bundle reference is missing');
const bundle = read(`game/assets/${bundleName}`);
const checks = [
  ['feature bootstrap referenced once', html.split('./features/boot.mjs').length - 1 === 1],
  ['Windows app launches directly without an activation page', main.includes('show(HOME)') && !main.includes('activation.cjs') && !main.includes('gate.html')],
  ['legacy activation source and screen removed', !fs.existsSync(path.join(root, 'activation.cjs')) && !fs.existsSync(path.join(root, 'shell/gate.html'))],
  ['custom settings and HUD overlays are removed', !boot.includes('FeatureUI') && !boot.includes('HudEditor') && !fs.existsSync(path.join(root, 'game/features/ui.mjs')) && !fs.existsSync(path.join(root, 'game/features/hud-editor.mjs'))],
  ['touch arrows, keyboard arrows and original wheel share steering input', boot.includes('TouchArrows') && controls.includes('touch.steerArrows') && controls.includes("ArrowLeft") && controls.includes("ArrowRight") && fs.existsSync(path.join(root, 'game/features/mobile-controls.css')) && html.includes('./features/mobile-controls.css')],
  ['Arabic and French catalogs and live locale switching are installed', fs.existsSync(path.join(root, 'game/texts/ar.json')) && fs.existsSync(path.join(root, 'game/texts/fr.json')) && fs.existsSync(path.join(root, 'game/features/language.mjs')) && html.includes('./features/language.mjs') && read('game/features/text-runtime.mjs').includes('setLocale(locale)')],
  ['intro has a visible skip button and faster typewriter timing', bundle.includes('opening-skip') && bundle.includes('Passer l’introduction') && bundle.includes('/.014') && bundle.includes('Bienvenue dans TEKHYAT N11.')],
  ['result actions use a responsive grid and driving controls have refreshed styling', read('game/assets/index-DsxnDef8.css').includes('.phone #crash .row + .row') && read('game/assets/index-DsxnDef8.css').includes('.phone .ped') && read('game/assets/index-DsxnDef8.css').includes('.opening .opening-skip')],
  ['external text loader is non-blocking and runs after the game bundle', html.indexOf('./assets/' + bundleName) >= 0 && html.indexOf('./assets/' + bundleName) < html.indexOf('./features/text-loader.mjs') && html.indexOf('./features/text-loader.mjs') < html.indexOf('./features/boot.mjs') && read('game/features/text-loader.mjs').includes('const textCatalogReady = (async () =>')],
  ['external editable text catalog and runtime loader exist', fs.existsSync(path.join(root, 'game/texts/ar.json')) && fs.existsSync(path.join(root, 'game/features/text-runtime.mjs'))],
  ['text catalog keys have original-file references', (() => { const catalog = JSON.parse(read('game/texts/ar.json')); return Object.keys(catalog.texts || {}).length > 0 && Object.keys(catalog.texts).every((key) => Array.isArray(catalog.references?.[key]) && catalog.references[key].length > 0); })()],
  ['ES module MIME type registered', main.includes("'.mjs': 'text/javascript; charset=utf-8'")],
  ['ABS guard applied once', bundle.split('this.absEnabled!==false&&M>1&&b>3').length - 1 === 1],
  ['ABS original expression absent', !bundle.includes('this.abs+=(+(M>1&&b>3)-this.abs)*s(M>1?30:12),')],
  ['all feature modules present', ['boot.mjs','core.mjs','controls.mjs','touch-arrows.mjs','mobile-controls.css','vehicle-systems.mjs','road-systems.mjs','road-events.json','text-loader.mjs','text-runtime.mjs'].every((name) => fs.existsSync(path.join(root, 'game/features', name)))],
  ['unit tests present', fs.existsSync(path.join(root, 'test/features')) && fs.readdirSync(path.join(root, 'test/features')).filter((name) => name.endsWith('.test.mjs')).length >= 4],
];
for (const [label, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
if (checks.some(([, ok]) => !ok)) process.exitCode = 1;
