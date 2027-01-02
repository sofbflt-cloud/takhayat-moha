import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = path.resolve(process.argv[2] || process.env.ALGIRAN_SOURCE || '');
if (!process.argv[2] && !process.env.ALGIRAN_SOURCE) throw new Error('Pass the extracted CARS ALGIRAN source directory.');
if (!fs.existsSync(sourceRoot)) throw new Error('Extracted source directory not found: ' + sourceRoot);
const read = (relative) => path.join(sourceRoot, relative);
const mkdir = (file) => fs.mkdirSync(path.dirname(file), { recursive: true });
const readGlb = (file) => {
  const buffer = fs.readFileSync(file);
  if (buffer.length < 20 || buffer.toString('ascii', 0, 4) !== 'glTF' || buffer.readUInt32LE(4) !== 2 || buffer.readUInt32LE(8) !== buffer.length) throw new Error('Invalid or truncated GLB container: ' + file);
  let offset = 12;
  const chunks = [];
  let document;
  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32LE(offset);
    const type = buffer.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (start + length > buffer.length) throw new Error('GLB chunk exceeds file length: ' + file);
    const data = buffer.subarray(start, start + length);
    chunks.push({ type, data });
    if (type === 0x4e4f534a) document = JSON.parse(data.toString('utf8').trim());
    offset = start + length;
  }
  if (!document || !Array.isArray(document.nodes) || !Array.isArray(document.scenes)) throw new Error('GLB JSON scene is missing: ' + file);
  const bin = chunks.find((chunk) => chunk.type === 0x004e4942);
  const binLength = document.buffers?.[0]?.byteLength ?? 0;
  if (binLength && (!bin || binLength > bin.data.length)) throw new Error('GLB binary buffer is incomplete: ' + file);
  for (const view of document.bufferViews || []) {
    if ((view.buffer ?? 0) !== 0) continue;
    if ((view.byteOffset || 0) + view.byteLength > binLength) throw new Error('GLB bufferView exceeds declared buffer: ' + file);
  }
  return { buffer, chunks, document };
};
const writeGlb = (destination, parsed, scale = 1, rename = {}) => {
  const doc = parsed.document;
  for (const node of doc.nodes) if (node.name && rename[node.name]) node.name = rename[node.name];
  if (scale !== 1) {
    for (const scene of doc.scenes) {
      const roots = [...(scene.nodes || [])];
      const wrapper = doc.nodes.length;
      doc.nodes.push({ name: 'NatiruImportedScaleRoot', scale: [scale, scale, scale], children: roots });
      scene.nodes = [wrapper];
    }
  }
  const json = Buffer.from(JSON.stringify(doc), 'utf8');
  const jsonPad = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 0x20)]);
  const chunks = parsed.chunks.map((chunk) => chunk.type === 0x4e4f534a ? { type: chunk.type, data: jsonPad } : chunk);
  const total = 12 + chunks.reduce((sum, chunk) => sum + 8 + chunk.data.length, 0);
  const header = Buffer.alloc(12);
  header.write('glTF', 0, 'ascii');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(total, 8);
  const output = [header];
  for (const chunk of chunks) {
    const chunkHeader = Buffer.alloc(8);
    chunkHeader.writeUInt32LE(chunk.data.length, 0);
    chunkHeader.writeUInt32LE(chunk.type, 4);
    output.push(chunkHeader, chunk.data);
  }
  mkdir(destination);
  fs.writeFileSync(destination, Buffer.concat(output));
  const wheelNames = new Set(readGlb(destination).document.nodes.map((node) => node.name));
  for (const name of ['wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR']) if (!wheelNames.has(name)) throw new Error(destination + ' missing runtime wheel pivot ' + name);
};
const copyValid = (source, destination) => {
  const parsed = readGlb(source);
  mkdir(destination);
  fs.copyFileSync(source, destination);
  return { bytes: parsed.buffer.length };
};

