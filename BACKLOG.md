# Backlog — Quartiersfarben Hamburg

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
| M4 | More datasets: trees, building floors       | P2   | L    | M2, M3     |
| M5 | Districts instead of circles → book         | P2   | L    | M2         |
| M6 | Online shop (automated) + DSGVO             | P3   | L    | S0, M2     |

Why this order:
- **M1 first:** the downloaded back side still shows a Basel logo and a QR code that links to Basel, and the mini-map on the front is broken. Both are visible to anyone using the app today, and both are quick to fix.
- **M2 next:** the shop, the book and kiosk printing all need print-ready files in the right size.
- **M3 can start in parallel:** it begins as a standalone mockup that Paul reviews, so it doesn't block anything. It should be settled before M4, because M4 needs new UI (switching between themes, a second page).
- **S0 is cheap:** a manual e-mail order flow can be tested as soon as the files are print-ready, long before an automated shop.

---

## M0 — Commit baseline + housekeeping · P0 · S

The whole Hamburg adaptation (branding, geocoder, ETL, tiles workflow, logos) is **still uncommitted**: `git status` shows ~20 modified files and many untracked ones. Recent commits are still from the Basel era.

- [ ] Review and commit the current working tree as the "Hamburg baseline"
- [ ] Add `__pycache__/` to `.gitignore`
- [ ] Turn `AGENTS.md` back into real agent instructions (project overview, how to build and verify, gotchas) and point it at this backlog

## M1 — Hamburg cleanup: back side + mini-map · P0 · S

