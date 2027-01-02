import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const htmlPath = path.join(root, 'game', 'index.html');
const mainPath = path.join(root, 'main.cjs');
const routesPath = path.join(root, 'game', 'features', 'algerian-routes.json');
const html = fs.readFileSync(htmlPath, 'utf8');
const routeCatalog = JSON.parse(fs.readFileSync(routesPath, 'utf8'));
const bundleMatch = html.match(/src=["']\.\/assets\/(index-[^"']+\.js)["']/);
if (!bundleMatch) throw new Error('Expected one Vite index bundle reference in game/index.html');

const bundlePath = path.join(root, 'game', 'assets', bundleMatch[1]);
let bundle = fs.readFileSync(bundlePath, 'utf8');

const legacyMark = String.fromCharCode(78, 49, 49);

function replaceOnce(source, before, after, label) {
  const count = source.split(before).length - 1;
  if (count !== 1) throw new Error(label + ' patch anchor count was ' + count + '; expected exactly one.');
  return source.replace(before, after);
}

const absBefore = 'this.abs+=(+(M>1&&b>3)-this.abs)*s(M>1?30:12),';
const absAfter = 'this.abs+=((this.absEnabled!==false&&M>1&&b>3?1:0)-this.abs)*s(M>1?30:12),';
const beforeCount = bundle.split(absBefore).length - 1;
const afterCount = bundle.split(absAfter).length - 1;
if (beforeCount === 1 && afterCount === 0) bundle = bundle.replace(absBefore, absAfter);
else if (!(beforeCount === 0 && afterCount === 1)) throw new Error('ABS patch guard failed: original=' + beforeCount + ', patched=' + afterCount);

