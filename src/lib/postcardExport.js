// Postcard downloads (SVG / PNG / PDF) and kiosk printing.
//
// One pipeline for every output:
//   1. sideSvg()   – a detached, self-contained copy of the front or back SVG
//   2. frameSvg()  – page geometry: trim size from postcardFormat.js, optional bleed + crop marks
//   3. output      – serialise (SVG), rasterise at printExport.pngDpi (PNG), or svg2pdf (PDF)
// Sizes come from settings.js via postcardFormat.js; nothing here hardcodes millimetres.

import { browser } from "$app/environment";
import { get } from "svelte/store";
import firaMonoCss from "$assets/postcard-back-font-fira-mono.txt?raw";
import plexSansCss from "$assets/postcard-back-plex-sans-only.css.txt?raw";
import firaMonoTtfUrl from "$assets/fonts/FiraMono.ttf?url";
import plexTextTtfUrl from "$assets/fonts/IBMPlexSansText.ttf?url";
import plexBoldTtfUrl from "$assets/fonts/IBMPlexSansBold.ttf?url";
import { areaSizes, svg as frontSvgStore } from "./stores.js";
import {
  categories,
  printExport,
  downloadFilename,
  backsideSuffix,
  og_siteName,
} from "./settings.js";
import { renderLandusePieIntoGroup } from "./postcardBackPie.js";
import { captureMapDiskForExport } from "./postcardMapDisk.js";
import { formatForSide, UNITS_PER_MM, FRONT_PAGE_SIZE_CSS } from "./postcardFormat.js";

const SVG_NS = "http://www.w3.org/2000/svg";

/** @typedef {"front" | "back"} Side */
/** @typedef {"svg" | "png" | "pdf"} ExportFormat */
/** @typedef {{ bleed?: boolean, cropMarks?: boolean }} PrintOptions */

// ---------------------------------------------------------------------------
// 1. Self-contained SVG per side
// ---------------------------------------------------------------------------

/**
 * Inlines raster (and vector) &lt;image href&gt; targets as data URLs for offline SVG.
 */
async function inlineExternalImagesInSvg(svgEl) {
  if (!browser || !svgEl) return;
  const images = svgEl.querySelectorAll("image");
  for (const img of images) {
    const href =
      img.getAttribute("href") || img.getAttribute("xlink:href") || "";
    if (!href || href.startsWith("data:")) continue;
    const url = href.startsWith("http")
      ? href
      : new URL(href, window.location.origin).href;
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const blob = await res.blob();
      img.setAttribute("href", await blobToDataUrl(blob));
      img.removeAttribute("xlink:href");
    } catch (e) {
      console.warn("postcard export: could not inline image", href, e);
    }
  }
}

/** Web fonts each side uses, embedded as @font-face data URLs (SVG and PNG downloads). */
const SIDE_FONT_CSS = {
  front: firaMonoCss,
  back: `${firaMonoCss}\n${plexSansCss}`,
};

/**
 * Replaces any @font-face styles in `svgEl` with the side's embedded fonts, so the file
 * renders identically without the app (and as an <img> when rasterising to PNG).
 * @param {SVGSVGElement} svgEl
 * @param {Side} side
 */
function embedFonts(svgEl, side) {
  svgEl.querySelectorAll("style").forEach((s) => {
    if (!s.textContent?.trim() || s.textContent.includes("@font-face")) s.remove();
  });
  const defs = document.createElementNS(SVG_NS, "defs");
  const style = document.createElementNS(SVG_NS, "style");
  style.setAttribute("type", "text/css");
  style.textContent = SIDE_FONT_CSS[side];
  defs.appendChild(style);
  svgEl.insertBefore(defs, svgEl.firstChild);
}

/**
 * Detached copy of one postcard side, ready for export: fonts embedded, images inlined,
 * no screen-only state (running fade-in transitions, hidden fallbacks, mobile border).
 * @param {Side} side
 * @returns {Promise<SVGSVGElement | null>}
 */
