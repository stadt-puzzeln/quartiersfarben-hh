<!--
  Postcard back, M3 design "Puzzle × Zine" (mockups/j-postkarte.html).
  Left: logo, the map disk with a dashed ring and a strip of tape, the land uses inside the
  circle as paper labels, the question (last line highlighted). Right: greeting, stamp box,
  dotted address lines, QR + URL + blurb. Plain SVG text (no foreignObject) for svg2pdf.
-->
<script>
  import { base } from "$app/paths";
  import { browser } from "$app/environment";
  import { onMount } from "svelte";
  import {
    areaSizes,
    lang,
    postcardBackMapDiskReady,
    textVis,
    locationText,
    analysisMode,
    selectedDistrict,
  } from "$lib/stores.js";
  import { geoMercator, geoPath } from "d3-geo";
  import { mainlandGeometry } from "$lib/districts.js";
  import { categories } from "$lib/settings";
  import { BACK } from "$lib/postcardFormat.js";
  import { wrapText, textWidth, loadFonts } from "$lib/svgTextWrap.js";
  import {
    PIE_OUTER_R,
    renderLandusePieIntoGroup,
  } from "$lib/postcardBackPie.js";
  import { applyMapDiskToPostcardBackImage, DISTRICT_BOX as DB } from "$lib/postcardMapDisk.js";
  import { CARD_CREDIT, CARD_CREDIT_EN } from "$lib/basemapTiles.js";

  import firaMonoCss from "$assets/postcard-back-font-fira-mono.txt?raw";
  import archivoCss from "$assets/postcard-font-archivo.txt?raw";

  import en from "$locales/en.json";
  import de from "$locales/de.json";

  /** Landscape; the viewBox maps exactly onto the trim size (see postcardFormat.js). */
  const W = BACK.vbW;
  const H = BACK.vbH;
  const MID = W / 2;
  /** Outer margin in layout units (≈ 5.2 mm) */
  const M = 22;

  const INK = "#1b1b1b";
  const PINK = "#f6c";
  const BLUE = "#069";
  const TAPE = "rgba(255, 204, 0, 0.75)";
  const MONO = '"Fira Mono", ui-monospace, monospace';
  const DISPLAY = '"Archivo ExtraBold", sans-serif';

  /** Logo: horizontal Stadtpuzzeln lockup */
  const LOGO_ASPECT = 689.8 / 183.9; // viewBox of stadtpuzzeln-logo-horizontal.svg
  const LOGO_H = 30;

  /** Map disk */
  const R = PIE_OUTER_R;
  const CX = M + R;
  const CY = 196;

  /** Land-use labels next to the disk */
  const LABEL_X = CX + R + 12;
  const LABEL_W = MID - M - LABEL_X;
  const LABEL_H = 15;
  const LABEL_STEP = 19;
  const LABEL_FS = 7.2;

  /** Question */
  const Q_SIZE = 17;
  const Q_LH = 21;

  /** Right half */
  const RX = MID + M;
  const STAMP_W = 66;
  const STAMP_H = 82;
  const ADDR_Y = [180, 222, 264];
  const QR = 64;
  const PROMO_X = RX + QR + 10;
  const PROMO_W = W - M - PROMO_X;
  const URL_SIZE = 8.5;
  const BLURB_SIZE = 6.6;
  const BLURB_LH = 9;

  $: appText = $lang === "en" ? en : de;

  let fontsLoaded = 0;
  /** @type {SVGDefsElement} */
  let fontDefs;
  onMount(() => {
    // The embedded @font-face rules are added from JS: Svelte copies a nested style
    // element's content verbatim (no {@html}), and the preprocessor would parse it as
    // component CSS. Once in the DOM they also register the fonts for the page, which
    // wrapText() needs to measure lines.
    const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
    style.setAttribute("type", "text/css");
    style.textContent = `${firaMonoCss}\n${archivoCss}`;
    fontDefs.replaceChildren(style);
    loadFonts([`${Q_SIZE}px "Archivo ExtraBold"`, `${LABEL_FS}px "Fira Mono"`]).then(
      () => (fontsLoaded += 1),
    );
  });

  /** Land uses inside the circle (same ≥ 1 % rule as the treemap), largest first. */
  $: labels = Object.entries(categories)
    .map(([key, c]) => ({ key, color: c.color, name: $lang === "en" ? c.name_en : c.name, p: $areaSizes?.[key]?.p ?? 0 }))
    .filter((d) => Math.round(d.p) >= 1)
    .sort((a, b) => b.p - a.p);
  $: labelTop = CY - (labels.length * LABEL_STEP - (LABEL_STEP - LABEL_H)) / 2;

  $: qLines = (fontsLoaded,
  wrapText(appText.postcard?.back?.headline, { fontSize: Q_SIZE, fontFamily: DISPLAY, maxWidth: MID - M - M - 4 }));
  /** Baseline of the question's last line; the source line (Kiezcolors) sits below it. */
  const Q_BASE = H - M - 16;
  $: qTop = Q_BASE - (qLines.length - 1) * Q_LH;
  $: lastLineW = (fontsLoaded, textWidth(qLines[qLines.length - 1] ?? "", { fontSize: Q_SIZE, fontFamily: DISPLAY }));

  $: placeName = ($textVis && $textVis.trim()) || $locationText || "Hamburg";
  $: placeSize = (fontsLoaded, Math.min(14, (14 * (W - M - STAMP_W - 14 - RX)) / Math.max(1, textWidth(placeName, { fontSize: 14, fontFamily: MONO }))));

  /** Stadtteil/Bezirk mode: map clip in the district's shape instead of the disk. */
  $: district = $analysisMode !== "circle" && $selectedDistrict?.mode === $analysisMode ? $selectedDistrict : null;
  /** Outline in the same Web Mercator framing as the snapshot (both centred in the box). */
  $: districtPath = district ? districtOutline(district) : "";
  function districtOutline(d) {
    const g = mainlandGeometry(d.geometry);
    // d3-geo wants clockwise exterior rings (the opposite of GeoJSON)
    const f = { type: "Feature", properties: {},
      geometry: { type: "MultiPolygon", coordinates: g.coordinates.map((rings) => [[...rings[0]].reverse()]) } };
    const projection = geoMercator().fitExtent([[DB.x, DB.y], [DB.x + DB.w, DB.y + DB.h]], f);
    return geoPath(projection)(f) ?? "";
  }

  $: blurb = district
    ? (appText.postcard?.back?.promoBlurbDistrict ?? "").replace("{name}", district.name)
    : appText.postcard?.back?.promoBlurb;
  $: blurbLines = (fontsLoaded,
  wrapText(blurb, { fontSize: BLURB_SIZE, fontFamily: MONO, maxWidth: PROMO_W }));
  $: blurbTop = H - M - (blurbLines.length - 1) * BLURB_LH;
  $: urlBaseline = blurbTop - BLURB_LH - 4;

  let pieGroup;
  let diskDebounce;

  $: if (browser && $areaSizes !== undefined) {
    clearTimeout(diskDebounce);
    diskDebounce = setTimeout(() => {
      applyMapDiskToPostcardBackImage();
    }, 260);
  }

  $: if (browser && pieGroup && !$postcardBackMapDiskReady) {
    renderLandusePieIntoGroup(pieGroup, $areaSizes, categories);
  }
