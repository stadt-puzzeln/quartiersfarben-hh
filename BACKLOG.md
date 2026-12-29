# Backlog — Viddelfarven Hamburg (formerly Quartiersfarben)

_Created 2026-12-11 from the notes in `AGENTS.md`, plus open TODOs from earlier sessions._

We work through this **one milestone per session** (big milestones span several sessions).
Tick items off here as they land, and add new findings at the bottom.

**Priority:** P0 = broken or embarrassing right now · P1 = core product, next up · P2 = new features · P3 = mid/long term
**Size:** S = part of a session · M = 1–2 sessions · L = 3+ sessions

---

## Overview

| #  | Milestone                                   | Prio | Size | Depends on |
|----|---------------------------------------------|------|------|------------|
| M0 | Commit baseline + housekeeping              | P0   | S    | –          |
| M1 | Hamburg cleanup: back side + mini-map       | P0   | S    | M0         |
| M2 | Export & print: PNG/PDF, real sizes, kiosk  | P1   | M    | M1         |
| M3 | New design: **HTML/CSS/JS mockup first**, then build | P1 | M | –     |
| S0 | Shop phase 0: order by e-mail (manual)      | P1   | S    | M2         |
| M4 | More datasets: street space, trees, …       | P2   | L    | M2, M3     |
| M5 | Districts instead of circles → book         | P2   | L    | M2         |
| M6 | Online shop (automated) + DSGVO             | P3   | L    | S0, M2     |

Why this order:
- **M1 first:** the downloaded back side still shows a Basel logo and a QR code that links to Basel, and the mini-map on the front is broken. Both are visible to anyone using the app today, and both are quick to fix.
- **M2 next:** the shop, the book and kiosk printing all need print-ready files in the right size.
- **M3 can start in parallel:** it begins as a standalone mockup that Paul reviews, so it doesn't block anything. It should be settled before M4, because M4 needs new UI (switching between themes, a second page).
- **S0 is cheap:** a manual e-mail order flow can be tested as soon as the files are print-ready, long before an automated shop.

---

## M0 — Commit baseline + housekeeping · P0 · S ✅ (2026-12-11)

- [x] Commit the Hamburg adaptation as the baseline (`b0bb1ae`; lockfile churn left out)
- [x] Add `__pycache__/` to `.gitignore`
- [x] Turn `AGENTS.md` into agent instructions pointing at this backlog
- [x] Own remote: `origin` = `stadt-puzzeln/quartiersfarben-hh`, `upstream` = StataBS (fetch only, push blocked)

## M1 — Hamburg cleanup: back side + mini-map · P0 · S ✅ (2026-12-11)

- [x] Back side: Basel logo replaced by a new horizontal Stadtpuzzeln lockup (`static/stadtpuzzeln-logo-horizontal.svg`)
- [x] QR code regenerated as vector `static/qr.svg` → `https://quartiersfarben.stadtpuzzeln.de` (the old one pointed to `statistik.bs.ch/quartierfarben`). Regenerate with `uv run scripts/make_qr.py [URL]`.
- [x] Downloaded back SVG checked: self-contained (images inlined), no Basel references; removed the unused `Outfit` font injection
- [x] Deleted Basel assets: `Stat_Amt_Logo.svg`, `qr.png`, `favicon.png` (Basel crest)
- [x] Mini-map fixed: `src/lib/geo/miniMapOutline.js` rewinds the border for d3 and drops Neuwerk/Scharhörn; red location dot (`miniMapMarkerColor` in `settings.js`)
- [x] Renamed Basel identifiers (`cityBorders`, `clampAnalysisPointToCity`, `brandLogoHref`, …), fixed the GitHub org link (`stadt-puzzeln`), README rewritten for Hamburg
- [ ] Final mini-map / logo styling follows M3

## M2 — Export & print · P1 · M (code done 2026-12-11; kiosk hardware + printer questions open)

Goal: one export pipeline whose output can go straight to a print shop, a kiosk printer or a book.

