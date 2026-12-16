import { browser } from "$app/environment";
import { get } from "svelte/store";
import destination from "@turf/destination";
import { getViewportCenterLngLat } from "$lib/geo/viewportAnalysisCenter.js";
import {
  analysisMap,
  circleRadius,
  postcardBackMapDiskReady,
  analysisMode,
  selectedDistrict,
} from "$lib/stores.js";
import { PIE_OUTER_R } from "$lib/postcardBackPie.js";
import { UNITS_PER_MM } from "$lib/postcardFormat.js";
import { mainlandGeometry, geometryBounds, DISTRICT_LAYER_IDS } from "$lib/districts.js";

/** Stadtteil/Bezirk mode: the map clip on the back fits this box (layout units, see
 *  PostcardBack.svelte). Larger side at print resolution: */
export const DISTRICT_BOX = { x: 22, y: 60, w: 140, h: 214 };

/** Raster size of the live (on-screen) map disk snapshot. */
const LIVE_PX = 256;

/** Downloads/prints: twice the 300 dpi print resolution, so the disk stays crisp. */
const EXPORT_DISK_DPI = 600;
const DISK_DIAMETER_MM = (2 * PIE_OUTER_R) / UNITS_PER_MM;
export const EXPORT_DISK_PX = Math.round((DISK_DIAMETER_MM / 25.4) * EXPORT_DISK_DPI);
const EXPORT_DISTRICT_PX = Math.round((Math.max(DISTRICT_BOX.w, DISTRICT_BOX.h) / UNITS_PER_MM / 25.4) * EXPORT_DISK_DPI);

/** Never push the WebGL canvas beyond this pixel ratio (MapLibre also clamps to maxCanvasSize). */
const MAX_EXPORT_PIXEL_RATIO = 4;

function nextFrames(n = 2) {
  return new Promise((resolve) => {
    let i = 0;
    function step() {
      if (i >= n) {
        resolve();
        return;
      }
      i++;
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  });
}

/** @param {import('maplibre-gl').Map} map @param {number} radiusMeters */
function circleOnScreen(map, radiusMeters) {
  const center = getViewportCenterLngLat(map);
  const cooUp = destination(center, radiusMeters, 90, {
    units: "meters",
  }).geometry.coordinates;
  const rightPoints = map.project(cooUp);
  const centerPoints = map.project(center);
  return {
    rCss: Math.abs(rightPoints.x - centerPoints.x),
    cx: centerPoints.x,
    cy: centerPoints.y,
  };
}

/** Resolves on the map's next `idle`, or after `timeoutMs` (tiles may keep loading). */
function waitForIdle(map, timeoutMs = 2000) {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      map.off("idle", done);
      resolve();
    };
    const timer = setTimeout(done, timeoutMs);
    map.once("idle", done);
    map.triggerRepaint();
  });
}

/**
 * Temporarily renders the map at a higher pixel ratio so the circle has at least
 * `targetPx` device pixels across, runs `fn`, then restores the previous ratio.
 * @template T
 * @param {import('maplibre-gl').Map} map
 * @param {number} radiusMeters
 * @param {number} targetPx
 * @param {() => Promise<T>} fn
 * @returns {Promise<T>}
 */
async function withPixelRatioForCircle(map, radiusMeters, targetPx, fn) {
  return withPixelRatio(map, 2 * circleOnScreen(map, radiusMeters).rCss, targetPx, fn);
}

/** Like {@link withPixelRatioForCircle}, for something `sizeCss` CSS px across. */
async function withPixelRatio(map, sizeCss, targetPx, fn) {
  const before = map.getPixelRatio();
  const rCss = sizeCss / 2;
  const sourcePx = 2 * rCss * before;
  if (!rCss || sourcePx >= targetPx || typeof map.setPixelRatio !== "function") {
    return fn();
  }
  const wanted = Math.min(MAX_EXPORT_PIXEL_RATIO, (before * targetPx) / sourcePx);
  map.setPixelRatio(wanted);
  try {
    await waitForIdle(map);
    return await fn();
  } finally {
    // `undefined` restores the default (devicePixelRatio) if the app never set one.
    map.setPixelRatio(before === window.devicePixelRatio ? undefined : before);
  }
}