async function sideSvg(side) {
  if (side === "back") {
    const live = document.getElementById("postcardBack");
    if (!live) return null;
    // Map disk at print resolution, written into the copy only (the live card keeps its
    // low-res preview, and its debounced re-captures can't race with the export).
    const diskUrl = await captureMapDiskForExport();
    const clone = /** @type {SVGSVGElement} */ (live.cloneNode(true));
    clone.removeAttribute("id");
    const disk = clone.querySelector("#postcard-back-map-disk");
    const pie = clone.querySelector("#postcard-back-landuse-pie");
    if (diskUrl && disk) {
      disk.setAttribute("href", diskUrl);
      disk.setAttribute("opacity", "1");
      pie?.parentElement?.remove(); // hidden fallback group
    } else {
      // No map snapshot (map not ready / WebGL unavailable): land-use donut instead.
      disk?.remove();
      if (pie) {
        renderLandusePieIntoGroup(pie, get(areaSizes), categories);
        pie.parentElement?.setAttribute("visibility", "visible");
      }
    }
    await inlineExternalImagesInSvg(clone);
    embedFonts(clone, "back");
    return clone;
  }

  const live = get(frontSvgStore)?.node?.();
  if (!live) return null;
  const clone = /** @type {SVGSVGElement} */ (live.cloneNode(true));
  clone.classList.remove("border");
  // d3 fades cells/labels in; an export during the transition would catch them half-transparent.
  clone.querySelectorAll("[style]").forEach((el) => {
    if (el instanceof SVGElement || el instanceof HTMLElement) el.style.removeProperty("opacity");
  });
  clone.querySelectorAll(".title-text").forEach((el) => el.removeAttribute("opacity"));
  embedFonts(clone, "front");
  return clone;
}

// ---------------------------------------------------------------------------
// 2. Page geometry: trim size, bleed, crop marks
// ---------------------------------------------------------------------------

/**
 * Margin around the trim box in mm: bleed, or room for crop marks outside the bleed.
 * @param {PrintOptions} opts
 */
function pageMarginMm({ bleed, cropMarks }) {
  const bleedMm = bleed ? printExport.bleedMm : 0;
  if (!cropMarks) return { bleedMm, marginMm: bleedMm, markStartMm: 0 };
  const markStartMm = Math.max(bleedMm, printExport.cropMarkOffsetMm);
  return { bleedMm, marginMm: markStartMm + printExport.cropMarkLengthMm, markStartMm };
}

/**
 * Sets the SVG's page size and viewBox (mm), extends the background into the bleed and
 * draws crop marks. Mutates and returns `svgEl`.
 * @param {SVGSVGElement} svgEl
 * @param {Side} side
 * @param {PrintOptions} [opts]
 * @returns {{ svgEl: SVGSVGElement, widthMm: number, heightMm: number }}
 */
function frameSvg(svgEl, side, opts = {}) {
  const fmt = formatForSide(side);
  const { bleedMm, marginMm, markStartMm } = pageMarginMm(opts);
  const m = marginMm * UNITS_PER_MM;
  const widthMm = fmt.widthMm + 2 * marginMm;
  const heightMm = fmt.heightMm + 2 * marginMm;

  svgEl.setAttribute("viewBox", `${-m} ${-m} ${fmt.vbW + 2 * m} ${fmt.vbH + 2 * m}`);
  svgEl.setAttribute("width", `${widthMm}mm`);
  svgEl.setAttribute("height", `${heightMm}mm`);
  svgEl.setAttribute("style", "print-color-adjust: exact; -webkit-print-color-adjust: exact;");

  // Card background = its first full-size rect; the bleed continues it.
  const bgFill =
    [...svgEl.querySelectorAll(":scope > rect")]
      .find((r) => Number(r.getAttribute("width")) >= fmt.vbW - 1)
      ?.getAttribute("fill") || "#fff";

  const before = svgEl.firstChild;
  const rect = (x, y, w, h, fill) => {
    const r = document.createElementNS(SVG_NS, "rect");
    Object.entries({ x, y, width: w, height: h, fill }).forEach(([k, v]) =>
      r.setAttribute(k, String(v)),
    );
    svgEl.insertBefore(r, before);
  };

  if (m > 0) {
    // Paper outside the bleed (crop-mark area) is plain white.
    rect(-m, -m, fmt.vbW + 2 * m, fmt.vbH + 2 * m, "#fff");
  }
  if (bleedMm > 0) {
    const b = bleedMm * UNITS_PER_MM;
    rect(-b, -b, fmt.vbW + 2 * b, fmt.vbH + 2 * b, bgFill);
  }

  if (opts.cropMarks) {
    const g = document.createElementNS(SVG_NS, "g");
    g.setAttribute("class", "crop-marks");
    g.setAttribute("stroke", "#000");
    g.setAttribute("stroke-width", String(0.25 * (25.4 / 72) * UNITS_PER_MM)); // 0.25 pt
    const s = markStartMm * UNITS_PER_MM;
    const e = (markStartMm + printExport.cropMarkLengthMm) * UNITS_PER_MM;
    const line = (x1, y1, x2, y2) => {
      const l = document.createElementNS(SVG_NS, "line");
      Object.entries({ x1, y1, x2, y2 }).forEach(([k, v]) => l.setAttribute(k, String(v)));
      g.appendChild(l);
    };
    for (const [x, dx] of [[0, -1], [fmt.vbW, 1]]) {
      for (const [y, dy] of [[0, -1], [fmt.vbH, 1]]) {
        line(x + dx * s, y, x + dx * e, y); // horizontal, outside the trim edge
        line(x, y + dy * s, x, y + dy * e); // vertical
      }
    }
    svgEl.appendChild(g);
  }

  return { svgEl, widthMm, heightMm };
}