</script>

<svg
  encoding="UTF-8"
  version="1.0"
  width="{BACK.widthMm}mm"
  height="{BACK.heightMm}mm"
  viewBox="0 0 {W} {H}"
  xmlns="http://www.w3.org/2000/svg"
  xmlns:xlink="http://www.w3.org/1999/xlink"
  id="postcardBack"
  style="print-color-adjust: exact;"
>
  <rect x="0" y="0" width={W} height={H} fill="#fff" />

  <defs bind:this={fontDefs} />

  <!-- Dashed fold between message and address side -->
  <line x1={MID} y1={M} x2={MID} y2={H - M} stroke={INK} stroke-width="0.8" stroke-dasharray="4 3" />

  <!-- Left: logo -->
  <image
    href="{base}/stadtpuzzeln-logo-horizontal.svg"
    x={M}
    y={M - 2}
    width={LOGO_H * LOGO_ASPECT}
    height={LOGO_H}
    preserveAspectRatio="xMinYMin meet"
  />

  <!-- Map disk (raster snapshot) or land-use donut fallback, dashed ring outside, tape.
       Stadtteil/Bezirk: the snapshot in the district's shape with a dashed outline. -->
  <image
    id="postcard-back-map-disk"
    x={district ? DB.x : CX - R}
    y={district ? DB.y : CY - R}
    width={district ? DB.w : 2 * R}
    height={district ? DB.h : 2 * R}
    preserveAspectRatio={district ? "xMidYMid meet" : "xMidYMid slice"}
    opacity={$postcardBackMapDiskReady ? 1 : 0}
  />
  <g visibility={$postcardBackMapDiskReady ? "hidden" : "visible"}>
    <g id="postcard-back-landuse-pie" bind:this={pieGroup} transform="translate({CX}, {CY})" />
  </g>
  {#if district}
    <path d={districtPath} fill="none" stroke={INK} stroke-width="1.2" stroke-dasharray="4 3" stroke-linejoin="round" />
  {:else}
    <circle cx={CX} cy={CY} r={R + 3.5} fill="none" stroke={INK} stroke-width="1.2" stroke-dasharray="4 3" />
  {/if}
  <!-- Licence credit (dl-de/by-2-0) for the map disk and the land-use data -->
  <text x={M} y={CY + R + 22} font-family={MONO} font-size="6" fill="#555"
    >{$lang === "en" ? CARD_CREDIT_EN : CARD_CREDIT}</text
  >
  {#if district}
    <rect x={DB.x + DB.w - 64} y={DB.y - 8} width="58" height="14" fill={TAPE}
      transform="rotate(-6 {DB.x + DB.w - 35} {DB.y - 1})" />
  {:else}
    <rect
      x={CX + R * 0.38}
      y={CY - R - 9}
      width="58"
      height="14"
      fill={TAPE}
      transform="rotate(28 {CX + R * 0.38 + 29} {CY - R - 2})"
    />
  {/if}

  <!-- Land uses inside the circle, as paper labels -->
  {#each labels as l, i}
    {@const y = labelTop + i * LABEL_STEP}
    <rect x={LABEL_X} {y} width={LABEL_W} height={LABEL_H} fill="#fff" stroke={INK} stroke-width="0.8" />
    <rect x={LABEL_X + 5} y={y + 4} width="7" height="7" fill={l.color} />
    <text x={LABEL_X + 17} y={y + 10.6} font-family={MONO} font-size={LABEL_FS} fill={INK}>{l.name}</text>
    <text x={LABEL_X + LABEL_W - 5} y={y + 10.6} font-family={MONO} font-size={LABEL_FS} fill={INK} text-anchor="end"
      >{Math.round(l.p)} %</text
    >
  {/each}

  <!-- The question; last line on a pink highlighter stroke -->
  {#if qLines.length}
    <rect
      x={M - 3}
      y={Q_BASE - Q_SIZE * 0.42}
      width={lastLineW + 6}
      height={Q_SIZE * 0.5}
      fill={PINK}
      opacity="0.75"
    />
  {/if}
  <text x={M} y={qTop} font-family={DISPLAY} font-size={Q_SIZE} fill={INK}>
    {#each qLines as line, i}
      <tspan x={M} dy={i === 0 ? 0 : Q_LH}>{line}</tspan>
    {/each}
  </text>
  <!-- The question is quoted from Kiezcolors (Berlin), where the tool started -->
  {#if appText.postcard?.back?.headlineSource}
    <text x={M} y={H - M} font-family={MONO} font-size="6.6" fill="#555">{appText.postcard.back.headlineSource}</text>
  {/if}

  <!-- Right: greeting with the card's title -->
  <text x={RX} y={M + 24} font-family={DISPLAY} font-size="15" fill={BLUE}>{appText.postcard.back.greeting}</text>
  <text x={RX} y={M + 44} font-family={MONO} font-size={placeSize} fill={INK}>{placeName}</text>

  <!-- Stamp box -->
  <rect
    x={W - M - STAMP_W}
    y={M}
    width={STAMP_W}
    height={STAMP_H}
    fill="none"
    stroke={INK}
    stroke-width="0.8"
    stroke-dasharray="4 3"
  />

  <!-- Address lines (dotted) -->
  {#each ADDR_Y as y}
    <line x1={RX} y1={y} x2={W - M} y2={y} stroke={INK} stroke-width="0.8" stroke-dasharray="1 3" stroke-linecap="round" />
  {/each}

  <!-- QR + URL + blurb, bottom-aligned -->
  <image href="{base}/qr.svg" x={RX} y={H - M - QR + 4} width={QR} height={QR} preserveAspectRatio="xMidYMid meet" />
  <text x={PROMO_X} y={urlBaseline} font-family={DISPLAY} font-size={URL_SIZE} fill={INK}>{appText.postcard.back.urlLine}</text>
  <text x={PROMO_X} y={blurbTop} font-family={MONO} font-size={BLURB_SIZE} fill="#333">
    {#each blurbLines as line, i}
      <tspan x={PROMO_X} dy={i === 0 ? 0 : BLURB_LH}>{line}</tspan>
    {/each}
  </text>
</svg>