/**
 * Renders the current map view inside the analysis circle (same geometry as the overlay)
 * to a PNG data URL — the colored disk + white ring + center marker, like on screen.
 *
 * Requires the map to be created with `canvasContextAttributes: { preserveDrawingBuffer: true }`.
 *
 * @param {import('maplibre-gl').Map} map
 * @param {number} circleRadiusMeters
 * @param {number} [outPx] output size (square)
 * @returns {Promise<string | null>} data URL or null if not ready / tainted / clipped
 */
export async function captureMapCircleAsPngDataUrl(
  map,
  circleRadiusMeters,
  outPx = LIVE_PX,
) {
  if (!map?.getCanvas || typeof map.loaded !== "function" || !map.loaded()) {
    return null;
  }

  await nextFrames(2);

  const EXPORT_PX = outPx;
  const { rCss, cx, cy } = circleOnScreen(map, circleRadiusMeters);

  const container = map.getContainer();
  const cw = container.clientWidth;
  const ch = container.clientHeight;
  if (!cw || !ch || !rCss) return null;

  const mapCanvas = map.getCanvas();
  const scaleX = mapCanvas.width / cw;
  const scaleY = mapCanvas.height / ch;

  const sx = (cx - rCss) * scaleX;
  const sy = (cy - rCss) * scaleY;
  const sw = 2 * rCss * scaleX;
  const sh = 2 * rCss * scaleY;

  if (sw < 2 || sh < 2) return null;

  const out = document.createElement("canvas");
  out.width = EXPORT_PX;
  out.height = EXPORT_PX;
  const ctx = out.getContext("2d");
  if (!ctx) return null;

  ctx.save();
  ctx.beginPath();
  ctx.arc(EXPORT_PX / 2, EXPORT_PX / 2, EXPORT_PX / 2, 0, 2 * Math.PI);
  ctx.clip();

  try {
    ctx.drawImage(mapCanvas, sx, sy, sw, sh, 0, 0, EXPORT_PX, EXPORT_PX);
  } catch {
    ctx.restore();
    return null;
  }
  ctx.restore();

  const lineW = Math.max(1.5, EXPORT_PX * 0.008);
  ctx.strokeStyle = "rgba(255,255,255,1)";
  ctx.lineWidth = lineW;
  ctx.beginPath();
  ctx.arc(
    EXPORT_PX / 2,
    EXPORT_PX / 2,
    EXPORT_PX / 2 - lineW / 2,
    0,
    2 * Math.PI,
  );
  ctx.stroke();

  const dotOuter = Math.max(3, EXPORT_PX * 0.028);
  const dotInner = Math.max(1.5, EXPORT_PX * 0.014);
  ctx.beginPath();
  ctx.arc(EXPORT_PX / 2, EXPORT_PX / 2, dotOuter, 0, 2 * Math.PI);
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(EXPORT_PX / 2, EXPORT_PX / 2, dotInner, 0, 2 * Math.PI);
  ctx.fillStyle = "rgba(0,0,0,0.85)";
  ctx.fill();

  try {
    return out.toDataURL("image/png");
  } catch {
    return null;
  }
}

/** Outer rings of the (mainland) district in screen px, and their bounding box. */
function districtOnScreen(map, geometry) {
  const g = mainlandGeometry(geometry);
  const rings = g.coordinates.map((poly) => poly[0].map((c) => map.project(c)));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rings)
    for (const p of r) {
      x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
    }
  return { rings, x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

/**
 * Stadtteil/Bezirk mode: the map inside the district outline as a PNG (transparent outside),
 * `outPx` on its longer side. Null if the district isn't fully on screen.
 */
export async function captureMapDistrictAsPngDataUrl(map, geometry, outPx = LIVE_PX) {
  // (no map.loaded() check: at Bezirk zoom the tiles take a while; a partly loaded map is
  // better than no picture, and the live card re-captures once the map is idle)
  if (!map?.getCanvas) return null;
  await nextFrames(2);
  const container = map.getContainer();
  const cw = container.clientWidth, ch = container.clientHeight;
  const { rings, x0, y0, x1, y1, w, h } = districtOnScreen(map, geometry);
  if (!cw || !ch || w < 2 || h < 2) return null;
  if (x0 < -1 || y0 < -1 || x1 > cw + 1 || y1 > ch + 1) return null;

  const mapCanvas = map.getCanvas();
  const sx = mapCanvas.width / cw, sy = mapCanvas.height / ch;
  const k = outPx / Math.max(w, h);
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(w * k));
  out.height = Math.max(1, Math.round(h * k));
  const ctx = out.getContext("2d");
  if (!ctx) return null;
  ctx.beginPath();
  for (const r of rings) {
    r.forEach((p, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, (p.x - x0) * k, (p.y - y0) * k));
    ctx.closePath();
  }
  ctx.clip();
  try {
    ctx.drawImage(mapCanvas, x0 * sx, y0 * sy, w * sx, h * sy, 0, 0, out.width, out.height);
    return out.toDataURL("image/png");
  } catch {
    return null;
  }
}

