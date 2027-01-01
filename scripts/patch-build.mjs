import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const htmlPath = path.join(root, 'game', 'index.html');
const mainPath = path.join(root, 'main.cjs');
const html = fs.readFileSync(htmlPath, 'utf8');
const bundleMatch = html.match(/src=["']\.\/assets\/(index-[^"']+\.js)["']/);
if (!bundleMatch) throw new Error('Expected one Vite index bundle reference in game/index.html');
const bundlePath = path.join(root, 'game', 'assets', bundleMatch[1]);
let bundle = fs.readFileSync(bundlePath, 'utf8');
const before = 'this.abs+=(+(M>1&&b>3)-this.abs)*s(M>1?30:12),';
const after = 'this.abs+=((this.absEnabled!==false&&M>1&&b>3?1:0)-this.abs)*s(M>1?30:12),';
const beforeCount = bundle.split(before).length - 1;
const afterCount = bundle.split(after).length - 1;
if (beforeCount === 1 && afterCount === 0) {
  bundle = bundle.replace(before, after);
  fs.writeFileSync(bundlePath, bundle);
} else if (beforeCount === 0 && afterCount === 1) {
  // Already patched: safe to run again.
} else {
  throw new Error(`ABS patch guard failed: original=${beforeCount}, patched=${afterCount}. No changes made.`);
}

let nextHtml = fs.readFileSync(htmlPath, 'utf8');
const featureScript = '<script type="module" src="./features/boot.mjs"></script>';
if (!nextHtml.includes(featureScript)) {
  const scriptPattern = new RegExp(`(<script[^>]+src=["']\\.\\/assets\\/${bundleMatch[1].replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')}["'][^>]*><\\/script>)`);
  if (!scriptPattern.test(nextHtml)) throw new Error('Could not find the unique bundle script to anchor feature loader');
  nextHtml = nextHtml.replace(scriptPattern, `$1\n  ${featureScript}`);
  fs.writeFileSync(htmlPath, nextHtml);
}

let main = fs.readFileSync(mainPath, 'utf8');
if (!main.includes("'.mjs': 'text/javascript; charset=utf-8'")) {
  const jsMime = "'.js': 'text/javascript; charset=utf-8',";
  if ((main.match(/'\.js': 'text\/javascript; charset=utf-8',/g) || []).length !== 1) throw new Error('Could not find a unique JS MIME type entry');
  main = main.replace(jsMime, `${jsMime} '.mjs': 'text/javascript; charset=utf-8',`);
  fs.writeFileSync(mainPath, main);
}

console.log(`TEKHYAT build integration verified: ${bundleMatch[1]} (idempotent)`);
