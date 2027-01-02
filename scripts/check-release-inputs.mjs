import fs from 'node:fs';
import path from 'node:path';

const required = [
  'main.cjs',
  'preload.cjs',
  'icon.ico',
  'game/index.html',
  'game/assets/index-BKADp_PW.js',
  'game/assets/index-DsxnDef8.css',
  'game/map/algiers.bin',
  'game/map/algiers.json',
  'game/models/cars',
  'game/features/boot.mjs',
  'game/features/text-loader.mjs',
  'game/features/text-runtime.mjs',
  'game/features/language.mjs',
  'game/features/algerian-routes.json',
  'game/texts/ar.json',
  'game/texts/fr.json',
  'scripts/patch-build.mjs',
  'scripts/verify-build.mjs'
];

const missing = required.filter((entry) => !fs.existsSync(path.resolve(entry)));
if (missing.length) {
  console.error('Release preflight failed. Missing project inputs:');
  for (const item of missing) console.error(` - ${item}`);
  process.exitCode = 1;
} else {
  console.log(`Release preflight passed (${required.length} required paths).`);
}
