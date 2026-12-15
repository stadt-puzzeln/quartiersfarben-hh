/**
 * Background map.
 *
 * "GeoBasisKarten Hamburg, grau-blau" by the LGV (Landesbetrieb Geoinformation und Vermessung),
 * Datenlizenz Deutschland – Namensnennung 2.0: free for commercial use (printed postcards
 * included) with attribution, also on the card (see PostcardBack.svelte).
 *
 * There is no WMTS for it, so MapLibre requests WMS GetMap tiles in Web Mercator. 512 px tiles
 * halve the number of requests and cut fewer labels at tile edges. The map only covers Hamburg
 * (plus a small margin), like the land-use data.
 *
 * Alternative with the same licence terms (CC BY 4.0) and all of Germany, as a fast tile cache:
 * basemap.de Web Raster grau
 * https://sgx.geodatenzentrum.de/wmts_basemapde/tile/1.0.0/de_basemapde_web_raster_grau/default/GLOBAL_WEBMERCATOR/{z}/{y}/{x}.png
 * (attribution "© GeoBasis-DE / BKG (<year>) CC BY 4.0").
 */

/** @type {const} */
export const BASEMAP_IDS = ["hh", "none"];

/** Default basemap id (store default in stores.js). */
export const DEFAULT_BASEMAP_ID = "hh";

/** MapLibre layer ids (raster layers above landuse). */
export const BASEMAP_LAYER_IDS = {
  hh: "basemap-hh",
};

export const BASEMAP_TILE_SIZE = 512;

/** WMS GetMap as a Web Mercator tile source. */
export const hhTiles = [
  "https://geodienste.hamburg.de/HH_WMS_Geobasiskarten_GB?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap" +
    "&LAYERS=geobasiskarten_graublau&STYLES=&CRS=EPSG:3857&BBOX={bbox-epsg-3857}" +
    `&WIDTH=${BASEMAP_TILE_SIZE}&HEIGHT=${BASEMAP_TILE_SIZE}&FORMAT=image/png`,
];

/** Credit shown next to the basemap control (HTML). */
const LGV_CREDIT =
  "© <a target='_blank' rel='noopener' href='https://www.hamburg.de/politik-und-verwaltung/behoerden/behoerde-fuer-stadtentwicklung-und-wohnen/aemter-und-landesbetrieb/landesbetrieb-geoinformation-und-vermessung'>Freie und Hansestadt Hamburg, LGV</a>, " +
  "<a target='_blank' rel='noopener' href='https://www.govdata.de/dl-de/by-2-0' style='white-space:nowrap'>dl-de/by-2-0</a>";

/** HTML snippets for the active basemap (shown next to the control). The land-use data is LGV too. */
export const basemapAttribution = {
  none: LGV_CREDIT,
  hh: LGV_CREDIT,
};

/** Plain-text credit for the printed card (map disk + land-use data, both LGV). */
export const CARD_CREDIT = "Karte & Daten: © FHH, LGV · dl-de/by-2-0";
export const CARD_CREDIT_EN = "Map & data: © FHH, LGV · dl-de/by-2-0";