- [x] **One source of truth for sizes.** `settings.js` (`postcardWidth`/`postcardHeight`, `printExport`) → `src/lib/postcardFormat.js` → front, back, exports and kiosk print. Front and back now share one unit scale, which also fixed the slightly wrong aspect ratios (front viewBox was A5-shaped, back was squashed by ~0.7 %).
- [x] **Downloads: SVG, PNG and PDF** for the front, the back or both (`src/lib/postcardExport.js`; minimal controls in the current style, restyle in M3)
  - [x] PNG at 300 dpi and exact size (A6 = 1240 × 1748 px), with a pHYs chunk so it reports 300 dpi
  - [x] PDF: vector, page size exactly the card (plus bleed/marks), front = page 1, back = page 2 (`jsPDF` + `svg2pdf.js`, lazy-loaded, ~480 KB only when a PDF is made). Fonts embedded as TTF (`src/assets/fonts/`, `scripts/extract_pdf_fonts.py`)
  - [x] `<foreignObject>` on the back replaced by SVG `<text>` + `wrapText()`; `MulitlineText.svelte` removed
  - [x] Map disk: exported at 600 dpi (559 px); if the on-screen circle is smaller, the map renders at a higher pixel ratio (max 4) during export. Limit: zoomed far out (z ≤ 13), the disk is still upscaled → see "vector map disk" below
  - [x] Found and fixed on the way: the back side's fonts were **never** embedded (Svelte wrote `{@html …}` literally into the `<style>`), the logo's CSS classes didn't survive svg2pdf (now presentation attributes), and the front fade-in could be caught half-transparent
- [x] **Print-shop option:** bleed (`printExport.bleedMm` = 3 mm, confirm with the printer) and crop marks (0.25 pt, 3 mm offset, 5 mm long), independently selectable
- [ ] **Kiosk mode (`?kiosk`) prints at the correct postcard size**
  - [x] Code: the old `@page { size: A6 portrait }` was **ignored by Chromium** (CSS has no `A6` keyword → default paper). Now `105mm 148mm`, verified as a single 105 × 148 mm page; waits for the embedded fonts before printing
  - [x] Setup written down in [`docs/kiosk.md`](docs/kiosk.md) (printer default paper A6; Firefox and Chromium silent printing)
  - [ ] Decide the hardware (Paul: probably **not** Chrome/Chromium), then test on it and complete `docs/kiosk.md`
  - [ ] Decide whether the kiosk also prints the back side (still front only)
- [x] Radius, card text, coordinates toggle and language are stored in the URL hash (`#zoom/lat/lng&r=500&t=…&c=1&lang=en`; defaults left out, old links still work). A pasted link without parameters resets them to the defaults.
- [x] `scripts/export_smoke.py`: Playwright smoke test for all formats + kiosk page size

## M3 — New design · P1 · M (built and merged 2026-12-15; Paul's text pass open)

**Paul wants to see a plain HTML/CSS/JS mockup first, before anything is built into the Svelte app.**

- [x] **D1 – Mockup** in `mockups/` (static files, no build step, opens straight in a browser). 2026-12-12: three variants, open `mockups/index.html`: **A Plakat** (yellow poster), **B Stadtplan** (calm, blue), **C Zine** (riso/overprint). Each includes the theme switcher and a "+ Karte 2" tab. Not yet covered: mobile, back side. 2026-12-14: round 1 rejected; **round 2** (`mockups/KONZEPT.md`): **D Sucher**, **E Werkbank**, **F Das Quartier spricht**, all in the logo's language (white paper, fine black line, offset colour fields, viewfinder corners). Round 1 moved to `mockups/round1/`. Round 2 also felt generic ("KI-Klassiker" boxes / Material). **Round 3**: **G Kartenblatt**, **H Farbkarte**, **I Puzzle**, using the style guide (Acumin → Libre Franklin stand-in, puzzle-piece marker). **Round 4**: Paul's pick = puzzle-piece steps (I) + C's map elements → `j-puzzle-zine.html`. Refined: full-height piece column, credits piece, Zine back side (`j-postkarte.html`), phone layout (`j-mobile.html`). Text to be revised by Paul. For the Svelte build: svg2pdf likely ignores `mix-blend-mode` (overprinted wordmark only on screen, not on the card) and needs Archivo as TTF
  - Left panel: a more urban, artistic style
  - Use more of the Stadtpuzzeln colours. The logo uses `#fc0` (yellow), `#f6c` (pink) and `#069` (blue); the app still uses the Basel navy `#313178` / `#9F4305` (`settings.js` → `colors`)
  - Apply the same style to the postcard front: title text and the lat/lng line
  - Optionally 2–3 variants side by side
  - Also sketch where a theme switcher and a second page would go (prepares M4)