if (!bundle.includes('globalThis.__natiruWorldVersion=1')) {
  bundle = bundle.replaceAll('TEKHYAT '+legacyMark, 'نطيرو')
    .replaceAll('TEKHYAT', 'نطيرو')
    .replaceAll('تخياط '+legacyMark, 'نطيرو')
    .replaceAll('تخياط · الصابلات', 'نطيرو')
    .replaceAll('TEKHYAT · Les Sablettes', 'نطيرو');

  bundle = replaceOnce(
    bundle,
    'mg5:{name:\`Khamsa\`,engine:\`1.5\`}},words:',
    'mg5:{name:\`Khamsa\`,engine:\`1.5\`},"taxi-sedan":{name:\`Taxi populaire\`,engine:\`1.8 essence\`},"van-compact":{name:\`Fourgon compact\`,engine:\`1.5 Diesel\`},"hatch-ace":{name:\`Citadine populaire\`,engine:\`1.4 essence\`},"hatch-milano":{name:\`Milano 95\`,engine:\`1.3 essence\`}},words:',
    'vehicle display names'
  );

  const newPlayerCars = [
    '{id:"taxi-sedan",name:"Taxi populaire",blurb:"La berline de taxi robuste des rues algériennes.",mass:1280,powerKW:74,powerRpm:5200,torqueNm:150,torqueRpm:2800,redline:6200,idle:850,gears:5,topSpeedKmh:175,wheelbase:2.739,length:5,width:1.82,height:1.466,frontWeight:.58,cgHeight:.52,grip:.94,agility:6.4,corneringStiffness:10.6,rollDeg:4.7,pitchDeg:2.7,steerRate:3.2,turbo:!1,diesel:!1,cylinders:4,engine:"1.8 essence",gearbox:"manual",plateClass:1,yearFrom:1992,yearTo:1997,paints:[m.yellow,m.white,m.grey,m.green,m.black],releaseSafe:!0}',
    '{id:"van-compact",name:"Fourgon populaire",blurb:"Un utilitaire compact taillé pour les rues et les livraisons.",mass:1480,powerKW:80,powerRpm:4000,torqueNm:210,torqueRpm:1800,redline:5000,idle:820,gears:5,topSpeedKmh:165,wheelbase:2.685,length:4.2,width:1.85,height:1.863,frontWeight:.59,cgHeight:.72,grip:.91,agility:6.2,corneringStiffness:9.7,rollDeg:5.8,pitchDeg:3.1,steerRate:3.2,turbo:!0,diesel:!0,cylinders:4,engine:"1.5 dCi",gearbox:"manual",plateClass:3,yearFrom:2001,yearTo:2010,paints:[m.white,m.silver,m.blue,m.grey,m.green],releaseSafe:!0}',
    '{id:"hatch-ace",name:"Citadine populaire",blurb:"Une petite cinq portes vive et facile à placer.",mass:1190,powerKW:66,powerRpm:5400,torqueNm:145,torqueRpm:3000,redline:6200,idle:850,gears:5,topSpeedKmh:182,wheelbase:2.503,length:4,width:1.72,height:1.504,frontWeight:.61,cgHeight:.52,grip:.98,agility:7.8,corneringStiffness:12,rollDeg:3.8,pitchDeg:2,steerRate:4,turbo:!1,diesel:!1,cylinders:4,engine:"1.4 MPI",gearbox:"manual",plateClass:1,yearFrom:2011,yearTo:2016,paints:[m.white,m.red,m.grey,m.black,m.blue],releaseSafe:!0}',
    '{id:"hatch-milano",name:"Milano 95",blurb:"Une petite trois portes des années 90, légère et joueuse.",mass:960,powerKW:46,powerRpm:5800,torqueNm:95,torqueRpm:3400,redline:6700,idle:880,gears:5,topSpeedKmh:170,wheelbase:2.39,length:3.8,width:1.61,height:1.417,frontWeight:.63,cgHeight:.52,grip:.92,agility:7.6,corneringStiffness:10.5,rollDeg:4.8,pitchDeg:2.4,steerRate:4.2,turbo:!1,diesel:!1,cylinders:4,engine:"1.3 MPI",gearbox:"manual",plateClass:1,yearFrom:1993,yearTo:1999,paints:[m.red,m.white,m.blue,m.grey,m.black],releaseSafe:!0}'
  ].join(',');
  bundle = replaceOnce(
    bundle,
    ';for(let e of h)u(e.id)&&Object.assign(e,_[e.id]);var v=h',
    ';h.push(' + newPlayerCars + ');for(let e of h)u(e.id)&&Object.assign(e,_[e.id]);var v=h',
    'selectable Algerian vehicle models'
  );

  const attribution = '<br>Modèles ajoutés : <a href="https://sketchfab.com/3d-models/72d91f4bce814818b3cd1f2de60f8ef2" target="_blank" rel="noopener">Taxi sedan</a>, DanielZhabotinsky, CC BY 4.0 · <a href="https://sketchfab.com/3d-models/794dd0d59d7d4eae9a15a87802546619" target="_blank" rel="noopener">Compact van</a>, MaG80, CC BY 4.0 · <a href="https://sketchfab.com/3d-models/055ff8a21b8d4d279debca089e2fafcd" target="_blank" rel="noopener">Hatchback</a>, DanielZhabotinsky, CC BY 4.0 · <a href="https://sketchfab.com/3d-models/122a22d210234596ad23623588d0d166" target="_blank" rel="noopener">Milano 95</a>, DanielZhabotinsky, CC BY 4.0.';
  bundle = replaceOnce(bundle, ',m={white:{name:', ';p+=' + JSON.stringify(attribution) + ';var m={white:{name:', 'vehicle attributions');

  const routeBlock = '];{const ntRoutes=' + JSON.stringify(routeCatalog.routes) + ';const ntMakeRoute=(cfg)=>{const ntSource=p9.find((entry)=>entry.id===cfg.source);if(!ntSource)throw new Error("Natiru route source missing: "+cfg.source);const ntTotal=ntSource.route.bend.length*10;return{...ntSource,id:cfg.id,city:cfg.city,mapCity:cfg.mapCity??(cfg.source===`oran`?`oran`:`algiers`),region:cfg.region,ar:cfg.ar,fr:cfg.fr,blurb:cfg.blurb,route:{...ntSource.route,bend:ntSource.route.bend.map((value,index)=>value*cfg.curve+Math.sin(index*.037+cfg.phase)*.00002)},places:cfg.places.map((place,index)=>({s:Math.round((ntTotal-400)*index/(cfg.places.length-1)),ar:place[0],fr:place[1]})),signs:(ntSource.signs||[]).map((entry)=>({...entry})),zones:(ntSource.zones||[]).map((entry)=>({...entry})),footbridges:[...(ntSource.footbridges||[])],bridges:[...(ntSource.bridges||[])],humps:[...(ntSource.humps||[])],works:(ntSource.works||[]).map((entry)=>[...entry]),wide:(ntSource.wide||[]).map((entry)=>[...entry]),tunnels:(ntSource.tunnels||[]).map((entry)=>[...entry]),overpasses:[...(ntSource.overpasses||[])],mosques:(ntSource.mosques||[]).map((entry)=>[...entry]),stadiums:(ntSource.stadiums||[]).map((entry)=>[...entry]),stations:[...(ntSource.stations||[])],marks:(ntSource.marks||[]).map((entry)=>[...entry]),buildings:ntSource.buildings,left:ntSource.left,right:ntSource.right};};p9.push(...ntRoutes.map(ntMakeRoute));for(const cfg of ntRoutes){xI[cfg.id]=cfg.wilaya;SI[cfg.city]={ar:cfg.cityNameAr,fr:cfg.cityNameFr};}globalThis.__natiruWorldVersion=1;}var m9=3.5,h9=';
  bundle = replaceOnce(bundle, '],m9=3.5,h9=', routeBlock, 'Algerian city-to-city routes');

  const cityTables = 'xI={n11:\`16\`,vallon:\`16\`,oran:\`31\`},SI={oran:{ar:\`الباهية\`,fr:\`Oran, El Bahia\`}}';
  const expandedCityTables = 'xI={n11:\`16\`,vallon:\`16\`,oran:\`31\`},SI={algiers:{ar:\`الجزائر العاصمة\`,fr:\`Alger\`},oran:{ar:\`وهران\`,fr:\`Oran\`}}';
  bundle = replaceOnce(bundle, cityTables, expandedCityTables, 'Algerian city labels and wilaya plates');
  bundle = replaceOnce(bundle, 'vC=e=>e===\`oran\`?\`oran\`:\`alger\`', 'vC=e=>p9.find(t=>t.id===e)?.region??(e===\`oran\`?\`oran\`:\`alger\`)', 'city region routing');
  bundle = replaceOnce(bundle, 'n===\`oran\`?\`وهران\`:\`الجزائر العاصمة\`', 'SI[n]?.ar??(n===\`oran\`?\`وهران\`:\`الجزائر العاصمة\`)', 'city map heading');
  bundle = replaceOnce(bundle, 'SI[K.id]:void 0', 'SI[K.city]??SI[K.id]:void 0', 'district city identity');
  const cityMapBefore = 'this.city=this.cities.get(t.city)??new aB(this.hud.root,()=>this.closeCity(),t.city),this.cities.set(t.city,this.city),this.city.open({id:t.id,name:t.fr,s:n,cycle:o,night:+(this.time===`night`),places:t.places,pins:i})';
  const cityMapAfter = 'this.city=this.cities.get(t.mapCity??t.city)??new aB(this.hud.root,()=>this.closeCity(),t.mapCity??t.city),this.cities.set(t.mapCity??t.city,this.city),this.city.el.querySelector(`.chead b`).textContent=t.ar,this.city.open({id:t.id,name:t.fr,s:n,cycle:o,night:+(this.time===`night`),places:t.places,pins:i})';
  if (bundle.includes(cityMapBefore)) bundle = replaceOnce(bundle, cityMapBefore, cityMapAfter, 'fallback city map selection');
  else if (!bundle.includes(cityMapAfter)) throw new Error('City map source fallback patch anchor missing');
}

