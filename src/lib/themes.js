// Card themes (M4): what the colours on the card stand for. Each theme brings its own
// categories (order = treemap/legend order), a vector-tile layer on the map and a way to read
// a feature's category, so the live analysis (getLanduseSizes), the map key, both card sides and
// the exports all follow the selected theme (store `theme` in stores.js).
import { categories as landuseCategories, landuses, landuseFieldname } from "./settings.js";
import street from "./themes/street.json";

/** @typedef {Record<string, { name: string, name_en: string, color: string }>} Categories */

/** @type {Categories} */
const streetCategories = {};
for (const [key, c] of Object.entries(street.categories)) {
  streetCategories[key] = { name: c.name, name_en: c.name_en, color: c.color };
}

export const THEMES = {
  landuse: {
    id: "landuse",
    categories: landuseCategories,
    /** MapLibre layer that is queried for the analysis (see mapStyle.js) */
    layer: "landuse",
    /** @param {Record<string, any> | null | undefined} props */
    categoryOf: (props) => landuses[props?.[landuseFieldname]]?.category,
  },
  // "Wem gehört die Straße?": Feinkartierung Straße, merged per category by scripts/etl_street.py
  street: {
    id: "street",
    categories: streetCategories,
    layer: "street",
    categoryOf: (props) => (props?.kat in streetCategories ? props.kat : undefined),
  },
};

export const DEFAULT_THEME = "landuse";

/** @param {string | null | undefined} id */
export const themeOf = (id) => THEMES[id] ?? THEMES[DEFAULT_THEME];