- [x] **D2 – Review** with Paul, decide on the direction: **J Puzzle × Zine** (2026-12-14)
- [ ] **D3 – Build it** into the app (2026-12-14: J built, desktop + phone/tablet)
  - [x] Desktop: puzzle column (`src/components/puzzle/`), Zine map tools/theme tape/legend labels, card taped on a desk with front/back tabs (`PostcardDesk.svelte`)
  - [x] Postcard front (mono title block) and back (Zine layout) in the new style; IBM Plex replaced by Archivo (`scripts/build_archivo_font.py`); exports checked with the smoke test
  - [x] Phone/tablet (≤ 1023 px): header piece, swipeable strip of step pieces (`PuzzleStrip.svelte`), card as a taped thumbnail that opens full screen (`MobileCard.svelte`). Old sidebar/footer components removed
  - [x] Basemap switch as pills instead of a dropdown
  - [x] Fixed on the way: the radius zoom limit used 256-px tile maths (circle could get twice too big for the screen), and a broken viewport meta (`maximum-scale=0.8`) made phones lay out at 487 px
  - [ ] Paul reviews the built app (desktop + phone); no legend on the phone yet (the back side has one)
  - [x] Dropped `@kanton-basel-stadt/designsystem` and Tailwind/PostCSS (2026-12-15): own small reset in `styles.css`, the ~30 remaining utility classes rewritten as scoped CSS. Also removed unused leftovers (svelte-select, chroma-js, proj4, @swissgeo/coordinates, textures, d3-transition, confetti, Netlify/auto adapters, two Turf modules) and added `@turf/boolean-point-in-polygon`, which was only there as a transitive dependency
- [ ] **D4 – Copy pass:** intro text, labels, footer (planned since the last session)
  - [x] New name **Viddelfarven** (2026-12-15, wordmark variant C from `mockups/k-name.html`: stacked, with "Plattdeutsch für Viertelfarben" on desktop). Texts, title, download file names, QR code (`static/qr.svg` → `https://viddelfarven.stadtpuzzeln.de`, decode-checked), docs. GitHub repo name left as is
  - [x] Own texts instead of the ones taken over from Basel (2026-12-15, "du"): intro, meta description, back-side blurb, accessibility note, screen-reader labels. The back-side question stays, marked as a quote from Kiezcolors (CityLAB Berlin). Unused Basel strings removed from the locales
  - [ ] Paul's own pass over the drafts

## S0 — Shop phase 0: order by e-mail · P1 · S

Test demand by hand before building anything automated.

- [ ] "Bestellen" button that opens a pre-filled e-mail: a permalink to the card (center, radius, text, language), quantity, and fields for the delivery address
- [ ] Internal checklist: open the link → export the print PDF (M2) → print → post with a simple invoice
- [ ] Price list (card + postage, delivered vs. pick-up)
- [ ] Impressum and Datenschutzerklärung on the site (required anyway for a German website, and as soon as personal data like addresses arrives by e-mail)

## M4 — More datasets · P2 · L

As a **second page / second postcard** next to the land-use card. Both datasets are in the Hamburg Urban Data Platform (OGC API Features, `https://api.hamburg.de/datasets/v1`):

| Dataset | Collection | Size | Useful fields |
|---|---|---|---|
| Straßenbaumkataster | `strassenbaumkataster/strassenbaumkataster_hh` (+ `strassenbaumkataster_hafen`) | ~230k trees (points) | `gattung_deutsch`, `art_deutsch`, `pflanzjahr`, `kronendurchmesser`, `stammumfang` |
| Anzahl der Geschosse | `alkis_vereinfacht/GebaeudeBauwerk` | ~425k building parts (polygons) | `anzahlgs` (number of floors), `funktion` |
| _(alternative)_ 3D buildings | `lod2_hamburg` | – | real heights |

Decisions (2026-12-17, after research of the UDP catalogue and mockup `n-themen.html` with real data): **street space** goes into the app first. **Gastro** (café/bar/restaurant/kiosk Viddel from OSM; works only per Stadtteil or 500 m) stays on hold, Paul may prefer icons. **Animals** (Artenkataster, 2×2 km grid; live API broken, the archived JSON zip works) and **trees** only with drawings, which need an illustrator. Not pursued: roof landscapes (not exciting for laypeople), street names, facade materials (too little data). Back side stays the same for every theme for now.