/**
 * @param {Side} side
 * @param {PrintOptions} [opts]
 */
async function framedSide(side, opts) {
  const svgEl = await sideSvg(side);
  if (!svgEl) return null;
  return { side, ...frameSvg(svgEl, side, opts) };
}

// ---------------------------------------------------------------------------
// 3. Outputs
// ---------------------------------------------------------------------------

/** @param {SVGSVGElement} svgEl */
function serializeSvg(svgEl) {
  return new XMLSerializer().serializeToString(svgEl);
}

/** @param {Blob} blob @returns {Promise<string>} */
function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onloadend = () => resolve(/** @type {string} */ (r.result));
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

/** @param {Blob} blob @param {string} filename */
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const mmToPx = (mm, dpi) => Math.round((mm / 25.4) * dpi);

// --- PNG ---------------------------------------------------------------------

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Adds a pHYs chunk so the PNG reports its print resolution (e.g. 300 dpi) instead of 72/96.
 * @param {ArrayBuffer} buf canvas PNG
 * @param {number} dpi
 */
function pngWithDpi(buf, dpi) {
  const src = new Uint8Array(buf);
  const IHDR_END = 8 + 25; // signature + IHDR chunk
  const hasPhys = new TextDecoder("latin1")
    .decode(src.subarray(0, Math.min(src.length, 256)))
    .includes("pHYs");
  if (hasPhys) return src;
  const ppm = Math.round(dpi / 0.0254);
  const chunk = new Uint8Array(21);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4); // "pHYs"
  view.setUint32(8, ppm);
  view.setUint32(12, ppm);
  chunk[16] = 1; // unit: metre
  view.setUint32(17, crc32(chunk.subarray(4, 17)));
  const out = new Uint8Array(src.length + chunk.length);
  out.set(src.subarray(0, IHDR_END), 0);
  out.set(chunk, IHDR_END);
  out.set(src.subarray(IHDR_END), IHDR_END + chunk.length);
  return out;
}

/**
 * Rasterises a framed SVG at the print resolution.
 * @param {{ svgEl: SVGSVGElement, widthMm: number, heightMm: number }} page
 * @param {number} dpi
 * @returns {Promise<Blob>}
 */
