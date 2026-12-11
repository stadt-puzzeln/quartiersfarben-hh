import { landuses, categories, landuseFieldname } from "$lib/settings.js";
import { osmTiles } from "$lib/basemapTiles.js";

const landuseColors = [];
Object.keys(landuses).forEach((key) => {
  landuseColors.push(key);
  landuseColors.push(categories[landuses[key].category].color);
});

const osmAttribution =
  "&copy; <a target='_blank' href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a>-Mitwirkende";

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
      osm: {
        type: "raster",
        tiles: osmTiles,
        tileSize: 256,
        attribution: osmAttribution,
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
        id: "basemap-osm",
        type: "raster",
        source: "osm",
        layout: {
          visibility: "visible",
        },
        paint: {
          "raster-saturation": -1,
          "raster-contrast": 0.1,
          "raster-opacity": 0.7,
        },
        minzoom: 0,
      },
    ],
  };
}