- [x] **T0 – "Theme" abstraction** (2026-12-17): `src/lib/themes.js` (categories, map layer, `categoryOf`), stores `theme` / `themeCategories`. Map layer, live analysis (`getLanduseSizes`), map key, front treemap, back legend + pie and exports follow the theme. District shares per theme in `districts.json` (`street: {m2, sizes}`). Theme buttons in the existing theme bar; permalink `&th=street`. The book stays land use.
- [x] **T-Street – "Wem gehört die Straße?"** (2026-12-17): Feinkartierung Straße (`feinkartierung_strasse/strassenflaechen`, ~1.1 M surfaces, Bezirks- and Hauptverkehrsstraßen, LGV, last change 2025/26). `scripts/etl_street.py` maps `nutzung` → 8 categories (`src/lib/themes/street.json`) and merges them per 200 m cell → `street.geojson` → `static/tiles-street` (layer `street-data`, z12–14, ~60 MB). Monthly CI job `build-street-tiles.yml`. On the map the street layer lies above the grey-blue background map (80 %), the colours are too pale underneath
- [ ] Street theme: Paul reviews categories, colours and names (e.g. Bankett → Grün, Überfahrt → Geteilt); no data on Neuwerk (card stays empty)
- [ ] Street theme: own front facts line ("x % fürs Auto · y % zu Fuß") and later an own back side
- [ ] **T-Gastro** (on hold), **T-Animals** + **T1 trees** (drawings first)
- [ ] **T1 – Street trees:** extend the ETL and tiles (point layer). Card idea: mix of tree genera within the radius as a treemap/legend, number of trees, oldest tree.
- [ ] **T2 – Building floors:** card idea: area-weighted distribution in floor classes (1 / 2 / 3–4 / 5–7 / 8+) or average height.
- [ ] UX: theme switcher on the map, plus a multi-page download (from the M3 mockup)
- [ ] Performance: analysis runs on every pan/zoom. Points and many polygons need prefiltering, debouncing or a worker. Same limit as before: `queryRenderedFeatures` only sees the viewport.

## M5 — Districts instead of circles → book · P2 · L

- [x] Shape mode (2026-12-16): step 1 offers **Umkreis | Stadtteil | Bezirk** (Paul picked this from mockup L). District search by name or click on the map; the chosen district is framed, double-dashed, with a veil around it; neighbours dashed blue. Shares come from `districts.json`. Permalink `&d=st:<key>` / `&d=bz:<id>`. (Ortsteil: not planned.)
- [x] **Precompute** (2026-12-15): `scripts/district_stats.py` → `static/districts.json` (104 Stadtteile, 7 Bezirke, all of Hamburg; shares per category + simplified outlines), daily in CI after the tiles. Was: precompute the statistics offline in the ETL (Python/geopandas: ALKIS parcels × district polygons → `districts.json` with category shares per district, later per theme). The live analysis in the browser only sees the viewport, so it can't handle large districts. This is the "takes time to calculate" part, and it runs once per data update in CI instead of in the browser.
- [x] Postcard variant (2026-12-16): front says "Flächennutzung im ganzen Stadtteil/Bezirk", the box shows Bezirk + area instead of coordinates, the mini-map fills the district pink; back = map clip in the district's shape (Paul: variant A) with a dashed outline
- [ ] **Batch export** of all districts as print-ready PDFs (Node + headless browser, reusing the M2 pipeline)
- [x] **Book to leaf through** (2026-12-16, route `/buch`, mockup `m-buch.html`): A5 portrait (Paul). Default = Paul's model: cover, intro, contents, then only the card fronts scaled to A5 (A6 and A5 share the aspect ratio), Bezirk card as chapter opener, comparison at the end. "Anpassen": title, subtitle, dedication, all / one Bezirk / own selection, order, full-page or taped real size, optional info page per Stadtteil (map clip, shares, rank line). State in the URL hash; step 1 links to the book at the selected card
- [x] **Book print file** (2026-12-29): softcover (Paul). "Anpassen" → "Drucken / PDF": whole book (A5 pages), or inside pages and cover (back + spine + front) for the print shop with 3 mm bleed, via the browser's print dialog. `scripts/book_pdf.py` writes the same files with TrimBox/BleedBox and checks them. Full-page cards keep 8 mm at the spine
- [ ] **Book: settle with the print shop** (Paul takes the PDFs there): bleed, exact spine width, page count multiple of 2 or 4, RGB or CMYK/PDF-X, paper, price per print run. Then adjust `bookPrint` in `settings.js`

