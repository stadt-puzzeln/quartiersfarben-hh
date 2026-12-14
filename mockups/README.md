# M3 design mockups

Static HTML/CSS/JS, no build step. Open `index.html` in a browser; each variant opens
full-size (1440 × 900 desktop layout). The thinking behind round 2 is in `KONZEPT.md` (German).

## Round 2 (current)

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