async function rasterizeToPng({ svgEl, widthMm, heightMm }, dpi) {
  const w = mmToPx(widthMm, dpi);
  const h = mmToPx(heightMm, dpi);
  // Intrinsic size = target size, so the browser rasterises the vector at full resolution.
  svgEl.setAttribute("width", String(w));
  svgEl.setAttribute("height", String(h));
  const url = URL.createObjectURL(
    new Blob([serializeSvg(svgEl)], { type: "image/svg+xml;charset=utf-8" }),
  );
  try {
    const img = new Image();
    img.decoding = "sync";
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error("postcard export: SVG could not be rasterised"));
      img.src = url;
    });
    await img.decode().catch(() => {});
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png"),
    );
    return new Blob([pngWithDpi(await blob.arrayBuffer(), dpi)], { type: "image/png" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

// --- PDF ---------------------------------------------------------------------

/** jsPDF needs TTF; these are the postcard's web fonts converted by scripts/extract_pdf_fonts.py. */
const PDF_FONTS = [
  { family: "Fira Mono", file: "FiraMono.ttf", url: firaMonoTtfUrl },
  { family: "IBM Plex Sans Text", file: "IBMPlexSansText.ttf", url: plexTextTtfUrl },
  { family: "IBM Plex Sans Bold", file: "IBMPlexSansBold.ttf", url: plexBoldTtfUrl },
];

/** @type {Promise<{ file: string, family: string, base64: string }[]> | null} */
let pdfFontsPromise = null;

function loadPdfFonts() {
  pdfFontsPromise ??= Promise.all(
    PDF_FONTS.map(async (f) => {
      const res = await fetch(f.url);
      if (!res.ok) throw new Error(`postcard export: font ${f.file} not found`);
      const dataUrl = await blobToDataUrl(await res.blob());
      return { ...f, base64: dataUrl.slice(dataUrl.indexOf(",") + 1) };
    }),
  ).catch((e) => {
    pdfFontsPromise = null;
    throw e;
  });
  return pdfFontsPromise;
}

/**
 * Vector PDF, one page per framed side, each page exactly the framed size in mm.
 * @param {{ svgEl: SVGSVGElement, widthMm: number, heightMm: number }[]} pages
 * @returns {Promise<Blob>}
 */
async function buildPdf(pages) {
  const [{ jsPDF }, { svg2pdf }, fonts] = await Promise.all([
    import("jspdf"),
    import("svg2pdf.js"),
    loadPdfFonts(),
  ]);
  const orientation = (p) => (p.widthMm > p.heightMm ? "landscape" : "portrait");
  const doc = new jsPDF({
    unit: "mm",
    format: [pages[0].widthMm, pages[0].heightMm],
    orientation: orientation(pages[0]),
    compress: true,
  });
  for (const f of fonts) {
    doc.addFileToVFS(f.file, f.base64);
    doc.addFont(f.file, f.family, "normal");
  }
  doc.setProperties({ title: `${og_siteName} – Postkarte`, creator: og_siteName });

  // svg2pdf reads <style> sheets from the DOM; mount pages off-screen while converting.
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = "position:fixed;left:-10000px;top:0;width:0;height:0;overflow:hidden";
  document.body.appendChild(host);
  try {
    for (const [i, page] of pages.entries()) {
      if (i > 0) doc.addPage([page.widthMm, page.heightMm], orientation(page));
      // @font-face blocks are for browsers only; the PDF uses the TTFs registered above.
      page.svgEl.querySelectorAll("style").forEach((s) => {
        if (s.textContent?.includes("@font-face")) s.remove();
      });
      host.replaceChildren(page.svgEl);
      await svg2pdf(page.svgEl, doc, {
        x: 0,
        y: 0,
        width: page.widthMm,
        height: page.heightMm,
      });
    }
  } finally {
    host.remove();
  }
  return doc.output("blob");
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * @param {Side} side
 * @param {PrintOptions} opts
 * @param {string} ext
 */
function fileName(side, opts, ext) {
  const print = opts.bleed || opts.cropMarks ? "-print" : "";
  const back = side === "back" ? backsideSuffix : "";
  return `${downloadFilename}${back}${print}.${ext}`;
}

/**
 * Downloads the postcard.
 * @param {{ format: ExportFormat, sides: "front" | "back" | "both" } & PrintOptions} opts
 *   format "pdf" + sides "both" → one PDF (page 1 front, page 2 back); SVG/PNG → one file per side
 */
export async function downloadPostcard({ format, sides, bleed = false, cropMarks = false }) {
  if (!browser) return;
  const print = { bleed, cropMarks };
  /** @type {Side[]} */
  const list = sides === "both" ? ["front", "back"] : [sides];
  const pages = [];
  for (const side of list) {
    const page = await framedSide(side, print);
    if (page) pages.push(page);
  }
  if (!pages.length) return;

  if (format === "pdf") {
    const blob = await buildPdf(pages);
    downloadBlob(blob, fileName(pages.length > 1 ? "front" : pages[0].side, print, "pdf"));
    return;
  }
  for (const page of pages) {
    const blob =
      format === "png"
        ? await rasterizeToPng(page, printExport.pngDpi)
        : new Blob([serializeSvg(page.svgEl)], { type: "image/svg+xml;charset=utf-8" });
    downloadBlob(blob, fileName(page.side, print, format));
  }
}

// --- Kiosk printing ----------------------------------------------------------

/**
 * Prints from a one-page iframe document (no extra tab, no blank page 2). The page size is
 * requested via CSS `@page`; whether the printer obeys depends on its paper settings
 * (see docs/kiosk.md).
 * @param {string} svgMarkup framed SVG (width/height in mm)
 */
function printFromIsolatedFrame(svgMarkup) {
  const fmt = formatForSide("front");
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText = `position:fixed;left:-10000px;top:0;width:${fmt.widthMm}mm;height:${fmt.heightMm}mm;border:0;margin:0;padding:0`;
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  if (!win) {
    iframe.remove();
    return;
  }

  const doc = win.document;
  doc.open();
  doc.write(
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title></title><style>
      @page { size: ${FRONT_PAGE_SIZE_CSS}; margin: 0; }
      html, body { margin: 0; padding: 0; width: ${fmt.widthMm}mm; height: ${fmt.heightMm}mm; overflow: hidden; }
      body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
      svg { display: block; width: ${fmt.widthMm}mm; height: ${fmt.heightMm}mm; }
    </style></head><body>${svgMarkup}</body></html>`,
  );
  doc.close();

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    win.onafterprint = null;
    iframe.remove();
  };
  win.onafterprint = cleanup;

  // Embedded fonts must be decoded before printing, or the card prints in a fallback font.
  const fontsReady = doc.fonts?.ready ?? Promise.resolve();
  Promise.race([fontsReady, new Promise((r) => setTimeout(r, 1500))]).then(() => {
    requestAnimationFrame(() => {
      win.focus();
      win.print();
      setTimeout(cleanup, 1200);
    });
  });
}

/** Opens the print dialog (or prints silently in kiosk browsers) for the postcard front. */
export async function printPostcardFront() {
  if (!browser) return;
  const page = await framedSide("front", {});
  if (!page) return;
  printFromIsolatedFrame(serializeSvg(page.svgEl));
}