const active = [
  { id: 'police-sprinter', source: 'algerian-police-car__extracted/source/Sprinter_Police_DZ.glb', target: 'game/models/cars/police-sprinter.glb', scale: 1, category: 'police', name: 'Mercedes-Benz Sprinter Police DZ', rename: { Wheel_FL: 'wheel_FL', Wheel_FR: 'wheel_FR', Wheel_RL: 'wheel_RL', Wheel_RR: 'wheel_RR' } },
  { id: 'bri-armored', source: 'bri-algerian__extracted/source/BRI algerian .glb', target: 'game/models/cars/bri-armored.glb', scale: 0.4, category: 'police', name: 'BRI Algerian armoured vehicle', rename: { 'Wheel_dirt.002': 'wheel_FL', 'Wheel_dirt.003': 'wheel_FR', 'Wheel_dirt.001': 'wheel_RL', 'Wheel_dirt.004': 'wheel_RR' } },
  { id: 'civil-protection', source: 'mercedes-benz-g-class-algerian__extracted/source/PROTECTION CIVILE fire1.glb', target: 'game/models/cars/civil-protection.glb', scale: 0.25, category: 'civil-protection', name: 'Protection Civile 4x4', rename: { Object_70: 'wheel_FL', Object_75: 'wheel_FR', Object_63: 'wheel_RL', Object_79: 'wheel_RR' } },
  { id: 'mercedes-zetros', source: 'mercedes-benz-zetros__extracted/source/untitled2.glb', target: 'game/models/cars/mercedes-zetros.glb', scale: 0.45, category: 'truck', name: 'Mercedes-Benz Zetros', rename: { 'car_truck_zetros_wheelFL_pivot_details_wheelFL_pivot_detail': 'wheel_FL', 'car_truck_zetros_wheelFR_details_wheelFR_details_None': 'wheel_FR', 'car_truck_zetros_wheelBL_details_wheelBL_details_None': 'wheel_RL', 'car_truck_zetros_wheelBR_pivot_details_wheelBR_pivot_details_No': 'wheel_RR' } },
  { id: 'police-suv', source: 'police-algerian-2__extracted/source/untitled1.glb', target: 'game/models/cars/police-suv.glb', scale: 0.12, category: 'police', name: 'Algerian Police SUV', rename: { wfl_tirel_0: 'wheel_FL', wfr_tirel_0: 'wheel_FR', wrl_tirel_0: 'wheel_RL', wrr_tirel_0: 'wheel_RR' } }
];
const library = [
  { id: 'gendarmerie-suv', source: 'algerian-national-gendarmerie__extracted/source/untitled.glb', name: 'Algerian National Gendarmerie vehicle', reason: 'No separate wheel pivot nodes; not registered as drivable traffic.' },
  { id: 'naftal-gas-truck', source: 'gas-truck-algeria__extracted/source/TRUCK GAS 1.glb', name: 'Naftal gas truck', reason: 'No compatible four-wheel pivot rig; retained in the source asset library.' },
  { id: 'nissan-patrol-y61', source: 'nissan-patrol-y61__extracted/source/untitled2.glb', name: 'Nissan Patrol Y61 Algeria', reason: 'No separate wheel pivot nodes; not registered as drivable traffic.' },
  { id: 'renault-heavy-truck', source: 'renault-truck__extracted/source/Renault1.glb', name: 'Renault heavy truck', reason: 'No compatible wheel pivot rig; retained in the source asset library.' },
  { id: 'skoda-rapid-dz', source: 'skoda-rapid-spaceback-algeria__extracted/source/untitled2.glb', name: 'Skoda Rapid Spaceback Algeria', reason: 'Wheel layout needs manual rig validation before driving integration.' },
  { id: 'toyota-utility-dz', source: 'toyota-algerian__extracted/source/TOYOTA .glb', name: 'Toyota Algerian utility vehicle', reason: 'Wheel layout and source scale need manual validation before driving integration.' }
];
const cities = [
  { id: 'algiers-center', source: 'batiments-3d-centre-alger.glb', name: 'Algiers city-centre buildings' },
  { id: 'bejaia-center', source: 'batiments-3d-centre-bejaia.glb', name: 'Bejaia city-centre buildings' },
  { id: 'constantine-center', source: 'batiments-3d-centre-constantine.glb', name: 'Constantine city-centre buildings' },
  { id: 'oran-center', source: 'batiments-3d-centre-oran.glb', name: 'Oran city-centre buildings' }
];