if (bundle.includes('globalThis.__natiruWorldVersion=1')) {
  const routeStart = bundle.indexOf('const ntRoutes=');
  const routeEnd = bundle.indexOf(';const ntMakeRoute=', routeStart);
  if (routeStart < 0 || routeEnd < 0) throw new Error('Existing Natiru route block could not be refreshed.');
  bundle = bundle.slice(0, routeStart) + 'const ntRoutes=' + JSON.stringify(routeCatalog.routes) + bundle.slice(routeEnd);
}

const extraPlayerCars = "{id:\"police-sprinter\",name:\"Mercedes Sprinter Police DZ\",blurb:\"مركبة شرطة جزائرية متعددة المهام.\",mass:2600,powerKW:140,powerRpm:3800,torqueNm:330,torqueRpm:1600,redline:4800,idle:800,gears:6,topSpeedKmh:165,wheelbase:3.665,length:5.39,width:2.46,height:2.55,frontWeight:.58,cgHeight:.72,grip:.84,agility:5.2,corneringStiffness:8.6,rollDeg:6.3,pitchDeg:3.9,steerRate:2.7,turbo:!0,diesel:!0,cylinders:4,engine:\"2.2 Diesel\",gearbox:\"manual\",plateClass:3,yearFrom:2019,yearTo:2024,paints:[m.white,m.blue,m.grey,m.black,m.silver],releaseSafe:!0},{id:\"bri-armored\",name:\"BRI Blindé DZ\",blurb:\"مركبة تدخل مدرعة تابعة لوحدات التدخل.\",mass:3600,powerKW:180,powerRpm:3600,torqueNm:550,torqueRpm:1800,redline:4700,idle:800,gears:6,topSpeedKmh:180,wheelbase:3.2,length:5.36,width:2.56,height:2.18,frontWeight:.57,cgHeight:.86,grip:.86,agility:4.8,corneringStiffness:8.4,rollDeg:6.7,pitchDeg:4.1,steerRate:2.5,turbo:!0,diesel:!0,cylinders:6,engine:\"3.0 Diesel\",gearbox:\"automatic\",plateClass:3,yearFrom:2018,yearTo:2025,paints:[m.white,m.grey,m.black,m.blue,m.green],releaseSafe:!0},{id:\"civil-protection\",name:\"Protection Civile 4x4\",blurb:\"مركبة تدخل وإنقاذ للحماية المدنية الجزائرية.\",mass:2850,powerKW:155,powerRpm:3800,torqueNm:420,torqueRpm:1800,redline:4800,idle:800,gears:7,topSpeedKmh:170,wheelbase:3.2,length:5.58,width:2.21,height:2.48,frontWeight:.56,cgHeight:.82,grip:.9,agility:5.1,corneringStiffness:8.8,rollDeg:6.1,pitchDeg:3.8,steerRate:2.7,turbo:!0,diesel:!0,cylinders:6,engine:\"3.0 Diesel\",gearbox:\"automatic\",plateClass:3,yearFrom:2018,yearTo:2025,paints:[m.white,m.red,m.grey,m.blue,m.black],releaseSafe:!0},{id:\"mercedes-zetros\",name:\"Mercedes-Benz Zetros\",blurb:\"شاحنة ثقيلة للطرق الطويلة والحمولات.\",mass:12000,powerKW:300,powerRpm:1800,torqueNm:1600,torqueRpm:1100,redline:2600,idle:650,gears:12,topSpeedKmh:120,wheelbase:5.2,length:8.16,width:3.23,height:3.67,frontWeight:.36,cgHeight:1.25,grip:.68,agility:2.4,corneringStiffness:6.2,rollDeg:8.1,pitchDeg:4.4,steerRate:1.5,turbo:!0,diesel:!0,cylinders:6,engine:\"12.8 Diesel\",gearbox:\"manual\",plateClass:3,yearFrom:2012,yearTo:2024,paints:[m.white,m.silver,m.grey,m.green,m.blue],releaseSafe:!0},{id:\"police-suv\",name:\"SUV Police DZ\",blurb:\"سيارة شرطة رباعية الدفع للدوريات.\",mass:2150,powerKW:180,powerRpm:3800,torqueNm:400,torqueRpm:1800,redline:5000,idle:800,gears:7,topSpeedKmh:195,wheelbase:3.1,length:5.55,width:2.51,height:2.29,frontWeight:.56,cgHeight:.78,grip:.93,agility:5.8,corneringStiffness:9.7,rollDeg:5.6,pitchDeg:3.5,steerRate:3,turbo:!0,diesel:!0,cylinders:6,engine:\"3.0 Diesel\",gearbox:\"automatic\",plateClass:3,yearFrom:2016,yearTo:2025,paints:[m.white,m.blue,m.grey,m.black,m.silver],releaseSafe:!0}";
if (!bundle.includes('id:"police-sprinter",name:')) bundle = replaceOnce(bundle, ';for(let e of h)u(e.id)&&Object.assign(e,_[e.id]);var v=h', ';h.push(' + extraPlayerCars + ');for(let e of h)u(e.id)&&Object.assign(e,_[e.id]);var v=h', 'additional Algerian vehicles');
const mobilePlayerGate = 'if(globalThis.tekhyatMobile)h=h.filter(e=>!["bri-armored","civil-protection","police-suv"].includes(e.id));';
const playerFilterAnchor = ';for(let e of h)u(e.id)&&Object.assign(e,_[e.id]);var v=h';
if (!bundle.includes(mobilePlayerGate)) {
  if (!bundle.includes(playerFilterAnchor)) throw new Error('Mobile player filter anchor missing');
  bundle = bundle.replace(playerFilterAnchor, ';' + mobilePlayerGate + 'for(let e of h)u(e.id)&&Object.assign(e,_[e.id]);var v=h');
}

