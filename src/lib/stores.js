import { writable, readable, derived } from "svelte/store";
import * as settings from "./settings.js";
import { DEFAULT_THEME, themeOf } from "./themes.js";

export let areaSizes = writable();
export let circleRadius = writable();
export let svg = writable();
export let totalSize = writable(0);
export let mapCenter = writable();
export let basemapId = writable("hh");
export let locationText = writable();
export let useLocationAsText = writable(settings.useLocationAsText);
export let lang = writable(settings.defaultLanguage);
export let newBounds = writable();
export let showBack = writable(false);
export let printBackUI = writable(settings.printBackUI);
export let screenHeight = writable();
export let isMobile = writable(true);
export let screenWidth = writable(0);
export let textVis = writable(settings.defaultTextOnCard);
export let showCoordinates = writable(false); // Toggle to show/hide coordinates on postcard

/** Set by Map.svelte for postcard export: live MapLibre map instance or null */
export let analysisMap = writable(null);

/** True when the postcard back shows a raster snapshot of the map analysis circle */
export let postcardBackMapDiskReady = writable(false);

/** What the card shows (M5): "circle" around the map centre, a whole "stadtteil" or "bezirk". */
export let analysisMode = writable("circle");

/** Selected district in Stadtteil/Bezirk mode (see $lib/districts.js), or null */
export let selectedDistrict = writable(null);

/** districts.json once loaded (see loadDistricts), or null */
export let districtData = writable(null);

/** Card theme (M4, see $lib/themes.js): "landuse" | "street" */
export let theme = writable(DEFAULT_THEME);

/** Categories of the selected theme (treemap, legend, pie) */
export const themeCategories = derived(theme, (t) => themeOf(t).categories);