const activeRecords = [];
for (const item of active) {
  const parsed = readGlb(read(item.source));
  const destination = path.join(root, item.target);
  writeGlb(destination, parsed, item.scale, item.rename);
  activeRecords.push({ ...item, bytes: fs.statSync(destination).size, runtime: 'drivable-player-and-traffic', license: 'not-provided-in-source-archive' });
}
const libraryRecords = [];
for (const item of library) {
  const destination = path.join(root, 'assets/algerian-pack/vehicles', item.id + '.glb');
  const result = copyValid(read(item.source), destination);
  libraryRecords.push({ ...item, target: path.relative(root, destination).replaceAll(path.sep, '/'), bytes: result.bytes, runtime: 'asset-library-only', license: 'not-provided-in-source-archive' });
}
const cityRecords = [];
for (const item of cities) {
  const destination = path.join(root, 'game/models/cities', item.id + '.glb');
  const result = copyValid(read(item.source), destination);
  cityRecords.push({ ...item, target: path.relative(root, destination).replaceAll(path.sep, '/'), bytes: result.bytes, runtime: 'catalogued-city-model; geospatial alignment required before auto-mount', license: 'not-provided-in-source-archive' });
}
const annabaDestination = path.join(root, 'assets/algerian-pack/cities/annaba-reference.glb');
const annaba = copyValid(read('annaba-terraprinter.com.glb'), annabaDestination);

const dynaSource = read('toyota-dyna-box__extracted/source/toyota dyna box algerian.blend');
const dynaBuffer = fs.readFileSync(dynaSource);
if (dynaBuffer.toString('ascii', 0, 7) !== 'BLENDER') throw new Error('Toyota Dyna Box Blender source header is invalid.');
const dynaDestination = path.join(root, 'assets/algerian-pack/source-models/toyota-dyna-box.blend');
mkdir(dynaDestination);
fs.copyFileSync(dynaSource, dynaDestination);
const sourceModels = [{ name: 'Toyota Dyna Box Algeria', target: 'assets/algerian-pack/source-models/toyota-dyna-box.blend', bytes: dynaBuffer.length, format: 'Blender source', runtime: 'source-only; export and wheel-rig conversion required' }];
const rejected = [
  { source: 'algerian-ambulance__extracted/source/ALGERIAN AMBULANCE 4.glb', reason: 'Truncated GLB; declared file length exceeds extracted data and bufferViews reference missing bytes.' },
  { source: 'toyota-bus-algerian (1)__extracted/source/TOYOTA BUS ALGERIAN .glb', reason: 'Truncated GLB; declared file length exceeds extracted data.' },
  { source: 'van-hool-a500-algerian-bus__extracted/source/van hool a500 algerian .glb', reason: 'Truncated GLB; declared file length exceeds extracted data.' },
  { source: 'annaba-terraprinter.com.glb', reason: 'Reference-only asset: measured geometry bounds are approximately 0.2m × 0.01m × 0.2m, not a city map.' },
  { source: 'peugeot-j5-algerian__extracted/source/j11 peugeot algerie .blend', reason: 'Nested ZIP member failed CRC verification and was excluded from the integrity-safe extraction.' }
];

const carsManifestPath = path.join(root, 'game/models/cars/manifest.json');
const carsManifest = JSON.parse(fs.readFileSync(carsManifestPath, 'utf8'));
carsManifest.cars ||= [];
for (const item of active) if (!carsManifest.cars.some((entry) => entry.id === item.id)) {
  carsManifest.cars.push({ id: item.id, file: item.id + '.glb', car: item.name, category: item.category, source: 'CARS-AND-CITIS user-supplied archive', author: 'not provided', license: 'not provided', commercialUse: 'unverified', notes: 'Wheel pivots normalized and root scale applied for Natiru runtime.' });
}
fs.writeFileSync(carsManifestPath, JSON.stringify(carsManifest, null, 2) + '\n');

