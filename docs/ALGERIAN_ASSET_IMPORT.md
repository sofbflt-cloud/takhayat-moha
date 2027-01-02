# Algerian asset import

Source: https://github.com/sofbflt-cloud/CARS-AND-CITIS.

## Runtime-integrated vehicles
- **Mercedes-Benz Sprinter Police DZ** (police-sprinter) — registered as a selectable player vehicle and traffic model; four wheel pivots normalized.
- **BRI Algerian armoured vehicle** (bri-armored) — registered as a selectable player vehicle and traffic model; four wheel pivots normalized.
- **Protection Civile 4x4** (civil-protection) — registered as a selectable player vehicle and traffic model; four wheel pivots normalized.
- **Mercedes-Benz Zetros** (mercedes-zetros) — registered as a selectable player vehicle and traffic model; four wheel pivots normalized.
- **Algerian Police SUV** (police-suv) — registered as a selectable player vehicle and traffic model; four wheel pivots normalized.

## City models
- **Algiers city-centre buildings** — packaged under game/models/cities/algiers-center.glb.
- **Bejaia city-centre buildings** — packaged under game/models/cities/bejaia-center.glb.
- **Constantine city-centre buildings** — packaged under game/models/cities/constantine-center.glb.
- **Oran city-centre buildings** — packaged under game/models/cities/oran-center.glb.

The four city-centre GLBs are catalogued but are not automatically mounted into the driving world: their local coordinate origins have not been aligned to the game road/map coordinate system. Mounting them without that alignment could place buildings over roads or outside the playable area.

## Additional vehicle assets
- **Algerian National Gendarmerie vehicle** — retained under assets/algerian-pack/vehicles/gendarmerie-suv.glb; No separate wheel pivot nodes; not registered as drivable traffic.
- **Naftal gas truck** — retained under assets/algerian-pack/vehicles/naftal-gas-truck.glb; No compatible four-wheel pivot rig; retained in the source asset library.
- **Nissan Patrol Y61 Algeria** — retained under assets/algerian-pack/vehicles/nissan-patrol-y61.glb; No separate wheel pivot nodes; not registered as drivable traffic.
- **Renault heavy truck** — retained under assets/algerian-pack/vehicles/renault-heavy-truck.glb; No compatible wheel pivot rig; retained in the source asset library.
- **Skoda Rapid Spaceback Algeria** — retained under assets/algerian-pack/vehicles/skoda-rapid-dz.glb; Wheel layout needs manual rig validation before driving integration.
- **Toyota Algerian utility vehicle** — retained under assets/algerian-pack/vehicles/toyota-utility-dz.glb; Wheel layout and source scale need manual validation before driving integration.

## Integrity exclusions
- algerian-ambulance__extracted/source/ALGERIAN AMBULANCE 4.glb — Truncated GLB; declared file length exceeds extracted data and bufferViews reference missing bytes.
- toyota-bus-algerian (1)__extracted/source/TOYOTA BUS ALGERIAN .glb — Truncated GLB; declared file length exceeds extracted data.
- van-hool-a500-algerian-bus__extracted/source/van hool a500 algerian .glb — Truncated GLB; declared file length exceeds extracted data.
- annaba-terraprinter.com.glb — Reference-only asset: measured geometry bounds are approximately 0.2m × 0.01m × 0.2m, not a city map.

The source archive contained no siren or other audio files. The game existing synthesized engine and siren systems remain in use.

## Licensing

The archive contained no license, creator, or attribution records. The importer records this explicitly as unverified; confirm usage rights and add creator credits before distributing the imported models commercially.

The import process concatenates the 33 numbered source parts into one ZIP, extracts nested archives with per-file CRC checks, rejects truncated GLBs, and normalizes wheel pivots and scale only for runtime-ready models.

## Build and verification

Run these commands from the repository root after changing imported models or their catalogue:

- `npm test` — feature and vehicle-system tests.
- `npm run patch:build` — idempotently injects the Algerian player and traffic catalogues.
- `npm run verify` — checks runtime model paths, GLB containers, wheel pivots, city assets, and catalogues.
- `npm run build:win` — creates the Windows installer.
- `npm run mobile:verify` and the Android workflow — validates and packages the Android application.

The five runtime vehicles are stored under `game/models/cars`; four city-centre GLBs are stored under `game/models/cities`. The six non-rigged vehicle models and the Annaba reference tile remain outside the game runtime package under `assets/algerian-pack`.
