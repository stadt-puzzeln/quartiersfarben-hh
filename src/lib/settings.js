// Some global settings you may want to adjust when adapting the project to your city

// Load color configuration from JSON file (single source of truth)
import colorConfig from "./colors.json";

export const projectTitle = "Viddelfarven";

/** Browser tab / `<title>` (and default `og:title`). */
export const documentTitle = `${projectTitle} | Hamburg`;

export const og_siteName = "Viddelfarven Hamburg — Stadtpuzzeln";

export const url = "https://viddelfarven.stadtpuzzeln.de/"; //for sharing — TODO: confirm final URL

/** Logo link in the app header (Stadtpuzzeln). Empty while stadtpuzzeln.de is being rebuilt:
 *  the logo is then shown without a link. */
export const brandLogoHref = "";

/** External links in the about piece (forks can override). No website or social media links
 *  for now: stadtpuzzeln.de is being rebuilt; Mastodon may follow. */
export const footerLinks = {
  geoinformation: "https://www.hamburg.de/politik-und-verwaltung/behoerden/bsw/aemter/lgv",
  kiezcolors: "https://kiezcolors.odis-berlin.de/",
  graetzlfarben: "https://cartolab.at/graetzlfarben/",
  githubRepo: "https://github.com/stadt-puzzeln/quartiersfarben-hh",
  /** Stadtpuzzeln on GitHub (organization). */
  socialGithub: "https://github.com/stadt-puzzeln",
};

export const feedbackEmail = "info@stadtpuzzeln.de";

/** Default mailto subject when using the Feedback link. */
export const feedbackSubjectPrefix = "Feedback Viddelfarven Hamburg - ";

/** Desktop sidebar width (px). Must match `lg:w-[…]` on `.sidebar-panel` in `+page.svelte`. */
export const sidebarWidthLgPx = 400;

// App settings and defaults

export const useLocationAsText = true; // Show lat/lng as text on the card

export const defaultTextOnCard = ""; // leave empty to show placeholder text

export const defaultLanguage = "de";

/** When true: Herunterladen + optional Rückseite. When false (`?kiosk`): Drucken only. */
export const printBackUI = true;

export const downloadFilename = "Viddelfarven-Hamburg-Postkarte";

export const backsideSuffix = "-backside";

// Design settings (interim solution as long as Tailwind is used in this project)

export const colors = {
  primary: "#313178",
  secondary: "#9F4305",
}; // set button colors

// Postcard (diagram) settings

export const postcardFooter =
  "stadtpuzzeln.de — Viddelfarven Hamburg"; // leave empty to hide footer

export const labelContrast = 1.3;

/**
 * Postcard trim size in mm (A6). The single source of truth for layout, downloads and
 * printing: everything else derives from these two numbers via `src/lib/postcardFormat.js`.
 * The front is portrait (width × height), the back is the same card turned to landscape.
 */
export const postcardWidth = 105;

export const postcardHeight = 148;

/** Print-shop export options (downloads with "Beschnitt" / crop marks). */
export const printExport = {
  /** Bleed added on every side, in mm. Usually 2–3 mm; confirm with the print shop. */
  bleedMm: 3,
  /** Crop marks: gap between trim corner and mark, and mark length, in mm. */
  cropMarkOffsetMm: 3,
  cropMarkLengthMm: 5,
  /** Raster resolution for PNG downloads. 300 dpi → A6 = 1240 × 1748 px. */
  pngDpi: 300,
};

/**
 * The printed book (/buch): A5 softcover, perfect binding. Inside and cover are separate files.
 * Bleed: printExport.bleedMm. Values to confirm with the print shop.
 */
export const bookPrint = {
  widthMm: 148,
  heightMm: 210,
  /** Full-page cards keep this distance at the spine (the binding hides a few mm) … */
  cardGutterMm: 8,
  /** … and at the outer edge (cutting tolerance). */
  cardOuterMm: 3,
  /** Thickness of one leaf and of the cover card, for the estimated spine width. */
  leafMm: 0.12,
  coverMm: 0.3,
  /** Perfect binding: number of inside pages must be a multiple of this. */
  pageMultiple: 4,
};

