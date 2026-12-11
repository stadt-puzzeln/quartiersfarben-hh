// Postcard geometry derived from the trim size in settings.js (one source of truth).
//
// Both sides share one SVG unit system: UNITS_PER_MM layout units per millimetre, with the
// short side of the card fixed at 444 units (the historic layout size, so font sizes and
// paddings in the components keep their meaning). With uniform units, an SVG drawn at
// `widthMm × heightMm` maps the viewBox exactly onto the paper, with no letterboxing.

import { postcardWidth, postcardHeight } from "./settings.js";

/** Layout units across the card's short side. */
const SHORT_SIDE_UNITS = 444;

const shortMm = Math.min(postcardWidth, postcardHeight);
const longMm = Math.max(postcardWidth, postcardHeight);

/** SVG layout units per millimetre (front and back). */
export const UNITS_PER_MM = SHORT_SIDE_UNITS / shortMm;

/** @param {number} mm @returns {number} layout units */
export const mmToUnits = (mm) => mm * UNITS_PER_MM;

/**
 * @typedef {{ side: "front" | "back", widthMm: number, heightMm: number, vbW: number, vbH: number }} SideFormat
 */

/** Front: portrait. @type {SideFormat} */
export const FRONT = {
  side: "front",
  widthMm: shortMm,
  heightMm: longMm,
  vbW: SHORT_SIDE_UNITS,
  vbH: longMm * UNITS_PER_MM,
};

/** Back: landscape (the same card turned by 90°). @type {SideFormat} */
export const BACK = {
  side: "back",
  widthMm: longMm,
  heightMm: shortMm,
  vbW: longMm * UNITS_PER_MM,
  vbH: SHORT_SIDE_UNITS,
};

/** @param {"front" | "back"} side */
export const formatForSide = (side) => (side === "back" ? BACK : FRONT);

/** CSS `@page` size for printing the front. Always explicit millimetres: CSS has no `A6`
 *  keyword (the list stops at A5), and Chromium silently drops `size: A6` and falls back
 *  to the default paper (verified 2026-12; that was the old kiosk code). */
export const FRONT_PAGE_SIZE_CSS = `${FRONT.widthMm}mm ${FRONT.heightMm}mm`;
