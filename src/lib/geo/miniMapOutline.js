import { mapBounds } from "$lib/settings.js";

/**
 * Prepares the city boundary for the postcard mini-map (d3-geo).
 *
 * 1. d3-geo expects clockwise exterior rings, the opposite of GeoJSON / RFC 7946.
 *    With RFC winding, d3 reads every polygon as "the whole globe minus Hamburg",
 *    so `fitSize` fits the entire world and the city shrinks to nothing.
 *    Reversing every ring (exteriors and holes) fixes this.
 * 2. Polygons entirely outside `mapBounds` are dropped. For Hamburg these are
 *    Neuwerk and Scharhörn in the North Sea (≈ 8.4° E): keeping them would squeeze
 *    the mainland into a third of the inset, and the analysis point can't go there.
 *
 * @param {GeoJSON.FeatureCollection} featureCollection RFC 7946 polygons / multipolygons
 * @returns {GeoJSON.FeatureCollection} MultiPolygons with d3-geo winding
 */
export function miniMapOutline(featureCollection) {
  const [[west, south], [east, north]] = mapBounds;
  const insideBounds = ([lng, lat]) =>
    lng >= west && lng <= east && lat >= south && lat <= north;

  return {
    type: "FeatureCollection",
    features: featureCollection.features.map((feature) => {
      const { type, coordinates } = feature.geometry;
      const polygons = type === "Polygon" ? [coordinates] : coordinates;
      const kept = polygons
        .filter((rings) => rings[0].some(insideBounds))
        .map((rings) => rings.map((ring) => [...ring].reverse()));
      return {
        ...feature,
        geometry: { type: "MultiPolygon", coordinates: kept },
      };
    }),
  };
}
