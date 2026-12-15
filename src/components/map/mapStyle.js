import { landuses, categories, landuseFieldname } from "$lib/settings.js";
import { hhTiles, BASEMAP_TILE_SIZE } from "$lib/basemapTiles.js";

const landuseColors = [];
Object.keys(landuses).forEach((key) => {
  landuseColors.push(key);
  landuseColors.push(categories[landuses[key].category].color);
});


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
    ],
  };
}