**Back side (`src/components/postcard/PostcardBack.svelte`)**
- [ ] Replace the Basel logo `static/Stat_Amt_Logo.svg` (top left of the back) with the Stadtpuzzeln logo (`static/stadtpuzzeln-logo.svg` or the `-mark` variant; pick whichever reads best at that size)
- [ ] Regenerate `static/qr.png`. **It currently decodes to `https://statistik.bs.ch/quartierfarben`.** It should point to `https://quartiersfarben.stadtpuzzeln.de` (the URL already printed next to it). Better still, generate it as an SVG so it stays sharp in print.
- [ ] Check the downloaded SVG: images are inlined, fonts are embedded (`downloadSVG()` still injects `font('Outfit')`, which the back side doesn't use)
- [ ] Delete unused Basel assets (`Stat_Amt_Logo.svg`, and check `csl-logo.svg` and `hamburg-logo.png`, which nothing in `src/` references)

**Front side mini-map: Hamburg outline + red dot (`src/components/postcard/PostcardFront.svelte`)**

The code for the mini-map exists but the map doesn't show. Root cause: the rings in `src/lib/borders.js` are wound the GeoJSON/RFC 7946 way (counter-clockwise), but d3-geo expects clockwise. d3 therefore reads the polygon as "the whole globe minus Hamburg". `geoBounds` returns `[[-180,-90],[180,90]]`, so `fitSize` fits the whole world and Hamburg shrinks to nothing.
- [ ] Rewind the border for d3 (reverse the rings, or use `@turf/rewind` with `reverse: true`)
- [ ] Leave Neuwerk/Scharhörn (≈ 8.4° E, in the North Sea) out of the inset, or the mainland ends up a third of the size
- [ ] Mark the location with a **red dot** instead of the 250 m circle (at this scale the circle is smaller than a pixel)
- [ ] Final styling follows M3

**Small cleanups that fit here**
- [ ] Rename Basel leftovers in the code: `baselBorders`, `clampAnalysisPointToBasel`, `…WithinBasel` in `Map.svelte`, `kantonLogoHref`, Basel comments
- [ ] README: remove or rewrite the Basel deployment sections

## M2 — Export & print · P1 · M

Goal: one export pipeline whose output can go straight to a print shop, a kiosk printer or a book.

- [ ] **One source of truth for sizes.** `settings.js` defines 105 × 148 mm, but `postcardExport.js` hardcodes `105mm`/`148mm`/`A6`, and the back side hardcodes 148 × 105.
- [ ] **Downloads: SVG, PNG and PDF**, each for the front, the back, or both
  - PNG at 300 dpi and exact size: A6 = 1240 × 1748 px (plus bleed when requested)
  - PDF: vector, page size exactly 105 × 148 mm, with front and back as page 1 and 2 (e.g. `jsPDF` + `svg2pdf.js`)
  - Blocker to fix first: the back side uses `<foreignObject>` for the headline and the promo text. That isn't supported by svg2pdf and can taint the canvas for PNG. Replace it with real SVG `<text>` and manual line wrapping (`MulitlineText.svelte` already exists).
  - The map disk on the back is a raster image taken from the MapLibre canvas. Check that its resolution holds up at 300 dpi.
- [ ] **Print-shop option:** bleed (usually 2–3 mm per side; confirm with the printer) and optional crop marks
- [ ] **Kiosk mode (`?kiosk`) prints at the correct postcard size**
  - Today the print iframe sets `@page { size: A6 portrait }`, but browsers only honour this if the printer or driver offers that paper size. In Chrome kiosk mode (`--kiosk-printing`) the default printer's paper wins.
  - Find out which kiosk setup is used (browser, printer, paper), then fix the code side and write the setup down (Chrome flags, printer default paper size)
  - Decide whether the kiosk should also print the back side (the old Basel version had calibration offsets for this)
- [ ] Store the radius (and the postcard text) in the URL hash so that a link reproduces the exact card. Today shared links fall back to 250 m. S0 needs this.

## M3 — New design · P1 · M

**Paul wants to see a plain HTML/CSS/JS mockup first, before anything is built into the Svelte app.**

- [ ] **D1 – Mockup** in `mockups/` (static files, no build step, opens straight in a browser)
  - Left panel: a more urban, artistic style
  - Use more of the Stadtpuzzeln colours. The logo uses `#fc0` (yellow), `#f6c` (pink) and `#069` (blue); the app still uses the Basel navy `#313178` / `#9F4305` (`settings.js` → `colors`)
  - Apply the same style to the postcard front: title text and the lat/lng line
  - Optionally 2–3 variants side by side
  - Also sketch where a theme switcher and a second page would go (prepares M4)
- [ ] **D2 – Review** with Paul, decide on the direction
- [ ] **D3 – Build it** into the app
  - Decide whether to drop `@kanton-basel-stadt/designsystem`. It brings the Basel look and fonts, plus the gotcha that numeric Tailwind spacing means raw pixels (`h-10` = 10 px).
- [ ] **D4 – Copy pass:** intro text, labels, footer (planned since the last session)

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

- [ ] **T0 – "Theme" abstraction** (do this first). Today everything is hard-wired to land use. A theme should bundle: ETL → tile layer → aggregation inside the area → postcard renderer → legend and colours.
- [ ] **T1 – Street trees:** extend the ETL and tiles (point layer). Card idea: mix of tree genera within the radius as a treemap/legend, number of trees, oldest tree.
- [ ] **T2 – Building floors:** card idea: area-weighted distribution in floor classes (1 / 2 / 3–4 / 5–7 / 8+) or average height.
- [ ] UX: theme switcher on the map, plus a multi-page download (from the M3 mockup)
- [ ] Performance: analysis runs on every pan/zoom. Points and many polygons need prefiltering, debouncing or a worker. Same limit as before: `queryRenderedFeatures` only sees the viewport.

## M5 — Districts instead of circles → book · P2 · L

- [ ] Shape mode: **Stadtteil** (104), **Bezirk** (7), optionally Ortsteil, instead of the circle (`verwaltungsgrenzen/stadtteile`, `…/bezirke`)
- [ ] **Precompute** the statistics offline in the ETL (Python/geopandas: ALKIS parcels × district polygons → `districts.json` with category shares per district, later per theme). The live analysis in the browser only sees the viewport, so it can't handle large districts. This is the "takes time to calculate" part, and it runs once per data update in CI instead of in the browser.
- [ ] Postcard variant: district outline (on the front and/or as the map image on the back) instead of the disk
- [ ] **Batch export** of all districts as print-ready PDFs (Node + headless browser, reusing the M2 pipeline)
- [ ] **Book:** decide the format, then cover, table of contents by Bezirk, one page per Stadtteil, maybe comparison pages ("greenest / most built-up Stadtteil")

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
- [ ] **Basemap before going commercial:** the app loads tiles from `tile.openstreetmap.org`, which isn't allowed for production use. Switch to a proper provider or to basemap.de (BKG, open licence).

---

## Housekeeping / tech debt (rolling)

- [ ] Real Stadtpuzzeln social links in `settings.js` (still placeholders)
- [ ] 1000 m radius: only once the analysis is faster (see M4 performance)
- [ ] Optional: building footprints overlay for a finer split between living and work
- [ ] Dev environment: `npm install` fails in the Zed shell (EALLOWSCRIPTS). Use a normal terminal, or fix the npm config.

## Open questions for Paul

1. **Printer:** which print shop, and what does it need (bleed, PDF/X, CMYK, paper)? Is it always A6?
2. **Kiosk:** what hardware, browser and printer, and where does it run?
3. **Datasets:** a second page of the same card, or separate cards per theme?
4. **Book:** what format, what level (Stadtteile / Bezirke), what print run?
5. **Shop:** prices, Kleinunternehmer status, who handles postage (you or the printer)?