if (!bundle.includes('"pickup-hilux":{name:')) bundle = replaceOnce(bundle, '"hatch-milano":{name:`Milano 95`,engine:`1.3 essence`}},words:', '"hatch-milano":{name:`Milano 95`,engine:`1.3 essence`},"pickup-hilux":{name:`Hilux 4x4`,engine:`3.0 Diesel`},"minibus-shvan":{name:`Minibus`,engine:`2.0 Diesel`},"police-sprinter":{name:`Sprinter Police DZ`,engine:`2.2 Diesel`},"bri-armored":{name:`BRI blindé`,engine:`3.0 Diesel`},"civil-protection":{name:`Protection civile`,engine:`3.0 Diesel`},"mercedes-zetros":{name:`Mercedes Zetros`,engine:`12.8 Diesel`},"police-suv":{name:`SUV Police DZ`,engine:`3.0 Diesel`}},words:', 'new vehicle labels');
if (!bundle.includes('paintVariants=[]')) bundle = replaceOnce(bundle, 'paint=vF();heads=[];', 'paint=vF();paintVariants=[];heads=[];', 'paint variant storage');
if (!bundle.includes('this.spec.paintMaterials?.includes(t.name)')) bundle = replaceOnce(bundle, 'if(e.startsWith(`paint`))n=this.paint,t.map&&!this.paint.map&&(this.paint.map=t.map,this.paint.needsUpdate=!0);else{', 'if(e.startsWith(`paint`)||this.spec.paintMaterials?.includes(t.name)){n=this.paint.clone(),n.name=t.name,n.map=t.map??null,n.metalness=t.metalness??n.metalness,n.roughness=t.roughness??n.roughness,n.transparent=t.transparent,n.opacity=t.opacity??1,n.needsUpdate=!0,this.paintVariants.push(n)}else{', 'all car paint materials');
if (!bundle.includes('for(let t of this.paintVariants)t.color.set(e.color)')) bundle = replaceOnce(bundle, 'setPaint(e){this.paint.color.set(e.color),this.paint.metalness=e.metalness,this.paint.roughness=e.roughness}', 'setPaint(e){this.paint.color.set(e.color),this.paint.metalness=e.metalness,this.paint.roughness=e.roughness;for(let t of this.paintVariants)t.color.set(e.color),t.metalness=e.metalness,t.roughness=e.roughness,t.needsUpdate=!0}', 'paint color refresh');
const routeStart = bundle.indexOf('const ntRoutes=');
const routeEnd = bundle.indexOf('globalThis.__natiruWorldVersion=1;', routeStart);
if (routeStart < 0 || routeEnd < 0) throw new Error('Could not locate Natiru route builder.');
const routeBuilder = 'const ntRoutes=' + JSON.stringify(routeCatalog.routes) + ';const ntMakeRoute=(cfg)=>{const ntSource=p9.find((entry)=>entry.id===cfg.source);if(!ntSource)throw new Error("Natiru route source missing: "+cfg.source);const ntTotal=ntSource.route.bend.length*10;const ntSigns=(cfg.signProfile||[]).map((entry)=>({s:Math.round(ntTotal*entry.at),kind:entry.kind,...(entry.value===void 0?{}:{value:entry.value})})).sort((a,b)=>a.s-b.s);return{...ntSource,id:cfg.id,city:cfg.city,mapCity:cfg.mapCity??(cfg.source===`oran`?`oran`:`algiers`),region:cfg.region,ar:cfg.ar,fr:cfg.fr,blurb:cfg.blurb,route:{...ntSource.route,bend:ntSource.route.bend.map((value,index)=>value*cfg.curve+Math.sin(index*.037+cfg.phase)*.00002)},places:cfg.places.map((place,index)=>({s:Math.round((ntTotal-400)*index/(cfg.places.length-1)),ar:place[0],fr:place[1]})),signs:ntSigns.length?ntSigns:(ntSource.signs||[]).map((entry)=>({...entry})),zones:(ntSource.zones||[]).map((entry)=>({...entry})),footbridges:[...(ntSource.footbridges||[])],bridges:[...(ntSource.bridges||[])],humps:[...(ntSource.humps||[])],works:(ntSource.works||[]).map((entry)=>[...entry]),wide:(ntSource.wide||[]).map((entry)=>[...entry]),tunnels:(ntSource.tunnels||[]).map((entry)=>[...entry]),overpasses:[...(ntSource.overpasses||[])],mosques:(ntSource.mosques||[]).map((entry)=>[...entry]),stadiums:(ntSource.stadiums||[]).map((entry)=>[...entry]),stations:[...(ntSource.stations||[])],marks:(ntSource.marks||[]).map((entry)=>[...entry]),buildings:ntSource.buildings,left:ntSource.left,right:ntSource.right};};p9.push(...ntRoutes.map(ntMakeRoute));for(const cfg of ntRoutes){xI[cfg.id]=cfg.wilaya;SI[cfg.city]={ar:cfg.cityNameAr,fr:cfg.cityNameFr};}';
bundle = bundle.slice(0, routeStart) + routeBuilder + bundle.slice(routeEnd);
bundle = bundle.replaceAll(legacyMark+'-', 'NT-').replaceAll(legacyMark, '').replaceAll('TEKHYAT', 'نطيرو').replaceAll('تخياط', 'نطيرو');
bundle = bundle.replaceAll('<span>N11</span>', '').replaceAll('<b>N11</b>', '');
if (bundle.includes(legacyMark)) throw new Error('Legacy branding remains in the bundle.');
if (!bundle.includes('globalThis.__natiruWorldVersion=1')) throw new Error('Natiru world integration marker missing after patching.');
const trafficPathBefore = 'b=(e,t,n=!0,r=1)=>({id:e,file:`cars/${e}.glb`,weight:t,heavy:!1,plateClass:r,yearFrom:y(e).yearFrom,yearTo:y(e).yearTo,releaseSafe:n}),';
const trafficPathAfter = 'b=(e,t,n=!0,r=1)=>({id:e,file:e===`renault-symbol`?`cars/hd/${e}.glb`:e===`polo-mk6`||e===`renault-master`?`cars/real/${e}.glb`:`cars/${e}.glb`,weight:t,heavy:!1,plateClass:r,yearFrom:y(e).yearFrom,yearTo:y(e).yearTo,releaseSafe:n}),';
if (bundle.includes(trafficPathBefore)) bundle = replaceOnce(bundle, trafficPathBefore, trafficPathAfter, 'traffic GLB asset paths');
else if (!bundle.includes(trafficPathAfter)) throw new Error('Traffic GLB asset path patch anchor mismatch; expected exactly one known version.');



