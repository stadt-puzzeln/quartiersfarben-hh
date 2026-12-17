import { landuses, categories, landuseFieldname } from "$lib/settings.js";
import { THEMES } from "$lib/themes.js";
import { hhTiles, BASEMAP_TILE_SIZE } from "$lib/basemapTiles.js";

const landuseColors = [];
Object.keys(landuses).forEach((key) => {
  landuseColors.push(key);
  landuseColors.push(categories[landuses[key].category].color);
});

const streetColors = [];
for (const [key, c] of Object.entries(THEMES.street.categories)) streetColors.push(key, c.color);

/** Map layer id per theme (only the selected theme's layer is visible, see Map.svelte). */
export const THEME_LAYER_IDS = ["landuse", "street"];

export default function (location) {
  return {
    version: 8,
    name: "orthoPhotos",
    metadata: {},
    transition: {
      duration: 3500,
      delay: 0,
    },
    sources: {
      hh: {
        type: "raster",
        tiles: hhTiles,
        tileSize: BASEMAP_TILE_SIZE,
        // the credit is shown by Map.svelte (basemapAttribution), not MapLibre's control
      },
      "landuse-source": {
        type: "vector",
        tiles: [location + "tiles/{z}/{x}/{y}.pbf"],
        minzoom: 10,
        maxzoom: 14,
      },
      // street space (M4): scripts/etl_street.py + build_tiles.sh (OUT=static/tiles-street)
      "street-source": {
        type: "vector",
        tiles: [location + "tiles-street/{z}/{x}/{y}.pbf"],
        minzoom: 12,
        maxzoom: 14,
      },
    },
    layers: [
      {
        id: "background",
        type: "background",
        paint: {
          "background-color": "#ccc",
        },
      },
      {
        id: "landuse",
        type: "fill",
        source: "landuse-source",
        "source-layer": "landuse-data",
        maxzoom: 24,
        paint: {
          "fill-opacity": 1,
          "fill-color": [
            "match",
            ["to-string", ["get", landuseFieldname]],
            ...landuseColors,
            "#fff",
          ],
        },
      },
      {
        id: "basemap-hh",
        type: "raster",
        source: "hh",
        layout: {
          visibility: "visible",
        },
        paint: {
          // light grey-blue map over the land-use colours: keep its blue water, let the
          // colours show through
          "raster-opacity": 0.62,
        },
        minzoom: 0,
      },
      {
        id: "street",
        type: "fill",
        source: "street-source",
        "source-layer": "street-data",
        layout: { visibility: "none" },
        paint: {
          // above the background map (the street colours are too pale to show through it);
          // translucent so street names stay readable
          "fill-opacity": 0.8,
          "fill-color": ["match", ["get", "kat"], ...streetColors, "#fff"],
        },
      },
    ],
  };
}
