<!-- NOTES
https://bl.ocks.org/mbostock/4063582
https://medium.com/codex/getting-started-with-svelte-and-d3-js-ea915d2c2c2c
https://github.com/d3/d3-hierarchy
https://observablehq.com/@d3/treemap
 -->
<script>
  import {
    hierarchy,
    treemap as treemapLayout,
    treemapBinary,
  } from "d3-hierarchy";
  import { select } from "d3-selection";
  import { transition } from "d3-transition";
  import { geoMercator, geoPath } from "d3-geo";
  import {
    areaSizes,
    svg,
    textVis,
    locationText,
    lang,
    isMobile,
    screenWidth,
    mapCenter,
    showCoordinates,
    circleRadius,
  } from "$lib/stores.js";
  import {
    categories,
    postcardMargin,
  } from "$lib/settings.js";
  import { FONT_STACK_MONO } from "$lib/fontMono.js";
  import { buildTreemapData } from "$lib/postcardTreemap.js";
  import { FRONT } from "$lib/postcardFormat.js";
  import { textWidth, loadFonts } from "$lib/svgTextWrap.js";
  import { onMount } from "svelte";

  import geojson from "$lib/borders.js";
  import { miniMapOutline } from "$lib/geo/miniMapOutline.js";

  /* Title block (M3 "Zine" look): mono title on a pink highlighter stroke, a light line
     saying what the card shows, coordinates in a dashed blue box. Left-aligned. */
  const TEXT_X = 14;
  const TITLE_BASELINE = 548;
  const TITLE_FONT_SIZE = 30;
  const TITLE_FONT_MIN = 14;
  /** Room on the right for the mini-map */
  const TITLE_MAX_W = 444 - TEXT_X - 96;
  const SUBTITLE_BASELINE = 570;
  const COORDS_BASELINE = 604;
  const HIGHLIGHT = "#f6c";
  const COORDS_COLOR = "#069";

  /** WGS84 degrees on postcard (5 digits after decimal point). */
  function formatCoordForLabel(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n.toFixed(5) : String(value ?? "");
  }

  function coordinatesLineText(center) {
    if (!center?.length) return "";
    return `${formatCoordForLabel(center[1])} N · ${formatCoordForLabel(center[0])} E`;
  }

  function fitTitleSize(text) {
    let size = TITLE_FONT_SIZE;
    while (size > TITLE_FONT_MIN && textWidth(text, { fontSize: size, fontFamily: FONT_STACK_MONO }) > TITLE_MAX_W) {
      size -= 0.5;
    }
    return size;
  }

  /** (Re)draws the title, subtitle and coordinates below the treemap. */
  function drawTitleBlock() {
    if (!$svg) return;
    $svg.selectAll(".title-block").remove();
    const g = $svg.append("g").attr("class", "title-block");
    const title = resolveTitleText($textVis, $locationText);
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
      .text((appText.postcard?.front?.subtitle ?? "").replace("{r}", String($circleRadius ?? "")));
    if ($showCoordinates && $mapCenter) {
      const line = coordinatesLineText($mapCenter);
      const fs = 10.5;
      const w = textWidth(line, { fontSize: fs, fontFamily: FONT_STACK_MONO });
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
        .text(line);
    }
  }

  let fontsReady = 0;
  onMount(() => {
    loadFonts([`${TITLE_FONT_SIZE}px "Fira Mono"`]).then(() => (fontsReady += 1));
  });

  let projection;
  const borders = miniMapOutline(geojson());
  /** Location marker on the mini-map (viewBox units; 3 ≈ 1.4 mm dot on A6) */
  const MINI_MAP_MARKER_R = 3;

  import en from "$locales/en.json";
  import de from "$locales/de.json";

  let appText = {};
  $: {
    if ($lang === "en") {
      appText = en;
    } else {
      appText = de;
    }
  }

  /** Horizontal inset for scale math — matches mx-[1.5rem] / sm:mx-[2rem] (DDS maps px-8 to 8px!) */
  $: mobileHorizontalInsetPx = $screenWidth >= 640 ? 64 : 48;

  let treemap;
  function sumByCount(d) {
    return d.size;
  }
  /** Layout units; the viewBox maps exactly onto the trim size (see postcardFormat.js). */
  const width = FRONT.vbW,
    height = FRONT.vbH;

  let visWrapper;

  function dataUpdated(size) {
    if (!size) return;
    const data = buildTreemapData(size, categories, $lang);
    redraw(data);
    drawTitleBlock();
  }

  $: dataUpdated($areaSizes);
  $: $svg, $textVis, $locationText, $showCoordinates, $mapCenter, $circleRadius, appText, fontsReady, drawTitleBlock();

  function resolveTitleText(customText, autoText) {
    if (customText && customText.trim()) return customText;
    if (autoText && autoText.trim()) return autoText;
    return "";
  }

  function redraw(data) {
    if ($svg) {
      $svg.remove();
    }


    $svg = select(visWrapper)
      .append("svg")
      .attr("width", FRONT.widthMm + "mm")
      .attr("height", FRONT.heightMm + "mm")
      .attr("viewBox", `0 0 ${width} ${height}`)
      .attr("xmlns", "http://www.w3.org/2000/svg")
      .attr("class", "postcard inline " + ($isMobile ? "border" : ""))
      // On screen: 1 layout unit = 1 CSS px. Exports set their own size (postcardExport.js).
      .attr(
        "style",
        `print-color-adjust: exact; width: ${width}px; height: ${height}px;`,
      ); // print-color-adjust preserves the background when printing

    const bg = $svg
      .append("rect")
      .attr("x", 0)
      .attr("y", 0)
      .attr("width", width)
      .attr("height", height)
      .attr("fill", "#fff");

    treemap = treemapLayout()
      .tile(treemapBinary)
      .size([width - 2 * postcardMargin, height - 112])
      .round(true)
      .paddingOuter(6)
      .paddingInner(8);

    const root = hierarchy(data);
    treemap(root.sum(sumByCount));

    let cell = $svg
      .selectAll("g.cell")
      .data(root.leaves())
      .enter()
      .append("g")
      .attr("class", "cell")
      .attr("transform", function (d) {
        return (
          "translate(" +
          (d.x0 + postcardMargin) +
          "," +
          (d.y0 + postcardMargin) +
          ")"
        );
      });

    let rect = cell
      .append("rect")
      .attr("id", function (d) {
        // return d.data.id;
      })
      .attr("width", function (d) {
        return d.x1 - d.x0;
      })
      .attr("height", function (d) {
        return d.y1 - d.y0;
      })
      .attr("fill", function (d) {
        return d.data.color; // color(d.parent.data.id);
      })
      ;

    let titleFunc = (d) =>
      d.data.label +
      ": " +
      (d.data.size < 2 ? d.data.size.toFixed(1) : Math.round(d.data.size)) +
      "%";
    rect.append("title").text(titleFunc);

    let txt = cell
      .append("text")
      .attr("x", function (d) {
        return d.x1 - d.x0 - 5;
      })
      .attr("y", function (d) {
        return d.y1 - d.y0 - 10;
      })
      .attr("text-anchor", "end")
      .attr("font-family", FONT_STACK_MONO)
      .attr("font-size", 10)
      .text(function (d) {
        const w = d.x1 - d.x0;
        const h = d.y1 - d.y0;
        if (w < 26 || h < 26) return;
        return Math.round(d.data.size).toString() + "%";
      })
      .attr("fill", function (d) {
        return "#000000";
      })
      .style("cursor", "default");

    txt.append("title").text(titleFunc);

    $svg
      .append("text")
      .attr(
        "transform",
        "translate(" +
          width / 2 +
          "," +
          (height * 0.95 - 0 * postcardMargin) +
          ")",
      )
      .attr("text-anchor", "middle")
      .attr("font-family", FONT_STACK_MONO)
      .attr("font-size", 9)
      .attr("fill", "#1b1b1b")
      .text(appText.postcard.front.footer);

    const mapWidth = 60; // in viewBox units
    const mapHeight = 60;
    const map = $svg.append("g").attr("class", "mini-map");

    projection = geoMercator().fitSize([mapWidth, mapHeight], borders);
    const path = geoPath().projection(projection);

    map
      .selectAll("path")
      .data(borders.features)
      .enter()
      .append("path")
      .attr("d", path)
      .attr("stroke", "#1b1b1b")
      .attr("fill", "none")
      .attr("stroke-width", 0.7)
      .attr("stroke-opacity", 1)
      .attr("vector-effect", "non-scaling-stroke");

    // Red dot for the location: the analysis circle itself would be < 1 px at this scale.
    const marker = projection([Number($mapCenter[0]), Number($mapCenter[1])]);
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
      map
        .append("circle")
        .attr("cx", marker[0])
        .attr("cy", marker[1])
        .attr("r", 1.2)
        .attr("fill", "#1b1b1b");
    }

    // Park in bottom-right, inside postcard margin
    map.attr(
      "transform",
      `translate(${width - postcardMargin - mapWidth - 10},
                   ${height - postcardMargin - mapHeight - 10})`,
    );
  }

  function updateData(newData) {
    const root = hierarchy(newData);
    treemap(root.sum(sumByCount));

    const cells = $svg.selectAll("g").data(root.leaves());

    // Exit old elements not present in the new data
    cells.exit().transition().duration(1000).style("opacity", 0).remove();

    // Update existing elements
    cells
      .transition()
      .duration(1000)
      .attr("transform", function (d) {
        return "translate(" + d.x0 + "," + d.y0 + ")";
      });

    cells
      .select("rect")
      .transition()
      .duration(1000)
      .attr("width", function (d) {
        return d.x1 - d.x0;
      })
      .attr("height", function (d) {
        return d.y1 - d.y0;
      })
      .attr("fill", function (d) {
        return d.data.color;
      });

    // Enter new elements present in the new data
    const newCells = cells
      .enter()
      .append("g")
      .attr("transform", function (d) {
        return "translate(" + d.x0 + "," + d.y0 + ")";
      });

    newCells
      .append("rect")
      .attr("width", function (d) {
        return d.x1 - d.x0;
      })
      .attr("height", function (d) {
        return d.y1 - d.y0;
      })
      .attr("fill", function (d) {
        return d.data.color;
      })
      .style("opacity", 0)
      .transition()
      .duration(1000)
      .style("opacity", 1);
  }
</script>

<div
  class={$isMobile
    ? "relative mx-[1.5rem] pt-[2rem] text-center sm:mx-[2rem]"
    : "postcard-desktop"}
  style={$screenWidth <= 500
    ? $isMobile
      ? `transform-origin: top left; transform:scale(${($screenWidth - mobileHorizontalInsetPx) / width}); height: ${(height * $screenWidth) / width}px;`
      : `transform-origin: top center; top: calc(50% - 3rem); transform: translateY(-50%) scale(${($screenWidth - mobileHorizontalInsetPx) / width}); height: ${(height * $screenWidth) / width}px;`
    : ""}
>
  <main class="w-full text-center" bind:this={visWrapper} />
</div>

<style>
  .postcard-desktop {
    pointer-events: auto;
  }
  .postcard-desktop :global(svg) {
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
