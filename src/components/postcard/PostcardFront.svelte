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
  } from "$lib/stores.js";
  import {
    categories,
    postcardMargin,
    miniMapMarkerColor,
  } from "$lib/settings.js";
  import { FONT_STACK_MONO } from "$lib/fontMono.js";
  import { buildTreemapData } from "$lib/postcardTreemap.js";
  import { FRONT } from "$lib/postcardFormat.js";

  import geojson from "$lib/borders.js";
  import { miniMapOutline } from "$lib/geo/miniMapOutline.js";

  /** Front title should match legend / numeric mono style. */
  const FONT_SANS = FONT_STACK_MONO;
  const FONT_SANS_BOLD = 'Inter, "Inter Fallback", system-ui, sans-serif';

  /** Title line (viewBox y); higher = more room for coords + mini-map below */
  const TITLE_Y = 0.855;
  /** Front title base size (one step smaller than before). */
  const TITLE_FONT_SIZE = 27;
  const TITLE_FONT_MIN = 14;
  const TITLE_HORIZONTAL_PADDING = 36;

  /**
   * Shrinks title text until it fits in the available width.
   * @param {import("d3-selection").Selection<SVGTextElement, string, SVGSVGElement, unknown>} selection
   */
  function fitTitleTextSelection(selection) {
    selection.each(function (d) {
      const node = this;
      if (!node) return;
      node.setAttribute("font-size", String(TITLE_FONT_SIZE));
      if (!d || !String(d).trim()) return;
      let size = TITLE_FONT_SIZE;
      while (
        size > TITLE_FONT_MIN &&
        node.getComputedTextLength() > width - TITLE_HORIZONTAL_PADDING
      ) {
        size -= 0.5;
        node.setAttribute("font-size", String(size));
      }
    });
  }

  /** WGS84 degrees on postcard (5 digits after decimal point). */
  function formatCoordForLabel(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n.toFixed(5) : String(value ?? "");
  }

  function coordinatesLineText(center) {
    if (!center?.length) return "";
    return (
      "Lat " +
      formatCoordForLabel(center[1]) +
      " N, Lng " +
      formatCoordForLabel(center[0]) +
      " E"
    );
  }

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
  }

  $: dataUpdated($areaSizes);
  $: updateText($textVis, $locationText);
  $: if ($svg) {
    $svg.selectAll(".coordinates-text").remove();
    if ($showCoordinates && $mapCenter) {
      const coordText = coordinatesLineText($mapCenter);
      $svg
        .append("text")
        .attr("class", "coordinates-text")
        .attr(
          "transform",
          "translate(" +
            width / 2 +
            "," +
            (height * 0.93 - postcardMargin) +
            ")",
        )
        .attr("text-anchor", "middle")
        .attr("font-family", FONT_STACK_MONO)
        .attr("font-size", 13)
        .attr("fill", "#666666")
        .text(coordText);
    }
  }

  function resolveTitleText(customText, autoText) {
    if (customText && customText.trim()) return customText;
    if (autoText && autoText.trim()) return autoText;
    return "";
  }

  function updateText(customText, autoText) {
    if (!$svg) {
      return;
    }

    const titleSelection = $svg
      .selectAll(".title-text")
      .data([resolveTitleText(customText, autoText)])
      .text(function (d) {
        return d;
      });
    fitTitleTextSelection(titleSelection);

    // Update coordinates text
    $svg.selectAll(".coordinates-text").remove();
    if ($showCoordinates && $mapCenter) {
      const coordText = coordinatesLineText($mapCenter);
      $svg
        .append("text")
        .attr("class", "coordinates-text")
        .attr(
          "transform",
          "translate(" +
            width / 2 +
            "," +
            (height * 0.93 - postcardMargin) +
            ")",
        )
        .attr("text-anchor", "middle")
        .attr("font-family", FONT_STACK_MONO)
        .attr("font-size", 13)
        .attr("fill", "#666666")
        .text(coordText);
    }
  }

  function redraw(data) {
    if ($svg) {
      $svg.remove();
    }

    const t = transition().duration(1000);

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
      .size([width - 2 * postcardMargin, height - 120])
      .round(true)
      .paddingOuter(4);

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

    $svg
      .selectAll(".title-text")
      .data([resolveTitleText($textVis, $locationText)])
      .enter()
      .append("text")
      .attr("class", "title-text")
      .attr(
        "transform",
        "translate(" +
          width / 2 +
          "," +
          (height * TITLE_Y - postcardMargin) +
          ")",
      )
      .attr("text-anchor", "middle")
      .attr("font-family", FONT_SANS)
      .attr("font-weight", "400")
      .attr("font-size", TITLE_FONT_SIZE)
      .attr("fill", "#292929")
      .text(function (d) {
        return d;
      });
    fitTitleTextSelection($svg.selectAll(".title-text"));

    if ($showCoordinates && $mapCenter) {
      const coordText = coordinatesLineText($mapCenter);
      $svg
        .append("text")
        .attr("class", "coordinates-text")
        .attr(
          "transform",
          "translate(" +
            width / 2 +
            "," +
            (height * 0.93 - postcardMargin) +
            ")",
        )
        .attr("text-anchor", "middle")
        .attr("font-family", FONT_STACK_MONO)
        .attr("font-size", 13)
        .attr("fill", "#666666")
        .text(coordText);
    }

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
      .style("opacity", 0);

    rect.transition(t).style("opacity", 1);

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
      .style("cursor", "default")
      .style("opacity", 0);

    txt.transition(t).style("opacity", 1);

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
      .attr("font-family", FONT_SANS_BOLD)
      .attr("font-size", 10)
      .attr("fill", "#2f2fa2")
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
      .attr("stroke", "#000000")
      .attr("fill", "none")
      .attr("stroke-width", 0.65)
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
        .attr("fill", miniMapMarkerColor);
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
    : "postcard-desktop border drop-shadow-xl"}
  style={$screenWidth <= 500
    ? $isMobile
      ? `transform-origin: top left; transform:scale(${($screenWidth - mobileHorizontalInsetPx) / width}); height: ${(height * $screenWidth) / width}px;`
      : `transform-origin: top center; top: calc(50% - 3rem); transform: translateY(-50%) scale(${($screenWidth - mobileHorizontalInsetPx) / width}); height: ${(height * $screenWidth) / width}px;`
    : ""}
>
  <main class="w-full text-center" bind:this={visWrapper} />
</div>

<style>
  /* Out of document flow: do not use `relative` here or the tall SVG steals flex space from the map */
  .postcard-desktop {
    position: absolute;
    right: 3rem;
    /* Slightly above center — frees space for map overlays / legend */
    top: calc(50% - 3rem);
    transform: translateY(-50%);
    pointer-events: auto;
    z-index: 25;
  }
</style>