const algerianCarLabels = '"police-sprinter":{name:`Sprinter Police DZ`,engine:`2.2 Diesel`},"bri-armored":{name:`BRI blindé`,engine:`3.0 Diesel`},"civil-protection":{name:`Protection civile`,engine:`3.0 Diesel`},"mercedes-zetros":{name:`Mercedes Zetros`,engine:`12.8 Diesel`},"police-suv":{name:`SUV Police DZ`,engine:`3.0 Diesel`}}';
const algerianLabelAnchor = '"minibus-shvan":{name:`Minibus`,engine:`2.0 Diesel`}},words:';
if (!bundle.includes('"police-sprinter":{name:')) bundle = replaceOnce(bundle, algerianLabelAnchor, '"minibus-shvan":{name:`Minibus`,engine:`2.0 Diesel`},' + algerianCarLabels + ',words:', 'Algerian vehicle display labels');

// Repair the exact malformed boundary emitted by older versions of this patcher.
// The previous replacement consumed `,words:` and left two object literals adjacent.
const brokenWordsBoundary = '"police-suv":{name:`SUV Police DZ`,engine:`3.0 Diesel`}}{نفطال:';
const fixedWordsBoundary = '"police-suv":{name:`SUV Police DZ`,engine:`3.0 Diesel`}},words:{نفطال:';
if (bundle.includes(brokenWordsBoundary)) {
  bundle = replaceOnce(bundle, brokenWordsBoundary, fixedWordsBoundary, 'restore the vehicle text catalogue boundary');
}

