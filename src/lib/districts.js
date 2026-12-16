// Stadtteil / Bezirk mode (M5): land-use shares per district, precomputed by
// scripts/district_stats.py into static/districts.json (rebuilt daily by CI).
//
// A selected district is identified by a key: "st:<stadtteil_schluessel>" or "bz:<bezirk id>".
// The same key goes into the permalink (#…&d=st:02609).

import { base } from "$app/paths";
import { mapBounds } from "$lib/settings.js";

/** @typedef {"circle" | "stadtteil" | "bezirk"} AnalysisMode */
/**
 * @typedef {{ key: string, mode: "stadtteil" | "bezirk", id: string, name: string,
 *   bezirk?: string, bezirkName?: string, m2: number,
 *   sizes: Record<string, { m: number, p: number }>,
 *   geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon }} District
 */

export const MODES = /** @type {const} */ (["circle", "stadtteil", "bezirk"]);

/** MapLibre layers of the district mode (Map.svelte); hidden for the export snapshot. */
export const DISTRICT_LAYER_IDS = ["district-veil", "district-hit", "district-lines", "district-sel-ink", "district-sel-white"];
const PREFIX = { stadtteil: "st", bezirk: "bz" };

/** @type {Promise<{ stadtteile: District[], bezirke: District[], hamburg: { m2: number, sizes: District["sizes"] }, updated: string }> | null} */
let loading = null;

/** Loads districts.json once (≈ 300 kB, ≈ 100 kB gzipped). */
export function loadDistricts() {
  if (!loading) {
    loading = fetch(`${base}/districts.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`districts.json: HTTP ${r.status}`);
        return r.json();
      })
      .then((json) => {
        const conv = (fc, mode) =>
          fc.features.map((f) => ({
            ...f.properties,
            key: `${PREFIX[mode]}:${f.properties.id}`,
            mode,
            geometry: f.geometry,
          }));
        return {
          updated: json.updated,
          /** all of Hamburg: { m2, sizes } (the book's Hamburg card) */
          hamburg: json.hamburg,
          stadtteile: conv(json.stadtteile, "stadtteil").sort((a, b) => a.name.localeCompare(b.name, "de")),
          bezirke: conv(json.bezirke, "bezirk").sort((a, b) => a.name.localeCompare(b.name, "de")),
        };
      })
      .catch((e) => {
        loading = null; // allow a retry
        throw e;
      });
  }
  return loading;
}

/** @param {"stadtteil" | "bezirk"} mode */
export const districtsOf = (data, mode) => (mode === "bezirk" ? data.bezirke : data.stadtteile);

/** @returns {District | undefined} */
export function findDistrict(data, key) {
  if (!data || !key) return undefined;
  const mode = key.startsWith("bz:") ? "bezirk" : "stadtteil";
  return districtsOf(data, mode).find((d) => d.key === key);
}

/** "bz:2" → "bezirk", "st:…" → "stadtteil", anything else → null */
export function modeOfKey(key) {
  if (typeof key !== "string") return null;
  if (/^st:[\w-]+$/.test(key)) return "stadtteil";
  if (/^bz:[\w-]+$/.test(key)) return "bezirk";
  return null;
}

const polygonsOf = (g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);

/**
 * The geometry without polygons outside the map bounds (Neuwerk/Scharhörn in the North Sea,
 * part of Hamburg-Mitte), so a Bezirk is framed on the mainland. Unchanged if nothing is left
 * (the Stadtteil Neuwerk itself).
 * @returns {GeoJSON.MultiPolygon}
 */
export function mainlandGeometry(g) {
  const [[w, s], [e, n]] = mapBounds;
  const inside = ([x, y]) => x >= w && x <= e && y >= s && y <= n;
  const all = polygonsOf(g);
  const kept = all.filter((rings) => rings[0].some(inside));
  return { type: "MultiPolygon", coordinates: kept.length ? kept : all };
}

/** [[w, s], [e, n]] of a geometry */
export function geometryBounds(g) {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const rings of polygonsOf(g))
    for (const [x, y] of rings[0]) {
      if (x < w) w = x;
      if (x > e) e = x;
      if (y < s) s = y;
      if (y > n) n = y;
    }
  return [[w, s], [e, n]];
}

/** Ray casting on the outer rings (good enough to pick the district under a point). */
export function containsPoint(g, [x, y]) {
  return polygonsOf(g).some((rings) => {
    let inside = false;
    const r = rings[0];
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  });
}

/** 2 841 000 m² → "2,8 km²" (one decimal below 10 km²) */
export function formatKm2(m2, lang = "de") {
  const km2 = m2 / 1e6;
  const digits = km2 < 10 ? 1 : 0;
  return `${km2.toLocaleString(lang === "en" ? "en-GB" : "de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits })} km²`;
}

/** Default card title: "Ottensen", "Bezirk Altona" */
export function districtTitle(d, appText) {
  if (!d) return "";
  return d.mode === "bezirk" ? appText.district.bezirkTitle.replace("{name}", d.name) : d.name;
}

/** Facts line for the card and the map: "Bezirk Altona · 2,8 km²", "14 Stadtteile · 78 km²" */
export function districtFacts(d, data, appText, lang) {
  if (!d) return "";
  const a = formatKm2(d.m2, lang);
  if (d.mode === "bezirk") {
    const n = data ? data.stadtteile.filter((s) => s.bezirk === d.id).length : "";
    return appText.district.factsBezirk.replace("{n}", String(n)).replace("{a}", a);
  }
  return appText.district.factsStadtteil.replace("{b}", d.bezirkName ?? "").replace("{a}", a);
}
