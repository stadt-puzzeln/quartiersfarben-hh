import intersect from "@turf/intersect";
import area from "@turf/area";
import bbox from "@turf/bbox";
import booleanPointInPolygon from "@turf/boolean-point-in-polygon";

/**
 * @param {[number, number, number, number]} a [minLng, minLat, maxLng, maxLat]
 * @param {[number, number, number, number]} b
 */
function bboxesOverlap(a, b) {
  return !(a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]);
}

/**
 * Sutherland–Hodgman: clips one closed ring to an axis-aligned box. Cheap, and it cuts long
 * features (road parcels run for kilometres) down to the analysis box before the exact clip,
 * whose cost grows with the vertex count.
 * @param {number[][]} ring
 * @param {[number, number, number, number]} box
 */
function clipRingToBox(ring, box) {
  let out = ring;
  for (let edge = 0; edge < 4; edge++) {
    const input = out;
    out = [];
    if (!input.length) break;
    const inside = (p) =>
      edge === 0 ? p[0] >= box[0] : edge === 1 ? p[0] <= box[2] : edge === 2 ? p[1] >= box[1] : p[1] <= box[3];
    const cut = (p, q) => {
      if (edge < 2) {
        const x = edge === 0 ? box[0] : box[2];
        return [x, p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0])];
      }
      const y = edge === 2 ? box[1] : box[3];
      return [p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]), y];
    };
    for (let i = 0; i < input.length; i++) {
      const p = input[i];
      const prev = input[(i + input.length - 1) % input.length];
      if (inside(p)) {
        if (!inside(prev)) out.push(cut(prev, p));
        out.push(p);
      } else if (inside(prev)) {
        out.push(cut(prev, p));
      }
    }
  }
  if (out.length < 3) return null;
  const [f, l] = [out[0], out[out.length - 1]];
  if (f[0] !== l[0] || f[1] !== l[1]) out.push(f);
  return out.length >= 4 ? out : null;
}

/** Polygon/MultiPolygon clipped to `box` (rings that vanish are dropped), or null. */
function clipGeometryToBox(geometry, box) {
  const polys = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.type === "MultiPolygon" ? geometry.coordinates : [];
  const clipped = [];
  for (const rings of polys) {
    const outer = clipRingToBox(rings[0], box);
    if (!outer) continue;
    const holes = rings.slice(1).map((r) => clipRingToBox(r, box)).filter(Boolean);
    clipped.push([outer, ...holes]);
  }
  if (!clipped.length) return null;
  return { type: "MultiPolygon", coordinates: clipped };
}

/**
 * Pixel bounding box on the map for `queryRenderedFeatures`, padded slightly.
 * @param {import('maplibre-gl').Map} map
 * @param {import('geojson').Polygon | import('geojson').MultiPolygon} polygonGeom
 * @returns {[[number, number], [number, number]]}
 */
function screenBBoxForAnalysisPolygon(map, polygonGeom) {
  const box = bbox({ type: "Feature", geometry: polygonGeom, properties: {} });
  const corners = [
    [box[0], box[1]],
    [box[2], box[1]],
    [box[2], box[3]],
    [box[0], box[3]],
  ];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [lng, lat] of corners) {
    const p = map.project([lng, lat]);
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const pad = 4;
  return [
    [minX - pad, minY - pad],
    [maxX + pad, maxY + pad],
  ];
}

/**
 * Area per category inside `polygonGeom`, from the features rendered on the theme's layer.
 * @param {import('maplibre-gl').Map} map
 * @param {import('geojson').Polygon | import('geojson').MultiPolygon} polygonGeom
 * @param {{ layer: string, categoryOf: (props: any) => string | undefined }} theme see $lib/themes.js
 */
export default function (map, polygonGeom, theme) {
  const sizes = {};
  let sumSizes = 0;

  const analysisBbox = bbox({
    type: "Feature",
    geometry: polygonGeom,
    properties: {},
  });

  const circle = { type: "Feature", geometry: polygonGeom, properties: {} };
  // The circle polygon lies inside the ellipse that fills its bbox: a feature bbox that misses
  // this ellipse misses the circle, without clipping.
  const cx = (analysisBbox[0] + analysisBbox[2]) / 2;
  const cy = (analysisBbox[1] + analysisBbox[3]) / 2;
  const rx = (analysisBbox[2] - analysisBbox[0]) / 2;
  const ry = (analysisBbox[3] - analysisBbox[1]) / 2;
  const missesCircle = (b) => {
    const dx = (Math.max(b[0], Math.min(cx, b[2])) - cx) / rx;
    const dy = (Math.max(b[1], Math.min(cy, b[3])) - cy) / ry;
    return dx * dx + dy * dy > 1;
  };
  const screenBbox = screenBBoxForAnalysisPolygon(map, polygonGeom);
  const landuse = map.getLayer(theme.layer)
    ? map.queryRenderedFeatures(screenBbox, { layers: [theme.layer] })
    : [];

  landuse.forEach(function (feature) {
    const category = theme.categoryOf(feature.properties);
    if (!category) return;

    const fb = bbox(feature);
    if (!bboxesOverlap(analysisBbox, fb) || missesCircle(fb)) return;

    // Fast path: the analysis circle is convex, so a feature whose bbox corners all lie inside
    // it lies inside it as a whole and needs no clipping (most features at 500 m; the clipping
    // was the bulk of the time). Its own area is the same as the clipped one.
    const inside =
      booleanPointInPolygon([fb[0], fb[1]], circle) &&
      booleanPointInPolygon([fb[2], fb[3]], circle) &&
      booleanPointInPolygon([fb[0], fb[3]], circle) &&
      booleanPointInPolygon([fb[2], fb[1]], circle);
    if (inside) {
      const size = area(feature);
      sizes[category] = { m: (sizes[category]?.m ?? 0) + size };
      sumSizes += size;
      return;
    }

    const trimmed = clipGeometryToBox(feature.geometry, analysisBbox);
    if (!trimmed) return;
    const intersection = intersect({
      type: "FeatureCollection",
      features: [circle, { type: "Feature", geometry: trimmed, properties: {} }],
    });
    if (intersection) {
      const size = area(intersection);
      if (!sizes[category]) {
        sizes[category] = {};
        sizes[category].m = size;
      } else {
        sizes[category].m += size;
      }
      sumSizes += size;
    }
  });
  Object.keys(sizes).forEach(function (key) {
    sizes[key].p = (sizes[key].m / sumSizes) * 100;
  });

  return { sizes, sumSizes };
}