## M6 — Online shop (automated) · P3 · L

Builds on what S0 teaches us. The app is a static site today, so this needs a small backend (serverless functions or a small server).

- [ ] **S1 – Order flow in the app:** "Bestellen" → quantity → delivery address(es) → e-mail → summary → payment instructions (start with prepayment/invoice; PayPal/Stripe later)
- [ ] **S2 – Print-shop handoff:** generate the print PDF per order automatically and send it to the printer
- [ ] **S3 – Postage:** print a Deutsche Post **Internetmarke** directly on the card. This needs a Portokasse/business account and API access; check the terms and the required layout zone on the back.
- [ ] **S4 – Legal / DSGVO** (have a professional check this):
  - Datenschutzerklärung
  - AV-Verträge (data processing agreements) with the printer, hosting and payment providers
  - Retention and deletion rules for addresses
  - AGB (terms), Widerrufsrecht (right of withdrawal; personalised goods are usually exempt, but verify), invoicing and tax status
- [x] **Basemap before going commercial** (2026-12-15): replaced `tile.openstreetmap.org` with the LGV's **GeoBasisKarten Hamburg, grau-blau** (WMS as 512 px Web Mercator tiles, dl-de/by-2-0, commercial use and print allowed with credit). Credit in the map UI, the imprint and on the printed back side. Fallback with the same terms: basemap.de Web Raster grau (CC BY 4.0, all of Germany), noted in `src/lib/basemapTiles.js`. No documented rate limits for either service

---

## Housekeeping / tech debt (rolling)

- [x] **Deploy the site** (live 2026-12-15): https://viddelfarven.stadtpuzzeln.de on Paul's Dokploy server (Dockerfile + nginx, deployed manually by Paul, Let's Encrypt). Export smoke test passes against the live site; steps in [`docs/deploy.md`](docs/deploy.md)
- [x] Lockfiles: npm only; `yarn.lock` removed (2026-12-15)
- [ ] Idea: QR code per card that opens exactly this place (permalink), instead of the static home page link
- [x] Contact & links (2026-12-16): contact is info@stadtpuzzeln.de; no Instagram/Facebook (won't be set up, maybe Mastodon later); no links to stadtpuzzeln.de while the site is rebuilt (`brandLogoHref` empty → logo without link)
- [ ] 1000 m radius: only once the analysis is faster (see M4 performance)
- [ ] Optional: building footprints overlay for a finer split between living and work
- [ ] Dev environment: `npm install` fails with Zed's bundled npm (EALLOWSCRIPTS). The nvm node/npm on `PATH` works (used for M2). Note: npm also rewrites `yarn.lock`.
- [ ] **Print safe zone (for M3):** the front treemap runs to ~1 mm from the trim edge, and the back's legend and QR code to ~3 mm. With cutting tolerance, the white edge on the front can come out uneven. Either run the treemap into the bleed, or keep ≥ 3 mm from the trim.
- [ ] **Vector map disk (idea):** draw the land-use polygons inside the circle as SVG instead of a canvas snapshot. Sharp at any zoom, fully vector PDF, no dependency on the WebGL canvas, and no OSM raster on printed cards (see M6 basemap). Also useful for M5 batch export, which has no live map.
- [ ] PDF details for the print shop: pages have mixed orientation (front portrait, back landscape), RGB colours, no TrimBox/BleedBox (jsPDF). Check what the printer needs (same orientation? PDF/X?) once it's chosen.

## Open questions for Paul

1. **Printer:** which print shop, and what does it need (bleed 2 or 3 mm, crop marks, PDF/X, CMYK, both pages in the same orientation, paper)? Is it always A6?
2. **Kiosk:** what hardware, browser (probably not Chrome) and printer, and where does it run? Front only, or the back too?
3. **Datasets:** a second page of the same card, or separate cards per theme?
4. **Book:** A5 portrait, softcover (decided). Open: print shop (not asked yet), print run.
5. **Shop:** prices, Kleinunternehmer status, who handles postage (you or the printer)?
