// Word wrapping for plain SVG <text> (no <foreignObject>, so the postcard renders the same
// in browsers, rasterised PNGs and svg2pdf). Measures with a 2D canvas, so the font must be
// loaded; components re-wrap once `loadFonts` resolves.

import { browser } from "$app/environment";

/** @type {CanvasRenderingContext2D | null} */
let ctx = null;

function context() {
  if (!ctx) ctx = document.createElement("canvas").getContext("2d");
  return ctx;
}

/**
 * Greedy word wrap.
 * @param {string} text
 * @param {{ fontSize: number, fontFamily: string, fontWeight?: number | string, maxWidth: number }} opts
 *   fontSize/maxWidth in the same (layout) units
 * @returns {string[]} lines
 */
export function wrapText(text, { fontSize, fontFamily, fontWeight = 400, maxWidth }) {
  const words = String(text ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!browser || !words.length) return words.length ? [words.join(" ")] : [];
  const c = context();
  if (!c) return [words.join(" ")];
  c.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
  const lines = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && c.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Baseline offset from the top of a CSS-style line box (what an HTML block would do).
 * IBM Plex Sans hhea metrics: ascent 1.025 em, descent 0.275 em.
 * @param {number} fontSize
 * @param {number} lineHeight unitless multiplier
 * @param {{ ascent: number, descent: number }} [metrics] em units
 */
export function firstBaseline(
  fontSize,
  lineHeight,
  metrics = { ascent: 1.025, descent: 0.275 },
) {
  return (fontSize * lineHeight) / 2 + ((metrics.ascent - metrics.descent) / 2) * fontSize;
}

/**
 * Resolves once the given CSS font shorthands are loaded (or immediately outside the browser).
 * @param {string[]} fonts e.g. ['15px "IBM Plex Sans Text"']
 */
export async function loadFonts(fonts) {
  if (!browser || !document.fonts?.load) return;
  try {
    await Promise.all(fonts.map((f) => document.fonts.load(f)));
  } catch {
    // measuring with a fallback font is still better than nothing
  }
}

/**
 * Width of a single line of text in layout units (canvas measurement, works for hidden SVGs).
 * @param {string} text
 * @param {{ fontSize: number, fontFamily: string, fontWeight?: number | string }} opts
 */
export function textWidth(text, { fontSize, fontFamily, fontWeight = 400 }) {
  if (!browser) return 0;
  const c = context();
  if (!c) return 0;
  c.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
  return c.measureText(String(text ?? "")).width;
}