const algerianTrafficModels = [
  {id:"police-sprinter",file:"cars/police-sprinter.glb",weight:.018,heavy:!1,plateClass:3,yearFrom:2019,yearTo:2024,releaseSafe:!0},
  {id:"bri-armored",file:"cars/bri-armored.glb",weight:.008,heavy:!0,plateClass:3,yearFrom:2018,yearTo:2025,releaseSafe:!0},
  {id:"civil-protection",file:"cars/civil-protection.glb",weight:.008,heavy:!1,plateClass:3,yearFrom:2018,yearTo:2025,releaseSafe:!0},
  {id:"mercedes-zetros",file:"cars/mercedes-zetros.glb",weight:.012,heavy:!0,plateClass:3,yearFrom:2012,yearTo:2024,releaseSafe:!0},
  {id:"police-suv",file:"cars/police-suv.glb",weight:.018,heavy:!1,plateClass:3,yearFrom:2016,yearTo:2025,releaseSafe:!0}
];
const trafficAnchor = 'bike:!0}],S=new Set([';
if (!bundle.includes('"id":"police-sprinter","file":"cars/police-sprinter.glb"')) {
  const entries = algerianTrafficModels.map((entry) => JSON.stringify(entry)).join(',');
  bundle = replaceOnce(bundle, trafficAnchor, 'bike:!0},' + entries + '],S=new Set([', 'Algerian emergency and truck traffic models');
}
const mobileTrafficGate = '].filter(entry=>!globalThis.tekhyatMobile||!["bri-armored","civil-protection","police-suv"].includes(entry.id)),S=new Set([';
const trafficLastEntry = JSON.stringify(algerianTrafficModels.at(-1));
const trafficListTail = trafficLastEntry + '],S=new Set([';
if (!bundle.includes('].filter(entry=>!globalThis.tekhyatMobile||!["bri-armored"')) {
  if (!bundle.includes(trafficListTail)) throw new Error('Mobile traffic filter anchor missing');
  bundle = bundle.replace(trafficListTail, trafficLastEntry + mobileTrafficGate);
}

