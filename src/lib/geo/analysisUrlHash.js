import { getViewportCenterLngLat } from "./viewportAnalysisCenter.js";
import { modeOfKey } from "$lib/districts.js";
import { THEMES, DEFAULT_THEME } from "$lib/themes.js";
import {
  analysisRadiusInMeters,
  analysisRadiusOptions,
  defaultLanguage,
} from "$lib/settings.js";

// Permalink: everything needed to reproduce a card lives in the URL hash.
//
//   #zoom/lat/lng&r=500&t=Mein%20Kiez&c=1&lang=en
//
// The map part has the same shape as MapLibre's default hash (lat/lng are the analysis
// point). Card parameters follow MapLibre's `&key=value` convention for extra hash fields
// and are only written when they differ from the defaults, so plain links stay short:
//   r     analysis radius in m (one of analysisRadiusOptions; default analysisRadiusInMeters)
//   t     text on the front (default: empty → the Stadtteil name is shown)
//   c     1 = show coordinates on the card
//   lang  "de" | "en" (default defaultLanguage)
//   d     Stadtteil / Bezirk mode (M5): "st:<Stadtteil key>" or "bz:<Bezirk id>"
//         (default: none → circle mode). The map part is then just the current view.
//   th    card theme (M4, see $lib/themes.js), e.g. "street" (default: land use)

const SUPPORTED_LANGS = ["de", "en"];
/** Keeps shared links sane; the front title shrinks to fit anyway. */
const MAX_TEXT_LENGTH = 120;

/**
 * @typedef {{ radius?: number, text?: string, coords?: boolean, lang?: string, district?: string | null, theme?: string }} CardParams
 * @typedef {{ zoom: number, lat: number, lng: number }} MapView
 */

/**
 * @param {string} hashStr window.location.hash
 * @returns {(MapView & CardParams) | (CardParams & { zoom?: undefined }) | null}
 *   map view (if present and valid) plus any valid card parameters
 */
export function parseAnalysisHash(hashStr) {
  const raw = (hashStr || "").replace(/^#/, "").trim();
  if (!raw) return null;
  const [path, ...pairs] = raw.split("&");
  const params = new URLSearchParams(pairs.join("&"));

  /** @type {CardParams} */
  const card = {};
  const r = Number(params.get("r"));
  if (analysisRadiusOptions.includes(r)) card.radius = r;
  if (params.has("t")) card.text = (params.get("t") ?? "").slice(0, MAX_TEXT_LENGTH);
  if (params.has("c")) card.coords = params.get("c") === "1";
  const lang = params.get("lang");
  if (lang && SUPPORTED_LANGS.includes(lang)) card.lang = lang;
  const d = params.get("d");
  if (d && modeOfKey(d)) card.district = d;
  const th = params.get("th");
  if (th && th in THEMES) card.theme = th;

  const parts = path.split("/");
  const [zoom, lat, lng] = parts.slice(0, 3).map((p) => parseFloat(p));
  if (parts.length < 3 || ![zoom, lat, lng].every((n) => Number.isFinite(n))) {
    return Object.keys(card).length ? card : null;
  }
  return { zoom, lat, lng, ...card };
}

/**
 * @param {import('maplibre-gl').Map} map
 * @param {CardParams} [card] current card state; defaults are left out of the hash
 */
export function formatAnalysisHash(map, card = {}) {
  // Precision matches maplibre-gl/src/ui/hash.ts getHashString (non-feedback).
  const zoom = Math.round(map.getZoom() * 100) / 100;
  const [lng, lat] = getViewportCenterLngLat(map);
  const precision = Math.ceil(
    (zoom * Math.LN2 + Math.log(512 / 360 / 0.5)) / Math.LN10
  );
  const m = Math.pow(10, precision);
  const rLng = Math.round(lng * m) / m;
  const rLat = Math.round(lat * m) / m;

  const extra = [];
  if (card.radius && card.radius !== analysisRadiusInMeters) extra.push(`r=${card.radius}`);
  const text = (card.text ?? "").trim();
  if (text) extra.push(`t=${encodeURIComponent(text.slice(0, MAX_TEXT_LENGTH))}`);
  if (card.coords) extra.push("c=1");
  if (card.lang && card.lang !== defaultLanguage) extra.push(`lang=${card.lang}`);
  if (card.district) extra.push(`d=${card.district}`);
  if (card.theme && card.theme !== DEFAULT_THEME) extra.push(`th=${card.theme}`);

  return `#${zoom}/${rLat}/${rLng}${extra.map((e) => `&${e}`).join("")}`;
}