const trafficManifestPath = path.join(root, 'game/models/traffic/manifest.json');
const trafficManifest = JSON.parse(fs.readFileSync(trafficManifestPath, 'utf8'));
trafficManifest.cars ||= [];
for (const item of active) if (!trafficManifest.cars.some((entry) => entry.id === item.id)) {
  trafficManifest.cars.push({ id: item.id, file: '../cars/' + item.id + '.glb', car: item.name, category: item.category, source: 'CARS-AND-CITIS user-supplied archive', author: 'not provided', license: 'not provided', commercialUse: 'unverified', runtimeRig: 'wheel_FL/wheel_FR/wheel_RL/wheel_RR' });
}
fs.writeFileSync(trafficManifestPath, JSON.stringify(trafficManifest, null, 2) + '\n');

const cityManifest = { version: 1, units: 'source GLB coordinates; do not auto-mount without geospatial alignment', cities: cityRecords };
mkdir(path.join(root, 'game/models/cities/manifest.json'));
fs.writeFileSync(path.join(root, 'game/models/cities/manifest.json'), JSON.stringify(cityManifest, null, 2) + '\n');

const packManifest = {
  version: 1,
  sourceRepository: 'https://github.com/sofbflt-cloud/CARS-AND-CITIS',
  activeVehicles: activeRecords,
  unriggedVehicleLibrary: libraryRecords,
  cityModels: cityRecords,
  annabaReference: { target: 'assets/algerian-pack/cities/annaba-reference.glb', bytes: annaba.bytes, runtime: 'reference-only; not a full city model' },
  sourceModels,
  rejected,
  audioAssetsFound: 0,
  licensing: 'The source archive contained no LICENSE, attribution, author, or commercial-use records. Verify rights and add credits before public commercial distribution.'
};
mkdir(path.join(root, 'assets/algerian-pack/manifest.json'));
fs.writeFileSync(path.join(root, 'assets/algerian-pack/manifest.json'), JSON.stringify(packManifest, null, 2) + '\n');

const doc = [
  '# Algerian asset import',
  '',
  'Source: https://github.com/sofbflt-cloud/CARS-AND-CITIS.',
  '',
  '## Runtime-integrated vehicles',
  ...activeRecords.map((item) => '- **' + item.name + '** (' + item.id + ') — registered as a selectable player vehicle and traffic model; four wheel pivots normalized.'),
  '',
  '## City models',
  ...cityRecords.map((item) => '- **' + item.name + '** — packaged under ' + item.target + '.'),
  '',
  'The four city-centre GLBs are catalogued but are not automatically mounted into the driving world: their local coordinate origins have not been aligned to the game road/map coordinate system. Mounting them without that alignment could place buildings over roads or outside the playable area.',
  '',
  '## Additional vehicle assets',
  ...libraryRecords.map((item) => '- **' + item.name + '** — retained under ' + item.target + '; ' + item.reason),
  '',
  '## Additional source models',
  ...sourceModels.map((item) => '- **' + item.name + '** — retained under ' + item.target + '; conversion and wheel-rig work remain before runtime use.'),
  '',
  '## Integrity exclusions',
  ...rejected.map((item) => '- ' + item.source + ' — ' + item.reason),
  '',
  'The source archive contained no siren or other audio files. The game existing synthesized engine and siren systems remain in use.',
  '',
  '## Licensing',
  '',
  'The archive contained no license, creator, or attribution records. The importer records this explicitly as unverified; confirm usage rights and add creator credits before distributing the imported models commercially.',
  '',
  'The import process concatenates the 33 numbered source parts into one ZIP, extracts nested archives with per-file CRC checks, rejects truncated GLBs, and normalizes wheel pivots and scale only for runtime-ready models.'
].join('\n');
mkdir(path.join(root, 'docs/ALGERIAN_ASSET_IMPORT.md'));
fs.writeFileSync(path.join(root, 'docs/ALGERIAN_ASSET_IMPORT.md'), doc + '\n');

console.log(JSON.stringify({ activeVehicles: activeRecords.length, libraryVehicles: libraryRecords.length, cityModels: cityRecords.length, annabaReferenceBytes: annaba.bytes, rejected: rejected.length }, null, 2));
