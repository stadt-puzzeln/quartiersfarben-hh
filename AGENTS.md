# Agent instructions — Viddelfarven Hamburg

Map-based tool that turns the land use around an address in Hamburg into a printable
postcard. A project by [Stadtpuzzeln](https://stadtpuzzeln.de/). Fork of Basel's
*Quartierfarben* (lineage: Kiezcolors Berlin → Grätzlfarben Wien → Quartierfarben Basel).
Renamed from *Quartiersfarben* to **Viddelfarven** (Plattdeutsch: Viddel = Viertel, Farv´n = Farben) on
2026-12-15; domain `viddelfarven.stadtpuzzeln.de`. The repo/folder is still called `quartiersfarben-hh`.

**Roadmap and priorities live in [`BACKLOG.md`](BACKLOG.md).** We work through it one
milestone per session; tick items off there when they're done.

## Stack

SvelteKit (Svelte 4) + MapLibre GL + Turf + d3, built as a static site (`adapter-static`). Plain CSS, npm (`package-lock.json`).
Data: Hamburg Urban Data Platform, OGC API Features at `https://api.hamburg.de/datasets/v1`
(no key; one OAF service per dataset: `/datasets/v1/{id}/collections/{coll}/items`).

## Commands

| What | Command |
|---|---|
| Dev server | `npm run dev` (or `node_modules/.bin/vite dev`) |
| Production build | `npm run build` → `build/` |
| Fetch land-use data | `uv run etl.py` → `landuse.geojson` (ALKIS `NutzungFlurstueck`, ~330k parcels) |
| Shares per Stadtteil/Bezirk | `uv run scripts/district_stats.py` → `static/districts.json` (needs `landuse.geojson`; ~20 s, CI runs it daily after the tiles) |
| Build vector tiles | `scripts/build_tiles.sh` → `static/tiles/{z}/{x}/{y}.pbf` (GDAL `ogr2ogr`, layer `landuse-data`) |
| Street-space theme data | `uv run scripts/etl_street.py` → `street.geojson` (~7 min), then `OUT=static/tiles-street LAYER=street-data MINZOOM=12 bash scripts/build_tiles.sh street.geojson`; `district_stats.py` adds the street shares (CI: monthly) |
| Export smoke test | `npm run build`, `node_modules/.bin/vite preview --port 5199 --strictPort &`, then `uv run scripts/export_smoke.py` → `export-check/` |
| Book PDFs for the print shop | `npm run build`, `vite preview` as above, then `uv run scripts/book_pdf.py [--hash '#s=bz:2&l=info'] [--spine 8.4]` → `book-print/` (`innenteil.pdf`, `umschlag.pdf` with bleed + TrimBox, `buch.pdf` to read); checks sizes, fonts, ppi and the page numbers in the contents |
| PDF fonts (TTF) | `uv run scripts/extract_pdf_fonts.py` → `src/assets/fonts/*.ttf` (from the embedded web-font CSS) |
| Docker image (deploy) | `docker build -t viddelfarven .` → nginx serving `build/` (see [`docs/deploy.md`](docs/deploy.md), Dokploy) |
| Archivo font files | `uv run scripts/build_archivo_font.py <Archivo variable TTF>` → UI woff2, ExtraBold TTF (PDF), embedded CSS |

`landuse.geojson` and `static/tiles/` are gitignored; CI (`.github/workflows/build-tiles.yml`)
rebuilds and commits the tiles daily.

## Where things are

- `src/lib/settings.js`: app config (bounds, center, radius options, postcard size + `printExport`, category order)
- `src/lib/postcardFormat.js`: postcard geometry derived from the size in settings (viewBoxes, units per mm, `@page` size)
- `src/lib/colors.json`: land-use classes → categories → colours
- `src/lib/themes.js` + `src/lib/themes/*.json`: card themes (M4: `landuse`, `street`): categories, map layer, how a feature maps to a category. Store `theme`, `themeCategories`
- `src/components/map/Map.svelte`: map, analysis circle, live land-use analysis; Stadtteil/Bezirk mode (district layers, selection, framing)
- `src/lib/districts.js`: Stadtteil/Bezirk mode data (`static/districts.json`, keys `st:…`/`bz:…`, facts line, mainland geometry); step 1 UI in `src/components/search/FindStep.svelte` + `DistrictSearch.svelte`
- `src/routes/buch/` + `src/components/book/` + `src/lib/book.js`: the book to leaf through (`/buch`; options, URL hash `#p=…&k=st:…&s=…`, page list). Cards are drawn by `src/lib/postcardFrontDraw.js`, which `PostcardFront.svelte` uses too. Printing: `BookPrint.svelte` (all sheets, invisible on screen) + `window.print()`; sizes in `bookPrint` (settings)
- `src/components/puzzle/`: the UI as jigsaw pieces (design J): `PuzzleColumn` (desktop sidebar), `PuzzleStrip` (phone/tablet header + swipeable steps), `PuzzlePiece` (one piece; outline from `src/lib/puzzle.js`), `AboutPiece` (lineage, credits, imprint)
- `src/components/postcard/`: front (d3 treemap + mini-map) and back (map disk, legend, QR); `PostcardDesk` (desktop: card taped on the map, front/back tabs), `MobileCard` (phone: thumbnail → full-screen card)
- `src/routes/styles.css`: brand colours (`--sp-*`) and the shared Zine classes (`.zine-input`, `.zine-opts`, `.zine-box`, `.zine-pills`, `.zine-tape`, `.zine-go`)
- `src/lib/postcardExport.js`: one export pipeline (side SVG → frame with bleed/crop marks → SVG/PNG/PDF) + kiosk print
- `src/components/PrintAndDownload.svelte`: download options (format, sides, print-shop options) / kiosk print button
- `src/lib/postcardMapDisk.js`: map disk on the back (raster snapshot; print resolution on export)
- `src/lib/geo/analysisUrlHash.js`: permalink hash `#zoom/lat/lng&r=…&t=…&c=1&lang=…&d=st:02204&th=street`
- `Dockerfile`, `docker/nginx.conf`, `docs/deploy.md`: deployment with Dokploy (Paul deploys manually; a push to `main` is not live yet)
- `docs/kiosk.md`: kiosk machine setup (printer paper, Firefox/Chromium silent printing)
- `src/lib/geo/hamburgGeocode.js`: address search (Zentraler AdressService, `gages_vereinfacht`)

## Gotchas

- **No CSS framework** (the Basel design system and Tailwind were removed in M3). Global reset,
  helpers (`.sr-only`, `.pointer-events-*`) and the shared Zine classes are in `src/routes/styles.css`;
  everything else is scoped component CSS.
- **Category order invariant:** the key order of `colors.json` `categories` must equal
  `CATEGORY_ORDER` in `settings.js`, and every palette must define every category.
- **The analysis is viewport-bound:** `getLanduseSizes` uses `queryRenderedFeatures`, so the
  whole circle must be on screen (`applyRadiusZoomConstraint` clamps max zoom per radius).
- **d3-geo winding:** d3 expects clockwise exterior rings, the opposite of GeoJSON/RFC 7946.
  Rewind GeoJSON before passing it to d3 projections, otherwise `fitSize` fits the whole globe.
- **UDP API:** never send `?properties=` to `alkis_vereinfacht`; it drops the geometry.
- After changing `etl.py` classification, rebuild the tiles (`uv run etl.py && scripts/build_tiles.sh`).
- **Postcard size lives only in `settings.js`.** Components and exports read it via `postcardFormat.js`
  (both sides share one unit scale, 444 units across the short side). Don't hardcode mm or viewBoxes.
- **No `<foreignObject>` on the postcards:** svg2pdf can't render it and it breaks PNG rasterising.
  Use `<text>` + `wrapText()` (`src/lib/svgTextWrap.js`).
- **Svelte copies a nested `<style>` verbatim** (`{@html …}` inside it stays literal text), and the
  preprocessor parses any `<style>…</style>` it finds, even inside comments. Inject SVG font CSS from JS.
- **svg2pdf ignores a nested SVG's own `<style>`** (for `<image href="*.svg">`). Use presentation
  attributes in SVGs that end up on the card (see `static/stadtpuzzeln-logo-horizontal.svg`).
- **Categories follow the theme:** components read `$themeCategories` (stores.js), not `categories` from
  settings (that is the land-use theme only; the book and the about piece use it on purpose).
  A new theme needs: an entry in `themes.js`, a layer in `mapStyle.js` (+ `THEME_LAYER_IDS`), its tiles,
  shares in `districts.json`, `themes.<id>` and `postcard.front.<id>` texts in the locales.
- **Front drawing lives in `postcardFrontDraw.js`** (no store access), shared by the app and the book. The book's
  cards have class `book-card`, not `postcard`, so they never clash with the export lookups.
- **Every postcard SVG exists exactly once in the DOM** (exports look them up by id/class). Desktop
  renders both sides in `PostcardDesk`, phone in `MobileCard`; the layouts are `{#if}` branches.
- **Printed book = softcover:** the cover is a separate sheet, so `insidePages()` puts a title page in place of page 1.
  That keeps left/right pages and all page numbers as on screen. `buildPages()` must end with the back cover on
  an odd index (left page). Bleed, spine and gutter: `bookPrint` / `printExport` in settings.
- **Variable fonts become Type 3 glyphs in browser PDFs** (some print shops reject them): the printed book uses the
  static `archivo-black.woff2`.
- **No d3 transitions on the card:** they stalled at ~4 % opacity in headless Chromium and an export can
  catch them half-way. Fade-ins are CSS animations.
- **MapLibre zoom uses 512-px tiles:** ground resolution at zoom 0 is 78 271.5 m/px, not 156 543.
- Measure SVG text with `textWidth()` / `wrapText()` (`svgTextWrap.js`, canvas-based), so it works for hidden SVGs too.
- **Build target es2022** (`vite.config.js`, also `optimizeDeps`): MapLibre's worker is built from a string;
  lowering class fields injects esbuild's `__publicField`, which the worker lacks. Symptom: GeoJSON
  sources silently render nothing and the console shows `Error: … is not defined`.
- **District mode has no live analysis:** shares come from `districts.json`; the back's map clip is
  captured from the live map in the district's shape (`postcardMapDisk.js`), so the district must be
  on screen (the export re-frames it). Neuwerk lies outside `mapBounds`: maxBounds is lifted in this mode.
- **CSS has no `A6` page keyword.** Chromium drops `@page { size: A6 }` and prints on the default paper;
  use millimetres.

## Verifying changes

- `npm run build` must pass.
- Exports: run `scripts/export_smoke.py` against `vite preview` (restart the preview after every build,
  it keeps serving the old HTML). It checks PDF page sizes and fonts, PNG size and dpi, SVG
  attributes and the kiosk print page size, and renders the PDFs to PNG for a visual check.
- Headless Chromium can screenshot the sidebar and the overlays, but **not the MapLibre canvas**
  (it never goes idle). Check map logic via tiles, node scripts or console logs instead. Playwright
  with SwiftShader does render the map though, so the exported back side's map disk can be inspected.
- `npm install` fails with Zed's bundled npm (`EALLOWSCRIPTS`); the nvm node/npm on `PATH` works.

## Working agreements

- **UI/design changes start as a static HTML/CSS/JS mockup** (in `mockups/`, no build step)
  for Paul to review before anything goes into the Svelte app.
- Commit per milestone on a branch, not directly on `main`.