fs.writeFileSync(bundlePath, bundle);

let nextHtml = fs.readFileSync(htmlPath, 'utf8');
nextHtml = nextHtml.replaceAll('La N11, la vraie : trafic, barrages, cortèges et un cousin mort de peur à côté de toi. Quelle wilaya roule le mieux ?', 'نطيرو: تجربة قيادة ثلاثية الأبعاد عبر طرق ومدن الجزائر، بسيارات متنوعة وتخصيص للألوان والوقت.');
const featureScript = '<script type="module" src="./features/boot.mjs"></script>';
const timeScript = '<script type="module" src="./features/time-picker.mjs"></script>';
const themeLink = '<link rel="stylesheet" href="./features/natiru-theme.css">';
if (!nextHtml.includes(timeScript)) nextHtml = replaceOnce(nextHtml, featureScript, timeScript + '\n  ' + featureScript, 'time picker');
if (!nextHtml.includes(themeLink)) nextHtml = replaceOnce(nextHtml, '<link rel="stylesheet" href="./features/mobile-controls.css">', '<link rel="stylesheet" href="./features/mobile-controls.css">\n  ' + themeLink, 'Natiru theme');
if (!nextHtml.includes(featureScript)) {
  const bundleTag = '<script type="module" crossorigin src="./assets/' + bundleMatch[1] + '"></script>';
  if (nextHtml.split(bundleTag).length - 1 !== 1) throw new Error('Could not find the unique bundle script to anchor feature loader');
  nextHtml = nextHtml.replace(bundleTag, bundleTag + '\n  ' + featureScript);
  fs.writeFileSync(htmlPath, nextHtml);
}

let main = fs.readFileSync(mainPath, 'utf8');
if (!main.includes("'.mjs': 'text/javascript; charset=utf-8'")) {
  const jsMime = "'.js': 'text/javascript; charset=utf-8',";
  if ((main.match(/'\.js': 'text\/javascript; charset=utf-8',/g) || []).length !== 1) throw new Error('Could not find a unique JS MIME type entry');
  main = main.replace(jsMime, jsMime + " '.mjs': 'text/javascript; charset=utf-8',");
  fs.writeFileSync(mainPath, main);
}

console.log('Natiru build integration verified: ' + bundleMatch[1] + ' (idempotent)');
