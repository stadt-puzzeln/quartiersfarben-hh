<!-- NOTES
https://bl.ocks.org/mbostock/4063582
https://medium.com/codex/getting-started-with-svelte-and-d3-js-ea915d2c2c2c
https://github.com/d3/d3-hierarchy
https://observablehq.com/@d3/treemap
 -->
<script>
  // Drawing lives in $lib/postcardFrontDraw.js (shared with the book, /buch); this component
  // feeds it from the app's stores and keeps the SVG in the `svg` store for the exports.
  import {
    areaSizes,
    svg,
    textVis,
    locationText,
    lang,
    mapCenter,
    showCoordinates,
    circleRadius,
    analysisMode,
    selectedDistrict,
    districtData,
    theme,
    themeCategories,
  } from "$lib/stores.js";
  import { districtFacts } from "$lib/districts.js";
  import { drawFrontBase, drawFrontTitle, TITLE_FONT_SIZE } from "$lib/postcardFrontDraw.js";
  import { loadFonts } from "$lib/svgTextWrap.js";
  import { onMount } from "svelte";

  import en from "$locales/en.json";
  import de from "$locales/de.json";

  $: appText = $lang === "en" ? en : de;

  /** WGS84 degrees on postcard (5 digits after decimal point). */
  function formatCoordForLabel(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n.toFixed(5) : String(value ?? "");
  }

  function coordinatesLineText(center) {
    if (!center?.length) return "";
    return `${formatCoordForLabel(center[1])} N · ${formatCoordForLabel(center[0])} E`;
  }

  function resolveTitleText(customText, autoText) {
    if (customText && customText.trim()) return customText;
    if (autoText && autoText.trim()) return autoText;
    return "";
  }

  function subtitleText() {
    const front = appText.postcard?.front ?? {};
    // themes other than land use bring their own subtitles (postcard.front.<theme>)
    const f = front[$theme] ?? front;
    if ($analysisMode === "stadtteil") return f.subtitleStadtteil ?? "";
    if ($analysisMode === "bezirk") return f.subtitleBezirk ?? "";
    return (f.subtitle ?? "").replace("{r}", String($circleRadius ?? ""));
  }

  /** (Re)draws the title, subtitle and coordinates below the treemap. */
  function drawTitleBlock() {
    if (!$svg) return;
    const line = $analysisMode === "circle" ? coordinatesLineText($mapCenter) : districtFacts($selectedDistrict, $districtData, appText, $lang);
    drawFrontTitle($svg, {
      title: resolveTitleText($textVis, $locationText),
      subtitle: subtitleText(),
      facts: $showCoordinates ? line : "",
    });
  }

  let fontsReady = 0;
  onMount(() => {
    loadFonts([`${TITLE_FONT_SIZE}px "Fira Mono"`]).then(() => (fontsReady += 1));
  });

  let visWrapper;

  function dataUpdated(size) {
    if (!size) return;
    if ($svg) $svg.remove();
    const district = $analysisMode !== "circle" && $selectedDistrict?.mode === $analysisMode ? $selectedDistrict : null;
    $svg = drawFrontBase(visWrapper, {
      sizes: size,
      lang: $lang,
      footer: appText.postcard.front.footer,
      district,
      center: $mapCenter,
      cats: $themeCategories,
    });
    drawTitleBlock();
  }

  $: dataUpdated($areaSizes, $themeCategories);
  $: $svg, $textVis, $locationText, $showCoordinates, $mapCenter, $circleRadius, $analysisMode, $selectedDistrict, $districtData, $theme, appText, fontsReady, drawTitleBlock();
</script>

<div class="postcard-wrap">
  <main bind:this={visWrapper} />
</div>

<style>
  .postcard-wrap {
    pointer-events: auto;
  }
  .postcard-wrap :global(svg) {
    display: block;
  }
  /* Fade the tiles in on screen (CSS, so an export never catches a half-finished d3 transition). */
  main :global(g.cell) {
    animation: cell-in 0.6s ease-out;
  }
  @keyframes cell-in {
    from {
      opacity: 0;
    }
  }
</style>
