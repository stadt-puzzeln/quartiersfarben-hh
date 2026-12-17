// Drawing the postcard front (treemap, mini-map, title block) without any store access, so the
// app's PostcardFront and the book (/buch) render identical cards.

import { hierarchy, treemap as treemapLayout, treemapBinary } from "d3-hierarchy";
import { select } from "d3-selection";
import { geoMercator, geoPath } from "d3-geo";
import { categories, postcardMargin } from "$lib/settings.js";
import { FONT_STACK_MONO } from "$lib/fontMono.js";
import { buildTreemapData } from "$lib/postcardTreemap.js";
import { FRONT } from "$lib/postcardFormat.js";
import { textWidth } from "$lib/svgTextWrap.js";
import { mainlandGeometry } from "$lib/districts.js";
import geojson from "$lib/borders.js";
import { miniMapOutline } from "$lib/geo/miniMapOutline.js";

/* Title block (M3 "Zine" look): mono title on a pink highlighter stroke, a light line
   saying what the card shows, coordinates / facts in a dashed blue box. Left-aligned. */
const TEXT_X = 14;
const TITLE_BASELINE = 548;
export const TITLE_FONT_SIZE = 30;
const TITLE_FONT_MIN = 14;
/** Room on the right for the mini-map */
const TITLE_MAX_W = 444 - TEXT_X - 96;
const SUBTITLE_BASELINE = 570;
const COORDS_BASELINE = 604;
const HIGHLIGHT = "#f6c";
const COORDS_COLOR = "#069";
/** Location marker on the mini-map (viewBox units; 3 ≈ 1.4 mm dot on A6) */
const MINI_MAP_MARKER_R = 3;
const MINI_MAP_SIZE = 60;

const width = FRONT.vbW;
const height = FRONT.vbH;

let borders = null;
const miniMapBorders = () => (borders ??= miniMapOutline(geojson()));

function fitTitleSize(text) {
  let size = TITLE_FONT_SIZE;
  while (size > TITLE_FONT_MIN && textWidth(text, { fontSize: size, fontFamily: FONT_STACK_MONO }) > TITLE_MAX_W) {
    size -= 0.5;
  }
  return size;
}

/** The district in d3-geo winding (clockwise exterior rings), mainland only. */
function districtForMiniMap(d) {
  const g = mainlandGeometry(d.geometry);
  return {
    type: "Feature",
    properties: {},
    geometry: { type: "MultiPolygon", coordinates: g.coordinates.map((rings) => rings.map((r) => [...r].reverse())) },
  };
}

/**
 * Appends a new front SVG (treemap + footer + mini-map) to `container`.
 * @param {HTMLElement} container
 * @param {{ sizes: Record<string, { p?: number }> | undefined, lang: string, footer?: string,
 *   district?: { geometry: GeoJSON.Geometry } | null, center?: [number, number] | null,
 *   className?: string, sizeStyle?: boolean }} o
 *   `center` = [lng, lat] of the location dot (circle mode, or tiny districts);
 *   `sizeStyle` false leaves the on-screen size to CSS (the book scales cards to its pages).
 * @returns {import("d3-selection").Selection<SVGSVGElement, unknown, null, undefined>}
 */
