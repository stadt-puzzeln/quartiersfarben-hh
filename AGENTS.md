# Agent instructions — Quartiersfarben Hamburg

Map-based tool that turns the land use around an address in Hamburg into a printable
postcard. A project by [Stadtpuzzeln](https://stadtpuzzeln.de/). Fork of Basel's
*Quartierfarben* (lineage: Kiezcolors Berlin → Grätzlfarben Wien → Quartierfarben Basel).

**Roadmap and priorities live in [`BACKLOG.md`](BACKLOG.md).** We work through it one
milestone per session; tick items off there when they're done.

## Stack

SvelteKit (Svelte 4) + MapLibre GL + Turf + d3, built as a static site (`adapter-static`).
Data: Hamburg Urban Data Platform, OGC API Features at `https://api.hamburg.de/datasets/v1`
(no key; one OAF service per dataset: `/datasets/v1/{id}/collections/{coll}/items`).

## Commands

| What | Command |
|---|---|
| Dev server | `npm run dev` (or `node_modules/.bin/vite dev`) |
| Production build | `npm run build` → `build/` |
| Fetch land-use data | `uv run etl.py` → `landuse.geojson` (ALKIS `NutzungFlurstueck`, ~330k parcels) |
| Build vector tiles | `scripts/build_tiles.sh` → `static/tiles/{z}/{x}/{y}.pbf` (GDAL `ogr2ogr`, layer `landuse-data`) |

`landuse.geojson` and `static/tiles/` are gitignored; CI (`.github/workflows/build-tiles.yml`)
rebuilds and commits the tiles daily.

## Where things are

- `src/lib/settings.js`: app config (bounds, center, radius options, postcard size, category order)
- `src/lib/colors.json`: land-use classes → categories → colours
- `src/components/map/Map.svelte`: map, analysis circle, live land-use analysis
- `src/components/postcard/`: front (d3 treemap + mini-map) and back (map disk, legend, QR)
- `src/lib/postcardExport.js`, `src/components/PrintAndDownload.svelte`: download + print
- `src/lib/geo/hamburgGeocode.js`: address search (Zentraler AdressService, `gages_vereinfacht`)

## Gotchas

- **Tailwind spacing is in raw pixels.** The Basel design system maps `h-10` to 10 px, not 40 px.
  Use arbitrary values (`h-[44px]`, `gap-[1.25rem]`) for real sizes.
- **Category order invariant:** the key order of `colors.json` `categories` must equal
  `CATEGORY_ORDER` in `settings.js`, and every palette must define every category.
- **The analysis is viewport-bound:** `getLanduseSizes` uses `queryRenderedFeatures`, so the
  whole circle must be on screen (`applyRadiusZoomConstraint` clamps max zoom per radius).
- **d3-geo winding:** d3 expects clockwise exterior rings, the opposite of GeoJSON/RFC 7946.
  Rewind GeoJSON before passing it to d3 projections, otherwise `fitSize` fits the whole globe.
- **UDP API:** never send `?properties=` to `alkis_vereinfacht`; it drops the geometry.
- After changing `etl.py` classification, rebuild the tiles (`uv run etl.py && scripts/build_tiles.sh`).

## Verifying changes

- `npm run build` must pass.
- Headless Chromium can screenshot the sidebar and the overlays, but **not the MapLibre canvas**
  (it never goes idle). Check map logic via tiles, node scripts or console logs instead.
- `npm install` fails inside the Zed-embedded shell (`EALLOWSCRIPTS`); use a normal terminal.

## Working agreements

- **UI/design changes start as a static HTML/CSS/JS mockup** (in `mockups/`, no build step)
  for Paul to review before anything goes into the Svelte app.
- Commit per milestone on a branch, not directly on `main`.