/** Resolves once a running camera animation (fitBounds after a selection) has ended. */
function waitForMoveEnd(map) {
  return map.isMoving() ? new Promise((r) => map.once("moveend", r)) : Promise.resolve();
}

/**
 * District clip at print resolution: frames the district if needed, hides the overlay
 * (veil, outlines) and renders at a higher pixel ratio for the capture.
 */
async function captureDistrictForExport(map, d) {
  await waitForMoveEnd(map);
  const container = map.getContainer();
  const pos = districtOnScreen(map, d.geometry);
  if (pos.x0 < 0 || pos.y0 < 0 || pos.x1 > container.clientWidth || pos.y1 > container.clientHeight) {
    map.fitBounds(geometryBounds(mainlandGeometry(d.geometry)), { padding: 30, duration: 0 });
  }
  const visible = DISTRICT_LAYER_IDS.filter((id) => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
  visible.forEach((id) => map.setLayoutProperty(id, "visibility", "none"));
  try {
    await waitForIdle(map);
    const { w, h } = districtOnScreen(map, d.geometry);
    return await withPixelRatio(map, Math.max(w, h), EXPORT_DISTRICT_PX, () =>
      captureMapDistrictAsPngDataUrl(map, d.geometry, EXPORT_DISTRICT_PX),
    );
  } finally {
    visible.forEach((id) => map.setLayoutProperty(id, "visibility", "visible"));
  }
}

/**
 * Map disk at print resolution ({@link EXPORT_DISK_PX}) for downloads/prints. Renders the map
 * at a higher pixel ratio for the capture if the on-screen circle is too small. Returns the
 * image instead of touching the live postcard, so a live re-capture can't overwrite it.
 * @returns {Promise<string | null>} PNG data URL, or null if the map isn't ready
 */
export async function captureMapDiskForExport() {
  if (!browser) return null;
  const map = get(analysisMap);
  const r = get(circleRadius);
  if (!map || r == null) return null;
  const d = get(selectedDistrict);
  if (get(analysisMode) !== "circle") return d ? captureDistrictForExport(map, d) : null;
  return withPixelRatioForCircle(map, r, EXPORT_DISK_PX, () =>
    captureMapCircleAsPngDataUrl(map, r, EXPORT_DISK_PX),
  );
}

/**
 * Writes the live map disk into {@link PostcardBack.svelte}’s raster &lt;image&gt; (if present).
 * @returns {Promise<boolean>} true if a PNG data URL was applied
 */
export async function applyMapDiskToPostcardBackImage(retry = true) {
  if (!browser) return false;
  const img = document.querySelector("#postcardBack #postcard-back-map-disk");
  if (!img) {
    postcardBackMapDiskReady.set(false);
    return false;
  }

  const map = get(analysisMap);
  const r = get(circleRadius);
  if (!map || r == null) {
    img.removeAttribute("href");
    return false;
  }

  let url;
  if (get(analysisMode) !== "circle") {
    const d = get(selectedDistrict);
    if (!d) return false;
    // wait for the camera to frame the new district, then for its tiles
    await waitForMoveEnd(map);
    await waitForIdle(map, 2500);
    if (get(selectedDistrict) !== d) return false; // a newer selection takes over
    url = await captureMapDistrictAsPngDataUrl(map, d.geometry);
    if (retry && !map.loaded()) {
      // tiles were still loading: take the picture once more when they're in (only once,
      // waitForIdle repaints the map and would otherwise keep this going)
      map.once("idle", () => {
        if (get(selectedDistrict) === d && get(analysisMode) === d.mode) applyMapDiskToPostcardBackImage(false);
      });
    }
  } else {
    url = await captureMapCircleAsPngDataUrl(map, r);
  }
  if (url) {
    img.setAttribute("href", url);
    const pie = document.querySelector("#postcard-back-landuse-pie");
    if (pie) pie.replaceChildren();
    postcardBackMapDiskReady.set(true);
    return true;
  }
  img.removeAttribute("href");
  postcardBackMapDiskReady.set(false);
  return false;
}
