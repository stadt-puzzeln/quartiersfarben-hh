# M3 design mockups

Static HTML/CSS/JS, no build step. Open `index.html` in a browser: it shows the three variants
side by side, and each one opens full-size (1440 × 900 desktop layout).

| File | Direction |
|---|---|
| `a-plakat.html` | A · Plakat: yellow poster, black ink, hard shadows, condensed caps |
| `b-stadtplan.html` | B · Stadtplan: white, blue, small puzzle-colour accents, rounded |
| `c-zine.html` | C · Zine: riso/overprint, monospace, tape and cut lines |

All three share the structure (`shared.js`, `base.css`): brand bar, title + intro, **theme
switcher** (Flächennutzung active; Straßenbäume/Geschosse "bald", for M4), steps 1–3 (find a
place, design the card, download), map with circle, radius and legend, and the postcard with
tabs for **Vorderseite / Rückseite / "+ Karte 2"** (where a second card would go in M4).

Placeholders: the map is a static screenshot (`assets/map.jpg`), the treemap numbers are
fixed (Hamburg-Altstadt, 250 m), the back side is the M2 export (`assets/back.png`, not restyled).
Fonts: Fira Mono and IBM Plex from `src/assets/fonts`; Archivo / Space Grotesk via Google Fonts
CDN for the mockup only. The real app would self-host whatever is chosen.
Not covered yet: mobile layout, the back side, the address dropdown.
