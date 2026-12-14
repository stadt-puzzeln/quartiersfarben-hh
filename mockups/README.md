# M3 design mockups

Static HTML/CSS/JS, no build step. Open `index.html` in a browser; each variant opens
full-size (1440 × 900 desktop layout). The thinking behind round 2 is in `KONZEPT.md` (German).

## Round 4 (current)

Paul picked the jigsaw-piece steps from I and the map/postcard elements of C (round 1).
`j-puzzle-zine.html`: steps as interlocking pieces on dotted paper (active piece in its logo
colour, multiply, offset), C's overprinted wordmark, double-dashed circle with veil, radius under
yellow tape, legend as paper labels, postcard taped on with tabs, pink-highlighted mono title and
dashed coordinates box. No puzzle marker and no assembling animation (not picked).
Refinement 1: the pieces form a full-height column flush with the left edge (brand piece, steps 1–3,
project piece with the Kiezcolors → Grätzlfarben → Quartierfarben → Hamburg lineage, data credits and
legal links); the last piece stretches to the viewport height.
Refinement 2: `zine.js` renders the postcard front and a new back side in the Zine look (shared by
desktop and mobile); `j-postkarte.html` shows both sides large; `j-mobile.html` is the phone layout
(header piece, map, swipeable horizontal strip of pieces, taped postcard thumbnail that opens full
screen, back rotated 90°). URL params: `?s=1..4`, `?card=front|back`, `?clean=1` (hides the mockup switcher).

## Round 3

Paul's feedback on rounds 1–2: everything looked like either the "AI classic" (black-bordered
input boxes, all square) or Material-ish modern, nothing individual. Round 3 derives the controls
from an idea instead of styling form widgets. Font: Libre Franklin (Google Fonts) stands in for the
brand font Acumin (Adobe); map marker = the puzzle piece from the Stadtpuzzeln style guide.
These pages don't use `common.css`; they share only `common.js` (`renderCard` now takes `font`
and `marker: "puzzle"`, plus `piecePath()` for jigsaw outlines).

| File | Idea |
|---|---|
| `g-kartenblatt.html` | G · Kartenblatt: the page is a printed map sheet; sheet name = title, scale bar = radius, legend = result, inset map = postcard, print note = download; circle drawn like a B-Plan boundary |
| `h-farbkarte.html` | H · Farbkarte: take a round colour sample of the city; result = paint fan (one chip per land use), postcard = sample card, shade number = postcode |
| `i-puzzle.html` | I · Puzzle: the three steps are interlocking jigsaw pieces, the active one in its logo colour; the postcard reassembles from flying pieces when the place changes |

## Round 2

| File | Idea |
|---|---|
| `d-sucher.html` | D · Sucher: today's sidebar + map layout, drawn in the logo's language (viewfinder corners, offset colour fields) |
| `e-werkbank.html` | E · Werkbank: the postcard is the centrepiece on a "table", the map is the viewfinder next to it, steps run along the bottom |
| `f-quartier.html` | F · Das Quartier spricht: the UI takes on the place's colours (share strip, sentence, ranked shares; accent = dominant land use) |

Shared: `common.css` (wordmark, viewfinder corners `.vf`, offset-fill buttons `.ink`, CTA, map,
flip card) and `common.js` (`window.QF2`: categories, example places, treemap + postcard front
renderer, sentence, mockup-only place switcher at the top).

Placeholders: the map is a static screenshot (`assets/map.jpg`). Hamburg-Altstadt uses real
numbers; Volksdorf and Wilhelmsburg are invented. The back side is still the M2 export
(`assets/back.png`). Not covered yet: mobile layout, the back side design, the address dropdown.

## Round 1

`round1/`: A Plakat, B Stadtplan, C Zine (rejected: brand colours as large surfaces clash with
the land-use colours, and they were skins rather than ideas).
