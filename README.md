# Viddelfarven Hamburg, aka Grätzlfarben, aka Kiezcolors

*Viddelfarven* is a map based tool that creates a postcard showing the land-use distribution in your neighbourhood in Hamburg. It is a project by [Stadtpuzzeln](https://stadtpuzzeln.de/), adapted from the [Quartierfarben](https://github.com/statabs/quartierfarben) tool of the Statistical Office Basel-Stadt, which is based on the [Kiezcolors](https://kiezcolors.odis-berlin.de) tool of the [Open Data Informationsstelle Berlin](https://odis-berlin.de/) and the [Grätzlfarben](https://cartolab.at/graetzlfarben/) of the [TU Wien](https://cartography.tuwien.ac.at/).
The name is Low German (Plattdeutsch): *Viddel* = quarter/neighbourhood, *Farv´n* = colours. Until December 2026 the project was called *Quartiersfarben*.
By zooming in and out you can pick a location and position it inside the circle. *Viddelfarven* then maps the individual areas onto a tree map diagram.
You can print the resulting motive as a postcard and share it!

## Tech stack

This website is a [Svelte](https://svelte.dev/) app. The map is rendered using [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) with vector tiles, and the analysis is done using [Turf.js](https://turfjs.org/). The app is built as a fully static app and does not require any active server technology.

## Developing

Install dependencies by running:

```bash
npm install
```

Start a development server by running:

```bash
npm run dev
```

or start the server and open the app in a new browser tab

```bash
npm run dev -- --open
```

## Building

To create a production version of your app:

```bash
npm run build
```

You can preview the production build with `npm run preview`.

To deploy, copy the `build` folder to any web server, or use the `Dockerfile` (nginx). The Hamburg site runs on Dokploy, see [`docs/deploy.md`](docs/deploy.md).

## Data Processing Pipeline & Tile-Creation

The pipeline has two steps: fetch the land-use data (`etl.py`), then build vector tiles from it (`scripts/build_tiles.sh`). Both run in CI daily via [`.github/workflows/build-tiles.yml`](.github/workflows/build-tiles.yml), or locally:

```bash
uv run etl.py            # -> landuse.geojson (~270 MB)
scripts/build_tiles.sh   # -> static/tiles/{z}/{x}/{y}.pbf
```

### Source

The single source is **ALKIS "tatsächliche Nutzung"** (actual land use per parcel) from the [Urban Data Platform Hamburg](https://api.hamburg.de/datasets/v1), served as OGC API - Features:

- Dataset `alkis_vereinfacht`, collection **`NutzungFlurstueck`** (~330k MultiPolygons, WGS84).
- The land-use class is the property **`nutzart`** (25 values, e.g. `Wohnbauflaeche`, `Strassenverkehr`, `Wald`, `Fliessgewaesser`).

### `etl.py`

- Pages through all features (`limit`/`offset`) with retries/backoff.
- Keeps only the geometry and writes the `nutzart` value as the property **`nutzung`**.
- No reprojection is needed — the API already serves WGS84 (EPSG:4326).
- Note: do **not** request a property subset via `?properties=` on this service — it drops the geometry. `etl.py` fetches full features and slims them client-side.
- Two `nutzart` classes are too coarse and are split via the parcel's `bez` (function) sub-field into synthetic `nutzung` classes (`classify()` in `etl.py`): `Sport Freizeit Und Erholungsflaeche` → `Gruenanlage` for park-like functions, and `Industrie Und Gewerbeflaeche` → `HandelDienstleistung` for retail/services (`Handel`, `Handel und Dienstleistung`) so the inner city reads as commerce, not industry.

The `nutzung` values map to the 10 diagram categories in [`src/lib/colors.json`](src/lib/colors.json) → `landuseMapping`. `etl.py` prints the `nutzung` histogram on every run; keep the mapping in sync if new classes appear.

### `scripts/build_tiles.sh`

Uses **GDAL's MVT driver** (`ogr2ogr`) instead of `tippecanoe`, so no extra tooling is required — only `gdal-bin`. It writes `static/tiles/` with layer name `landuse-data` (z10–z14). GDAL emits gzip-compressed `.pbf`; because the app serves tiles as plain static files (no `Content-Encoding`), the script decompresses them in place to raw MVT.

### Optional refinement

For finer building resolution you could overlay building footprints (`alkis_vereinfacht` → `GebaeudeBauwerk`) to split residential from non-residential buildings, as the Basel version does. The current pipeline keeps it simple: parcel-level actual use, which already distinguishes `Wohnbauflaeche`, `Industrie Und Gewerbeflaeche`, etc.

## Data Licence

The land-use data (ALKIS *tatsächliche Nutzung*) and the other geodata used here come from the [Urban Data Platform Hamburg](http://www.urbandataplatform.hamburg/) (Freie und Hansestadt Hamburg, LGV) and are licensed under dl-de/by-2-0 or CC BY 4.0. The basemap is © OpenStreetMap contributors.

## Adapting to your city

The application is built to be easily implemented in other cities if suitable data is available.

### Reference implementation ([opendatabs/quartierfarben](https://github.com/opendatabs/quartierfarben))

The **[opendatabs/quartierfarben](https://github.com/opendatabs/quartierfarben)** repository on GitHub is the **baseline fork-oriented app**: it still ships **optional Nominatim geocoding** (for regions without an official address API) and **polygon analysis modes** (e.g. choosing an area such as Wahlkreis or Wohnviertel from a dropdown). **This codebase removes those features** on purpose—smaller bundle, simpler UX, and less runtime work—while keeping circle analysis and optional neighbourhood labels for the postcard. If you need Nominatim or full polygon modes, compare against or port from that repo.

| What to adapt | Where |
|---------------|--------|
| **App name, map bounds, URLs, etc.** | [`src/lib/settings.js`](src/lib/settings.js) — at least: `projectTitle`, `og_siteName`, `mapBounds`, `initialMapCenter`, `url` |
| **Address search (geocoding)** | [`src/lib/geo/geocodeSearch.js`](src/lib/geo/geocodeSearch.js) (`searchAddresses`) → [`src/lib/geo/hamburgGeocode.js`](src/lib/geo/hamburgGeocode.js). UI entry: [`src/components/search/requestAddress.js`](src/components/search/requestAddress.js) (used by the sidebar search). |
| **Categories and colors** | [`src/lib/colors.json`](src/lib/colors.json) — `categories`, `palettes`, and `landuseMapping` (see Land-use data below) |
| **Analysis area & neighbourhood label** | [`src/lib/cityConfig.js`](src/lib/cityConfig.js) — see **Analysis (circle) & neighbourhood name** below |
| **Texts and labels** | [`src/locales/`](src/locales/) |
| **Map outline on postcard** | [`src/lib/borders.js`](src/lib/borders.js) — a GeoJSON FeatureCollection (e.g. `export default function () { return { type: "FeatureCollection", features: [...] }; }`). Standard RFC 7946 winding is fine: [`miniMapOutline.js`](src/lib/geo/miniMapOutline.js) rewinds it for d3 and drops polygons outside `mapBounds`. |
| **Tiles and static assets** | `static/` (tiles), plus any images |

### Geocoding (address search)

**This deployment (Hamburg)** uses the [Zentraler AdressService Hamburg](https://api.hamburg.de/datasets/v1/gages_vereinfacht) (Urban Data Platform, OGC API Features, collection `hauskoordinaten`). No API key is needed.

### Analysis (circle) & neighbourhood name

Land-use analysis uses a **circle** around the map focal point only. Configuration is in [`src/lib/cityConfig.js`](src/lib/cityConfig.js):

- **`areaModes`** — must include the **circle** entry (only analysis mode in this deployment).
- **`circleLocationNeighbourhood`** — optional GeoJSON + `nameProperty` used for the **postcard / map label** (e.g. Wohnviertel name via point-in-polygon at the centre). Set `data` to `null` to disable neighbourhood names, or point `data` at your own boundary GeoJSON and set `nameProperty` to the label attribute.

### Land-use data

If you use **your own** land-use tiles (see Data Processing Pipeline above for how this project builds them): vector tiles must expose a property whose name is set in `settings.js` as `landuseFieldname` (here: `"nutzung"`). Values in that property are mapped to diagram categories via `colors.json` → `landuseMapping`; category labels and palette come from `categories` and `palettes` in the same file. The app expects the tile layer name used in your map style (here: `landuse-data`, see `scripts/build_tiles.sh`).

## Downloads and printing

The sidebar offers the postcard as **PDF** (vector, front and back as pages 1 and 2),
**PNG** (300 dpi; A6 = 1240 × 1748 px) or **SVG**, for the front, the back or both. For print
shops there are two options: **bleed** (3 mm per side) and **crop marks**. All sizes derive from
`postcardWidth`/`postcardHeight` and `printExport` in [`src/lib/settings.js`](src/lib/settings.js)
(geometry in [`src/lib/postcardFormat.js`](src/lib/postcardFormat.js), pipeline in
[`src/lib/postcardExport.js`](src/lib/postcardExport.js)).

The PDF embeds TTF versions of the postcard fonts (`src/assets/fonts/`, generated with
`uv run scripts/extract_pdf_fonts.py`). Colours are RGB; print shops convert them to CMYK.

**Permalinks:** the URL hash stores everything needed to reproduce a card, e.g.
`#16/53.5511/9.9937&r=500&t=Mein%20Kiez&c=1&lang=en` (zoom/lat/lng, radius, front text,
coordinates on/off, language; defaults are left out).

## Kiosk mode

For use in public settings, the app can run in "kiosk mode": a single print button instead of
the download options. Kiosk mode prints the postcard front only, at exactly 105 × 148 mm. It
assumes blank cards, or cards with a pre-printed back side, are in the printer.

Append `?kiosk` *before* the `#` sign in the URL:

```
viddelfarven.stadtpuzzeln.de/?kiosk#13/53.5511/9.9937
```

Browsers in kiosk mode print without a dialog, but they print on the **printer's default
paper**. Set the printer to A6 and follow the setup in [`docs/kiosk.md`](docs/kiosk.md)
(Firefox and Chromium-based browsers).

## Contributing

Before you create a pull request, write an issue so we can discuss your changes.

## Contributors

ODIS Berlin / CityLAB Berlin has made the biggest contribution by developing and coding the initial [Kiezcolors](https://kiezcolors.odis-berlin.de) tool. On part of the research unit cartography at TU Wien, [Ester Scheck](https://github.com/ester-t-s) and [Florian Ledermann](https://github.com/floledermann) mostly worked on the code and the documentation while Sacha Schlumpf and Andrea Binn supported with feedback and brainstorming ideas. In the Statistisches Amt Kanton Basel-Stadt [Orhan Saeedi](https://github.com/osaeedi) and [Felix Michel](https://github.com/felixmichel) adapted it for their use case. [Stadtpuzzeln](https://stadtpuzzeln.de/) adapted it for Hamburg.

## Contact

If you have any questions, contact [Stadtpuzzeln](https://stadtpuzzeln.de/) or open an [issue](https://github.com/stadt-puzzeln/quartiersfarben-hh/issues).

## Content Licensing

Texts and content available as [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/de/).

## Related Projects

- [opendatabs/quartierfarben](https://github.com/opendatabs/quartierfarben) — reference app (Nominatim + polygon analysis modes for forks)
- [Quartierfarben Basel](https://statistik.bs.ch/quartierfarben)
- [Kiezcolors Berlin](https://kiezcolors.odis-berlin.de)
- [Grätzlfarben Wien](https://cartolab.at/graetzlfarben/)