export const postcardMargin = 0; // in layout units,

/** Dot marking the location on the front's Hamburg mini-map. */
export const miniMapMarkerColor = "#e3000f";

// Map settings

//should be bigger than city boundingbox, because city boundingbox borders should be possible to be dragged to center of screen, where the landuse analysis takes place
export const mapBounds = [
  [9.6, 53.35], // Southwest coordinates
  [10.4, 53.75], // Northeast coordinates
];

/** MapLibre `center`: [longitude, latitude] — default analysis point until the map moves. */
export const initialMapCenter = [9.9937, 53.5511]; // Hamburg Rathausmarkt

export const initialMapZoom = 13;

export const mapMinZoom = 12;

export const mapMaxZoom = 16.5;

export const analysisRadiusInMeters = 250; // default analysis radius

/** Selectable analysis radii (meters), offered in the map radius control. */
// 1000 m was dropped: ~4× the area of 500 m means far more parcels per move, and
// the turf intersect/area recompute made panning/zooming noticeably sluggish.
export const analysisRadiusOptions = [250, 500];

// Transform JSON structure to match expected format
// Category order (must match the order in JSON palettes)
const CATEGORY_ORDER = [
  "traffic",
  "greenspace",
  "forest",
  "living",
  "building",
  "commerce",
  "water",
  "leisure",
  "industry",
  "other",
];

// Convert palette objects to arrays in the correct order
const PALETTES = {};
for (const [season, palette] of Object.entries(colorConfig.palettes)) {
  PALETTES[season] = CATEGORY_ORDER.map((cat) => palette[cat]);
}

// Base categories from JSON
export const BASE_CATEGORIES = {};
for (const [key, value] of Object.entries(colorConfig.categories)) {
  BASE_CATEGORIES[key] = {
    color: "#", // Will be filled by buildCategoriesForSeason
    name_en: value.name_en,
    name: value.name,
  };
}

// ---- Determine meteorological season (Northern Hemisphere) ----
// Spring: Mar 1–May 31; Summer: Jun 1–Aug 31; Autumn: Sep 1–Nov 30; Winter: Dec 1–Feb 28/29.
export function getSeason(date = new Date()) {
  const m = date.getMonth();
  if (m >= 2 && m <= 4) return "spring";
  if (m >= 5 && m <= 7) return "summer";
  if (m >= 8 && m <= 10) return "autumn";
  return "winter"; // Dec, Jan, Feb
}

// ---- Build categories with colors for a given season or date ----
// Accepts a season string ("spring"|"summer"|"autumn"|"winter") OR a Date.
export function buildCategoriesForSeason(seasonOrDate) {
  const season =
    typeof seasonOrDate === "string" ? seasonOrDate : getSeason(seasonOrDate);
  const palette = PALETTES[season];
  if (!palette) throw new Error(`Unknown season: ${season}`);

  const keys = Object.keys(BASE_CATEGORIES); // stable order
  if (palette.length < keys.length) {
    throw new Error(
      `Palette for ${season} has only ${palette.length} colors, need ${keys.length}.`,
    );
  }

  // Assign colors by category order to ensure deterministic mapping.
  const out = {};
  keys.forEach((key, idx) => {
    out[key] = { ...BASE_CATEGORIES[key], color: palette[idx] };
  });
  return out;
}

// ---- Export seasonal categories for "now" ----
// export const categories = buildCategoriesForSeason(new Date());
// ---- Export seasonal categories for "always" ----
export const categories = buildCategoriesForSeason("always");
// ---- Exprt for every season ----
// export const categories = buildCategoriesForSeason("spring");
// export const categories = buildCategoriesForSeason("summer");
// export const categories = buildCategoriesForSeason("autumn");
// export const categories = buildCategoriesForSeason("winter");

// Landuse tiles settings
export const landuseFieldname = "nutzung";

// ALKIS land uses → categories (loaded from JSON - single source of truth)
export let landuses = {};
for (const [landuse, category] of Object.entries(colorConfig.landuseMapping)) {
  landuses[landuse] = { category: category };
}
