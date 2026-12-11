/**
 * Basemap configuration.
 *
 * Hamburg deployment: OpenStreetMap raster tiles as the only basemap
 * (plus "none" to view the pure land-use colours).
 *
 * NOTE (production): the default OSM tile servers (`tile.openstreetmap.org`)
 * are rate-limited and their usage policy forbids heavy production use
 * (https://operations.osmfoundation.org/policies/tiles/). Before going live,
 * point `osmTiles` at your own tile cache or a provider that permits your
 * traffic (e.g. MapTiler, Carto, Thunderforest, or a self-hosted OSM raster).
 */

/** @type {const} */
export const BASEMAP_IDS = ["osm", "none"];

/** MapLibre layer ids (raster layers above landuse). */
export const BASEMAP_LAYER_IDS = {
  osm: "basemap-osm",
};

/** OpenStreetMap raster tile template(s). */
export const osmTiles = [
  "https://a.tile.openstreetmap.org/{z}/{x}/{y}.png",
  "https://b.tile.openstreetmap.org/{z}/{x}/{y}.png",
  "https://c.tile.openstreetmap.org/{z}/{x}/{y}.png",
];

/** HTML snippets for the active basemap (shown next to the control). */
export const basemapAttribution = {
  none: "",
  osm: "© <a target='_blank' rel='noopener' href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a>-Mitwirkende",
};
