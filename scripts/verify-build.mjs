import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');
const html = read('game/index.html');
const main = read('main.cjs');
const bundleName = html.match(/src=["']\.\/assets\/(index-[^"']+\.js)["']/)?.[1];
if (!bundleName) throw new Error('Game bundle reference is missing');
const bundle = read(`game/assets/${bundleName}`);
const checks = [
  ['feature bootstrap referenced once', html.split('./features/boot.mjs').length - 1 === 1],
  ['ES module MIME type registered', main.includes("'.mjs': 'text/javascript; charset=utf-8'")],
  ['ABS guard applied once', bundle.split('this.absEnabled!==false&&M>1&&b>3').length - 1 === 1],
  ['ABS original expression absent', !bundle.includes('this.abs+=(+(M>1&&b>3)-this.abs)*s(M>1?30:12),')],
  ['all feature modules present', ['boot.mjs','core.mjs','controls.mjs','vehicle-systems.mjs','road-systems.mjs','hud-editor.mjs','ui.mjs','road-events.json'].every((name) => fs.existsSync(path.join(root, 'game/features', name)))],
  ['unit tests present', fs.existsSync(path.join(root, 'test/features')) && fs.readdirSync(path.join(root, 'test/features')).filter((name) => name.endsWith('.test.mjs')).length >= 4],
];
for (const [label, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
if (checks.some(([, ok]) => !ok)) process.exitCode = 1;