export function drawFrontBase(container, { sizes, lang, footer = "", district = null, center = null, className = "postcard inline", sizeStyle = true, cats = categories }) {
  const svg = select(container)
    .append("svg")
    .attr("width", FRONT.widthMm + "mm")
    .attr("height", FRONT.heightMm + "mm")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("xmlns", "http://www.w3.org/2000/svg")
    .attr("class", className)
    // On screen: 1 layout unit = 1 CSS px. Exports set their own size (postcardExport.js).
    // print-color-adjust preserves the background when printing.
    .attr("style", sizeStyle ? `print-color-adjust: exact; width: ${width}px; height: ${height}px;` : "print-color-adjust: exact;");

  svg.append("rect").attr("x", 0).attr("y", 0).attr("width", width).attr("height", height).attr("fill", "#fff");

  const layout = treemapLayout()
    .tile(treemapBinary)
    .size([width - 2 * postcardMargin, height - 112])
    .round(true)
    .paddingOuter(6)
    .paddingInner(8);
  const root = hierarchy(buildTreemapData(sizes, cats, lang));
  layout(root.sum((d) => d.size));

  const cell = svg
    .selectAll("g.cell")
    .data(root.leaves())
    .enter()
    .append("g")
    .attr("class", "cell")
    .attr("transform", (d) => `translate(${d.x0 + postcardMargin},${d.y0 + postcardMargin})`);

  const titleFunc = (d) => `${d.data.label}: ${d.data.size < 2 ? d.data.size.toFixed(1) : Math.round(d.data.size)}%`;
  cell
    .append("rect")
    .attr("width", (d) => d.x1 - d.x0)
    .attr("height", (d) => d.y1 - d.y0)
    .attr("fill", (d) => d.data.color)
    .append("title")
    .text(titleFunc);
  cell
    .append("text")
    .attr("x", (d) => d.x1 - d.x0 - 5)
    .attr("y", (d) => d.y1 - d.y0 - 10)
    .attr("text-anchor", "end")
    .attr("font-family", FONT_STACK_MONO)
    .attr("font-size", 10)
    .text((d) => (d.x1 - d.x0 < 26 || d.y1 - d.y0 < 26 ? undefined : Math.round(d.data.size).toString() + "%"))
    .attr("fill", "#000000")
    .style("cursor", "default")
    .append("title")
    .text(titleFunc);

  svg
    .append("text")
    .attr("transform", `translate(${width / 2},${height * 0.95})`)
    .attr("text-anchor", "middle")
    .attr("font-family", FONT_STACK_MONO)
    .attr("font-size", 9)
    .attr("fill", "#1b1b1b")
    .text(footer);

  const outline = miniMapBorders();
  const map = svg.append("g").attr("class", "mini-map");
  const projection = geoMercator().fitSize([MINI_MAP_SIZE, MINI_MAP_SIZE], outline);
  const path = geoPath().projection(projection);
  map
    .selectAll("path")
    .data(outline.features)
    .enter()
    .append("path")
    .attr("d", path)
    .attr("stroke", "#1b1b1b")
    .attr("fill", "none")
    .attr("stroke-width", 0.7)
    .attr("stroke-opacity", 1)
    .attr("vector-effect", "non-scaling-stroke");

  // Stadtteil/Bezirk: the district itself, filled pink.
  let districtTiny = false;
  if (district) {
    const shape = districtForMiniMap(district);
    const [[bx0, by0], [bx1, by1]] = path.bounds(shape);
    // small Stadtteile are a speck at this scale: mark them with the dot as well
    districtTiny = Math.max(bx1 - bx0, by1 - by0) < 6;
    map
      .append("path")
      .attr("class", "mini-map-district")
      .attr("d", path(shape))
      .attr("fill", "#f6c")
      .attr("stroke", "#1b1b1b")
      .attr("stroke-width", 0.6)
      .attr("vector-effect", "non-scaling-stroke");
  }

  // Dot for the location: the analysis circle itself would be < 1 px at this scale.
  const marker = (district && !districtTiny) || !center ? null : projection([Number(center[0]), Number(center[1])]);
  if (marker) {
    map
      .append("circle")
      .attr("class", "mini-map-marker")
      .attr("cx", marker[0])
      .attr("cy", marker[1])
      .attr("r", MINI_MAP_MARKER_R)
      .attr("fill", "#fff")
      .attr("stroke", "#1b1b1b")
      .attr("stroke-width", 1);
    map.append("circle").attr("cx", marker[0]).attr("cy", marker[1]).attr("r", 1.2).attr("fill", "#1b1b1b");
  }

  // Park in bottom-right, inside postcard margin
  map.attr(
    "transform",
    `translate(${width - postcardMargin - MINI_MAP_SIZE - 10},
                   ${height - postcardMargin - MINI_MAP_SIZE - 10})`,
  );
  return svg;
}

/**
 * (Re)draws title, subtitle and the coordinates / facts line below the treemap.
 * @param {import("d3-selection").Selection<SVGSVGElement, unknown, null, undefined>} svg
 * @param {{ title?: string, subtitle?: string, facts?: string }} o  facts: "" = no box
 */
export function drawFrontTitle(svg, { title = "", subtitle = "", facts = "" }) {
  if (!svg) return;
  svg.selectAll(".title-block").remove();
  const g = svg.append("g").attr("class", "title-block");
  if (title) {
    const size = fitTitleSize(title);
    const w = textWidth(title, { fontSize: size, fontFamily: FONT_STACK_MONO });
    g.append("rect")
      .attr("x", TEXT_X - 4)
      .attr("y", TITLE_BASELINE - size * 0.42)
      .attr("width", w + 8)
      .attr("height", size * 0.5)
      .attr("fill", HIGHLIGHT)
      .attr("opacity", 0.75)
      .attr("transform", `rotate(-0.6 ${TEXT_X} ${TITLE_BASELINE})`);
    g.append("text")
      .attr("class", "title-text")
      .attr("x", TEXT_X)
      .attr("y", TITLE_BASELINE)
      .attr("font-family", FONT_STACK_MONO)
      .attr("font-size", size)
      .attr("fill", "#1b1b1b")
      .text(title);
  }
  g.append("text")
    .attr("x", TEXT_X)
    .attr("y", SUBTITLE_BASELINE)
    .attr("font-family", FONT_STACK_MONO)
    .attr("font-size", 12)
    .attr("fill", "#1b1b1b")
    .text(subtitle);
  if (facts) {
    const fs = 10.5;
    const w = textWidth(facts, { fontSize: fs, fontFamily: FONT_STACK_MONO });
    g.append("rect")
      .attr("x", TEXT_X - 6)
      .attr("y", COORDS_BASELINE - fs - 3)
      .attr("width", w + 12)
      .attr("height", fs + 9)
      .attr("fill", "none")
      .attr("stroke", COORDS_COLOR)
      .attr("stroke-width", 1)
      .attr("stroke-dasharray", "3 2");
    g.append("text")
      .attr("class", "coordinates-text")
      .attr("x", TEXT_X)
      .attr("y", COORDS_BASELINE)
      .attr("font-family", FONT_STACK_MONO)
      .attr("font-size", fs)
      .attr("fill", COORDS_COLOR)
      .text(facts);
  }
}
