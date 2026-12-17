<script>
  import "maplibre-gl/dist/maplibre-gl.css";
  import maplibregl from "maplibre-gl";
  import { onMount, tick } from "svelte";
  import { get } from "svelte/store";
  import mapStyle, { THEME_LAYER_IDS } from "./mapStyle.js";
  import { THEMES, themeOf } from "$lib/themes.js";
  import MapKey from "./MapKey.svelte";
  import BasemapSwitch from "./BasemapSwitch.svelte";
  import { BASEMAP_LAYER_IDS, basemapAttribution } from "$lib/basemapTiles.js";

  import drawCanvasCircle from "$assets/scripts/drawCanvasCircle";
  import getLanduseSizes from "$assets/scripts/getLanduseSizes";
  import getCircleGeom from "$assets/scripts/getCircleGeom";
  import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
  import cityBorders from "$lib/borders.js";
  import { circleLocationNeighbourhood } from "$lib/cityConfig.js";
  import {
    mapBounds,
    sidebarWidthLgPx,
    initialMapCenter,
    initialMapZoom,
    mapMaxZoom,
    mapMinZoom,
    analysisRadiusInMeters,
    analysisRadiusOptions,
    defaultTextOnCard,
    defaultLanguage,
  } from "$lib/settings.js";
  import {
    getViewportCenterLngLat
  } from "$lib/geo/viewportAnalysisCenter.js";
  import {
    parseAnalysisHash,
    formatAnalysisHash
  } from "$lib/geo/analysisUrlHash.js";

  import {
    areaSizes,
    circleRadius,
    totalSize,
    mapCenter,
    basemapId,
    locationText,
    newBounds,
    isMobile,
    lang,
    textVis,
    showCoordinates,
    analysisMap,
    analysisMode,
    selectedDistrict,
    districtData,
    theme,
  } from "$lib/stores.js";
  import {
    loadDistricts,
    districtsOf,
    findDistrict,
    modeOfKey,
    mainlandGeometry,
    geometryBounds,
    containsPoint,
    districtTitle,
    districtFacts,
    DISTRICT_LAYER_IDS,
  } from "$lib/districts.js";

  import en from "$locales/en.json";
  import de from "$locales/de.json";
  let appText = {};
  $: {
    if ($lang === 'en') {
      appText = en;
    } else {
      appText = de;
    }
  }


  let map;
  let mapShell;
  const cityBoundary = cityBorders();
  /** Hide map until camera/hash sync is ready (avoids flash before layout is stable). */
  let showMapCanvas = false;

  const basemapLayerIdsList = Object.values(BASEMAP_LAYER_IDS);

  function isPointInFeatureCollection(pointFeature, featureCollection) {
    if (!featureCollection?.features?.length) return false;
    return featureCollection.features.some((feature) =>
      booleanPointInPolygon(pointFeature, feature)
    );
  }

  function getFeatureCoordinates(feature) {
    const geometry = feature?.geometry;
    if (!geometry) return [];

    const rings =
      geometry.type === "Polygon"
        ? geometry.coordinates
        : geometry.type === "MultiPolygon"
          ? geometry.coordinates.flat()
          : [];
    return rings.flat();
  }

  function getNearestFeatureByDistance(pointCoords, features) {
    let nearest = null;
    let minDistanceSq = Number.POSITIVE_INFINITY;

    for (const feature of features) {
      const featureCoords = getFeatureCoordinates(feature);
      for (const [lng, lat] of featureCoords) {
        const dx = pointCoords[0] - lng;
        const dy = pointCoords[1] - lat;
        const distanceSq = dx * dx + dy * dy;
        if (distanceSq < minDistanceSq) {
          minDistanceSq = distanceSq;
          nearest = feature;
        }
      }
    }
    return nearest;
  }

  function getNearestCoordinateByDistance(pointCoords, coordinates) {
    let nearest = null;
    let minDistanceSq = Number.POSITIVE_INFINITY;

    for (const [lng, lat] of coordinates) {
      const dx = pointCoords[0] - lng;
      const dy = pointCoords[1] - lat;
      const distanceSq = dx * dx + dy * dy;
      if (distanceSq < minDistanceSq) {
        minDistanceSq = distanceSq;
        nearest = [lng, lat];
      }
    }
    return nearest;
  }

  function clampAnalysisPointToCity(pointCoords) {
    const centerPoint = {
      type: "Feature",
      geometry: { type: "Point", coordinates: pointCoords }
    };
    if (isPointInFeatureCollection(centerPoint, cityBoundary)) {
      return pointCoords;
    }

    const nearestFeature = getNearestFeatureByDistance(pointCoords, cityBoundary.features);
    const nearestCoord = nearestFeature
      ? getNearestCoordinateByDistance(pointCoords, getFeatureCoordinates(nearestFeature))
      : null;
    return nearestCoord ?? initialMapCenter;
  }

  function isSamePoint(a, b, epsilon = 1e-9) {
    return Math.abs(a[0] - b[0]) < epsilon && Math.abs(a[1] - b[1]) < epsilon;
  }

  /** @param {string} id */
  function basemapStoreIdToLayerId(id) {
    if (id === "none") return null;
    return BASEMAP_LAYER_IDS[id] ?? null;
  }

  /** @param {string} id */
  function applyBasemapVisibility(id) {
    if (!map?.getStyle()) return;
    const active = basemapStoreIdToLayerId(id);
    for (const lid of basemapLayerIdsList) {
      map.setLayoutProperty(lid, "visibility", active === lid ? "visible" : "none");
    }
  }

  function setBounds(b) {
    if (!b || !map) return;
    map.setCenter(b);
  }

  function setScrollZoom(mobile) {
    if (!map) return;
    if (mobile) {
      map.scrollZoom.disable();
    } else {
      map.scrollZoom.enable();
    }
  }

  function getClampedZoom(zoom) {
    return Math.min(mapMaxZoom, Math.max(mapMinZoom, zoom));
  }

  function jumpToClampedAnalysisView(nextView = {}) {
    if (!map) return;
    const center = nextView.center ?? getViewportCenterLngLat(map);
    const zoom = nextView.zoom ?? map.getZoom();
    map.jumpTo({
      center: clampAnalysisPointToCity(center),
      zoom: getClampedZoom(zoom),
      duration: 0,
    });
  }

  function keepAnalysisPointInsideCity() {
    if (!map || isDistrictMode) return false;
    const currentAnalysisPoint = getViewportCenterLngLat(map);
    const clampedAnalysisPoint = clampAnalysisPointToCity(currentAnalysisPoint);
    if (isSamePoint(currentAnalysisPoint, clampedAnalysisPoint)) return false;
    map.jumpTo({ center: clampedAnalysisPoint, zoom: getClampedZoom(map.getZoom()), duration: 0 });
    return true;
  }

  function zoomInWithinCity() {
    if (!map) return;
    if (isDistrictMode) return void map.zoomIn({ duration: 200 });
    const currentAnalysisPoint = getViewportCenterLngLat(map);
    const clampedAnalysisPoint = clampAnalysisPointToCity(currentAnalysisPoint);
    if (!isSamePoint(currentAnalysisPoint, clampedAnalysisPoint)) {
      map.jumpTo({ center: clampedAnalysisPoint, zoom: getClampedZoom(map.getZoom()), duration: 0 });
    }
    map.zoomIn({ around: clampedAnalysisPoint, duration: 200 });
  }

  function zoomOutWithinCity() {
    if (!map) return;
    if (isDistrictMode) return void map.zoomOut({ duration: 200 });
    const currentAnalysisPoint = getViewportCenterLngLat(map);
    const clampedAnalysisPoint = clampAnalysisPointToCity(currentAnalysisPoint);
    if (!isSamePoint(currentAnalysisPoint, clampedAnalysisPoint)) {
      map.jumpTo({ center: clampedAnalysisPoint, zoom: getClampedZoom(map.getZoom()), duration: 0 });
    }
    map.zoomOut({ around: clampedAnalysisPoint, duration: 200 });
  }

  $: applyBasemapVisibility($basemapId);

  // Constrain zoom for the chosen radius BEFORE recounting, so the analysis
  // circle always fits the viewport (queryRenderedFeatures only sees on-screen
  // features — a circle overflowing the map would silently undercount).
  $: applyRadiusZoomConstraint(map, $circleRadius, $analysisMode);

  $: drawAndCount(map, $circleRadius);

  $: setBounds($newBounds);

  $: setScrollZoom($isMobile);

  /**
   * Card parameters from a shared link (#zoom/lat/lng&r=500&t=…&c=1&lang=en) override the
   * defaults, so a permalink reproduces the exact card. See analysisUrlHash.js.
   * @param {ReturnType<typeof parseAnalysisHash>} parsed
   */
  function applyCardParamsFromHash(parsed) {
    if (!parsed) return;
    if (parsed.radius !== undefined) $circleRadius = parsed.radius;
    if (parsed.text !== undefined) $textVis = parsed.text;
    if (parsed.coords !== undefined) $showCoordinates = parsed.coords;
    if (parsed.lang !== undefined) $lang = parsed.lang;
    if (parsed.theme !== undefined) $theme = parsed.theme;
    if (parsed.district !== undefined) {
      const mode = modeOfKey(parsed.district);
      pendingDistrictKey = mode ? parsed.district : null;
      $analysisMode = mode ?? "circle";
      // already loaded (hashchange): select right away
      const d = findDistrict($districtData, pendingDistrictKey);
      if (d) {
        pendingDistrictKey = null;
        $selectedDistrict = d;
      }
    }
  }

  /** A link describes the whole card: parameters it leaves out mean "default". */
  function withCardDefaults(parsed) {
    return {
      radius: analysisRadiusInMeters,
      text: defaultTextOnCard,
      coords: false,
      lang: defaultLanguage,
      district: null,
      theme: "landuse",
      ...parsed,
    };
  }

  /** District key from a permalink (&d=st:02609), applied once districts.json is loaded. */
  let pendingDistrictKey = null;

  $circleRadius = analysisRadiusInMeters;
  if (typeof window !== "undefined") {
    applyCardParamsFromHash(parseAnalysisHash(window.location.hash));
  }

  /** Until false, do not write #hash (camera/layout not ready yet). */
  let blockAnalysisHashSync = true;

  function syncAnalysisUrlFromMap() {
    // Unblocked after the first load; map.loaded() would be false while tiles stream in,
    // which skipped updates after a radius click.
    if (blockAnalysisHashSync || !map) return;
    const next = formatAnalysisHash(map, {
      radius: get(circleRadius),
      text: get(textVis),
      coords: get(showCoordinates),
      lang: get(lang),
      district: get(analysisMode) !== "circle" ? get(selectedDistrict)?.key : undefined,
      theme: get(theme),
    });
    if (window.location.hash !== next) {
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search + next
      );
    }
  }

  // Card changes without a map move (radius, text, coordinates, language) update the link too.
  $: $circleRadius, $textVis, $showCoordinates, $lang, $selectedDistrict, $analysisMode, $theme, syncAnalysisUrlFromMap();

  /** Format a radius (m) for the control: 1000 → "1 km", else "N m". */
  function formatRadius(m) {
    return m >= 1000 ? `${m / 1000} km` : `${m} m`;
  }

  function setRadius(r) {
    $circleRadius = r;
  }

  /**
   * Highest zoom at which a circle of `radius` m stays fully inside the map
   * container (so the whole analysis area is rendered and counted). Derived from
   * Web-Mercator ground resolution at the current latitude.
   */
  function maxZoomForRadius(map, radius) {
    if (!map || !radius) return mapMaxZoom;
    const rect = map.getContainer().getBoundingClientRect();
    const minSide = Math.min(rect.width, rect.height);
    if (!minSide) return mapMaxZoom;
    const lat = getViewportCenterLngLat(map)[1];
    // m/px at zoom 0. MapLibre zoom levels are based on 512-px tiles (half the 256-px value).
    const groundResZ0 = 78271.51696 * Math.cos((lat * Math.PI) / 180);
    const margin = 0.88; // leave the circle a little breathing room from the edge
    // circle diameter (px) = 2·radius·2^z / groundResZ0  ≤  minSide·margin
    const zFit = Math.log2((minSide * margin * groundResZ0) / (2 * radius));
    return Math.max(mapMinZoom, Math.min(mapMaxZoom, zFit));
  }

  /** Clamp the map's max zoom so the current radius circle fits (auto-zooms out if needed). */
  function applyRadiusZoomConstraint(map, radius) {
    if (!map) return;
    if (get(analysisMode) !== "circle") return void map.setMaxZoom(mapMaxZoom);
    map.setMaxZoom(maxZoomForRadius(map, radius));
  }

  const drawAndCount = function (map, radius = get(circleRadius)) {
    if (!map || !map.getLayer("landuse")) return;
    if (get(analysisMode) !== "circle") return; // shares come precomputed (districts.json)

    const canvas = document.getElementById("myCanvas");

    const mC = getViewportCenterLngLat(map);
    $mapCenter = [mC[0].toFixed(5), mC[1].toFixed(5)];

    const polygonGeom = getCircleGeom(map, {
      radius,
      steps: 16,
      center: mC,
    });

    const labelCfg = circleLocationNeighbourhood?.data?.features?.length
      ? circleLocationNeighbourhood
      : null;
    let foundFeature = null;
    if (labelCfg) {
      const centerPoint = {
        type: "Feature",
        geometry: { type: "Point", coordinates: mC }
      };
      for (const feature of labelCfg.data.features) {
        if (booleanPointInPolygon(centerPoint, feature)) {
          foundFeature = feature;
          break;
        }
      }

      if (!foundFeature && isPointInFeatureCollection(centerPoint, cityBoundary)) {
        foundFeature = getNearestFeatureByDistance(mC, labelCfg.data.features);
      }
    }
    if (foundFeature) {
      $locationText = foundFeature.properties[labelCfg.nameProperty];
    } else {
      $locationText = "";
    }

    const { sizes, sumSizes } = getLanduseSizes(map, polygonGeom, themeOf(get(theme)));
    $areaSizes = sizes;
    $totalSize = sumSizes;

    drawCanvasCircle(map, canvas, radius);
  };

  // ---- Stadtteil / Bezirk mode (M5) ---------------------------------------------------
  // The shares come from districts.json; the map shows all districts of the mode as dashed
  // outlines (click to pick one), the chosen one double-dashed with a veil around it.

  /** Below z10 there are no land-use tiles; the grey-blue map still shows. Fits Bergedorf. */
  const DISTRICT_MIN_ZOOM = 9.5;
  const EMPTY_FC = { type: "FeatureCollection", features: [] };
  let mapReady = false;
  let hoveredKey = null;
  let districtError = false;

  $: isDistrictMode = $analysisMode !== "circle";
  $: districtFactsText = isDistrictMode ? districtFacts($selectedDistrict, $districtData, appText, $lang) : "";
  // The title follows the language ("Bezirk …").
  $: if (isDistrictMode && $selectedDistrict) $locationText = districtTitle($selectedDistrict, appText);

  function ensureDistrictLayers() {
    if (map.getSource("districts")) return;
    map.addSource("districts", { type: "geojson", data: EMPTY_FC, promoteId: "key" });
    map.addSource("district-veil", { type: "geojson", data: EMPTY_FC });
    map.addSource("district-sel", { type: "geojson", data: EMPTY_FC });
    map.addLayer({ id: "district-veil", type: "fill", source: "district-veil",
      paint: { "fill-color": "#fff", "fill-opacity": 0.55 } });
    map.addLayer({ id: "district-hit", type: "fill", source: "districts",
      paint: { "fill-color": "#f6c", "fill-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 0.3, 0] } });
    map.addLayer({ id: "district-lines", type: "line", source: "districts",
      paint: { "line-color": "#069", "line-width": 1.6, "line-opacity": 0.8, "line-dasharray": [2, 2] } });
    // double-dashed edge like the circle: ink just outside, white on the line
    map.addLayer({ id: "district-sel-ink", type: "line", source: "district-sel",
      paint: { "line-color": "#1b1b1b", "line-width": 2, "line-offset": 2.5, "line-dasharray": [3.5, 2.5] } });
    map.addLayer({ id: "district-sel-white", type: "line", source: "district-sel",
      paint: { "line-color": "#fff", "line-width": 2, "line-dasharray": [3.5, 2.5] } });

    map.on("click", "district-hit", (e) => {
      const key = e.features?.[0]?.properties?.key;
      const d = findDistrict(get(districtData), key);
      if (d) $selectedDistrict = d;
    });
    map.on("mousemove", "district-hit", (e) => {
      const f = e.features?.[0];
      if (!f || f.properties.key === hoveredKey) return;
      setHover(f.properties.key);
      map.getCanvas().style.cursor = "pointer";
      map.getCanvas().title = f.properties.name;
    });
    map.on("mouseleave", "district-hit", () => {
      setHover(null);
      map.getCanvas().style.cursor = "";
      map.getCanvas().title = "";
    });
  }

  function setHover(key) {
    if (hoveredKey) map.setFeatureState({ source: "districts", id: hoveredKey }, { hover: false });
    hoveredKey = key;
    if (key) map.setFeatureState({ source: "districts", id: key }, { hover: true });
  }

  function setDistrictLayersVisible(visible) {
    for (const id of DISTRICT_LAYER_IDS)
      if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
  }

  /** Room for the UI around the district: puzzle column + card (desktop), header + strip (phone). */
  function districtPadding() {
    const { width, height } = map.getContainer().getBoundingClientRect();
    let p = get(isMobile)
      ? { top: 140, bottom: 40, left: 24, right: 24 }
      : { top: 90, bottom: 80, left: sidebarWidthLgPx + 70, right: Math.min(600, width * 0.4) };
    // never ask for more padding than there is map
    const fx = Math.min(1, (width - 80) / (p.left + p.right));
    const fy = Math.min(1, (height - 80) / (p.top + p.bottom));
    return { top: p.top * fy, bottom: p.bottom * fy, left: p.left * fx, right: p.right * fx };
  }

  function fitToDistrict(d, duration = 700) {
    map.fitBounds(geometryBounds(mainlandGeometry(d.geometry)), {
      padding: districtPadding(),
      duration,
      maxZoom: mapMaxZoom,
    });
  }

  /** World polygon with the district cut out (the veil). */
  function veilFeature(g) {
    const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
    const world = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]];
    return { type: "Feature", properties: {},
      geometry: { type: "Polygon", coordinates: [world, ...polys.map((rings) => [...rings[0]].reverse())] } };
  }

  /** Mode switch (also on load, once the style is ready). */
  let appliedMode = "circle";
  async function applyMode(mode) {
    if (!map || !mapReady) return;
    const previous = appliedMode;
    appliedMode = mode;
    if (mode === "circle") {
      if (previous === "circle") return; // nothing to undo (first load)
      setDistrictLayersVisible(false);
      map.setMinZoom(mapMinZoom);
      map.setMaxBounds(mapBounds);
      applyRadiusZoomConstraint(map, get(circleRadius));
      requestAnimationFrame(() => {
        drawAndCount(map);
        syncAnalysisUrlFromMap();
      });
      return;
    }
    const canvas = document.getElementById("myCanvas");
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    map.setMaxBounds(null); // Neuwerk lies outside mapBounds
    map.setMinZoom(DISTRICT_MIN_ZOOM);
    map.setMaxZoom(mapMaxZoom);

    let data = get(districtData);
    if (!data) {
      try {
        data = await loadDistricts();
        districtError = false;
      } catch (e) {
        console.error(e);
        districtError = true;
        return;
      }
      $districtData = data;
    }
    if (get(analysisMode) !== mode) return; // switched again while loading

    ensureDistrictLayers();
    const list = districtsOf(data, mode);
    map.getSource("districts").setData({
      type: "FeatureCollection",
      features: list.map((d) => ({ type: "Feature", properties: { key: d.key, name: d.name }, geometry: d.geometry })),
    });
    setDistrictLayersVisible(true);

    const current = get(selectedDistrict);
    const centre = getViewportCenterLngLat(map);
    const pick =
      findDistrict(data, pendingDistrictKey) ??
      (current?.mode === mode ? current : null) ??
      (current && mode === "bezirk" ? findDistrict(data, `bz:${current.bezirk}`) : null) ??
      list.find((d) => containsPoint(d.geometry, centre)) ??
      list[0];
    pendingDistrictKey = null;
    if (pick === current) showSelection(pick);
    else $selectedDistrict = pick;
  }

  /** Puts the selected district on the map and its shares on the card. */
  function showSelection(d) {
    if (!map || !mapReady || !d || d.mode !== get(analysisMode) || !map.getSource("districts")) return;
    const sel = { type: "Feature", properties: {}, geometry: d.geometry };
    map.getSource("district-sel").setData(sel);
    map.getSource("district-veil").setData(veilFeature(d.geometry));
    const notSelected = ["!=", ["get", "key"], d.key];
    map.setFilter("district-hit", notSelected);
    map.setFilter("district-lines", notSelected);

    const [[w, s], [e, n]] = geometryBounds(mainlandGeometry(d.geometry));
    $mapCenter = [((w + e) / 2).toFixed(5), ((s + n) / 2).toFixed(5)];
    $locationText = districtTitle(d, appText);
    const shares = districtShares(d, get(theme));
    $totalSize = shares.m2;
    $areaSizes = shares.sizes;
    fitToDistrict(d);
    syncAnalysisUrlFromMap();
  }

  $: applyMode($analysisMode, mapReady);

  // ---- Theme (M4) ---------------------------------------------------------------------
  // Only the selected theme's layer is shown and counted; district shares come per theme
  // from districts.json (land use: `sizes`, street space: `street.sizes`).

  /** @returns {{ m2: number, sizes: Record<string, { m: number, p: number }> }} */
  function districtShares(d, t) {
    if (t === "street") return { m2: d.street?.m2 ?? 0, sizes: d.street?.sizes ?? {} };
    return { m2: d.m2, sizes: d.sizes };
  }

  function applyTheme(t) {
    if (!map || !mapReady) return;
    const active = themeOf(t).layer;
    for (const id of THEME_LAYER_IDS)
      if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", id === active ? "visible" : "none");
    if (get(analysisMode) !== "circle") {
      const d = get(selectedDistrict);
      if (d) {
        const shares = districtShares(d, t);
        $totalSize = shares.m2;
        $areaSizes = shares.sizes;
      }
      return;
    }
    // the layer's tiles have to be rendered before they can be counted
    drawAndCount(map);
    map.once("idle", () => drawAndCount(map));
  }
  $: applyTheme($theme, mapReady);
  $: showSelection($selectedDistrict, mapReady);

  onMount(() => {
    map = new maplibregl.Map({
      container: "map", // container id
      style: mapStyle(window.location.origin + window.location.pathname),
      maxBounds: mapBounds,
      dragRotate: false,
      attributionControl: false,
      /* Built-in hash tracks map.getCenter(); we sync #zoom/lat/lng to the analysis focal (not always getCenter()). */
      hash: false,
      minZoom: mapMinZoom,
      maxZoom: mapMaxZoom,
      center: initialMapCenter,
      zoom: initialMapZoom,
      /** Allow reading pixels from the WebGL canvas for postcard “map disk” snapshots */
      canvasContextAttributes: { preserveDrawingBuffer: true },
    });
    analysisMap.set(map);
    if (import.meta.env.DEV) window.__map = map; // debugging / headless checks

    function resizeMap() {
      if (map) map.resize();
    }

    /** Debounce heavy land-use aggregation + hash sync after pan/zoom/resize. */
    let landuseRecomputeTimer;
    function scheduleLanduseRecompute(delay) {
      clearTimeout(landuseRecomputeTimer);
      landuseRecomputeTimer = setTimeout(() => {
        if (map?.loaded()) {
          drawAndCount(map);
          syncAnalysisUrlFromMap();
        }
      }, delay);
    }

    resizeMap();
    requestAnimationFrame(resizeMap);

    function onWindowResize() {
      resizeMap();
      applyRadiusZoomConstraint(map, get(circleRadius));
      scheduleLanduseRecompute(200);
    }
    window.addEventListener("resize", onWindowResize);

    function onHashChange() {
      if (!map?.loaded()) return;
      const parsed = parseAnalysisHash(window.location.hash);
      if (!parsed) return;
      applyCardParamsFromHash(withCardDefaults(parsed));
      blockAnalysisHashSync = false;
      if (parsed.zoom !== undefined && !parsed.district) {
        jumpToClampedAnalysisView({ zoom: parsed.zoom, center: [parsed.lng, parsed.lat] });
      }
      requestAnimationFrame(() => {
        resizeMap();
        drawAndCount(map);
        syncAnalysisUrlFromMap();
      });
    }
    window.addEventListener("hashchange", onHashChange);

    let resizeObserver;
    tick().then(() => {
      if (typeof ResizeObserver !== "undefined" && mapShell) {
        // The container also changes size without a window resize (layout switch at the
        // breakpoint, phone toolbars): re-fit the circle then too.
        resizeObserver = new ResizeObserver(() => {
          resizeMap();
          applyRadiusZoomConstraint(map, get(circleRadius));
        });
        resizeObserver.observe(mapShell);
      }
    });

    map.on("load", function () {
      mapReady = true;
      resizeMap();
      applyRadiusZoomConstraint(map, get(circleRadius));
      applyBasemapVisibility(get(basemapId));

      /** After tiles settle — registered after first circle draw to avoid a premature wrong hash. */
      function scheduleIdleLanduseRedraw() {
        map.once("idle", () => {
          requestAnimationFrame(() => {
            resizeMap();
            drawAndCount(map);
            syncAnalysisUrlFromMap();
          });
        });
      }

      function finishCircleViewportAlign() {
        const parsed = parseAnalysisHash(window.location.hash);
        const district = get(analysisMode) !== "circle" ? get(selectedDistrict) : null;
        if (district) {
          // districts.json may already be there: frame the district, not the link's view
          fitToDistrict(district, 0);
        } else if (get(analysisMode) !== "circle") {
          // still loading: the selection will frame itself
        } else if (parsed?.zoom !== undefined) {
          jumpToClampedAnalysisView({ zoom: parsed.zoom, center: [parsed.lng, parsed.lat] });
        } else {
          jumpToClampedAnalysisView();
        }
        resizeMap();
        requestAnimationFrame(() => {
          try {
            blockAnalysisHashSync = false;
            drawAndCount(map);
            syncAnalysisUrlFromMap();
          } finally {
            showMapCanvas = true;
          }
          scheduleIdleLanduseRedraw();
        });
      }

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          resizeMap();
          finishCircleViewportAlign();
        });
      });

      map.on("moveend", function () {
        keepAnalysisPointInsideCity();
        if (!isDistrictMode) drawCanvasCircle(map, document.getElementById("myCanvas"), $circleRadius);
        scheduleLanduseRecompute(100);
      });

      map.on("zoomend", function () {
        keepAnalysisPointInsideCity();
        if (!isDistrictMode) drawCanvasCircle(map, document.getElementById("myCanvas"), $circleRadius);
        scheduleLanduseRecompute(100);
      });
    });

    return () => {
      clearTimeout(landuseRecomputeTimer);
      window.removeEventListener("resize", onWindowResize);
      window.removeEventListener("hashchange", onHashChange);
      resizeObserver?.disconnect();
      analysisMap.set(null);
      map?.remove();
    };
  });
</script>

<!-- #map must stay empty: MapLibre owns it. Overlay canvas is a sibling. -->
<div
  bind:this={mapShell}
  class="map-shell"
  class:is-hidden={!showMapCanvas}
  style="--sidebar-overlay-w: {$isMobile ? 0 : sidebarWidthLgPx}px;"
>
  <div id="map"></div>
  <canvas id="myCanvas"></canvas>

  <div class="map-ui pointer-events-none zine">
  {#if !$isMobile}
    <MapKey />
  {/if}
  <div class="map-tools pointer-events-auto">
    <div class="zoom">
      <button type="button" class="zine-box" on:click={zoomInWithinCity} aria-label="Zoom in">+</button>
      <button type="button" class="zine-box" on:click={zoomOutWithinCity} aria-label="Zoom out">−</button>
    </div>
    {#if isDistrictMode}
      <span class="zine-tape" aria-hidden="true">{appText.mode[$analysisMode]}</span>
      {#if districtError}
        <div class="zine-box facts">{appText.district.loadError}</div>
      {:else if districtFactsText}
        <div class="zine-box facts">{districtFactsText}</div>
      {/if}
    {:else}
      <span class="zine-tape" aria-hidden="true">{appText.map.radius}</span>
      <div role="group" aria-label={appText.map.radiusAria} class="zine-pills">
        {#each analysisRadiusOptions as r}
          <button type="button" on:click={() => setRadius(r)} aria-pressed={$circleRadius === r}>{formatRadius(r)}</button>
        {/each}
      </div>
    {/if}
  </div>

  <div class="themes pointer-events-auto" role="group" aria-label={appText.themes.label}>
    <span class="label">{appText.themes.label}</span>
    {#each Object.keys(THEMES) as id (id)}
      <button type="button" class="zine-box" class:is-on={$theme === id} aria-pressed={$theme === id} on:click={() => ($theme = id)}>{appText.themes[id]}</button>
    {/each}
    <button type="button" class="zine-box is-soon" aria-disabled="true">{appText.themes.trees}<small>{appText.card.soon}</small></button>
    <button type="button" class="zine-box is-soon" aria-disabled="true">{appText.themes.floors}<small>{appText.card.soon}</small></button>
  </div>

  <div class="basemap pointer-events-auto">
    <BasemapSwitch
      label={appText.map.basemapLabel}
      ariaLabel={appText.map.basemapAria}
      optionLabels={appText.map.basemapOptions}
    />
    {#if basemapAttribution[$basemapId]}
      <div class="attribution">{@html basemapAttribution[$basemapId]}</div>
    {/if}
  </div>
  </div>
</div>

<style>
  /* z-index set on element; keep below UI overlay (z-10) */
  #myCanvas {
    pointer-events: none;
  }

  .map-tools {
    position: absolute;
    left: calc(var(--sidebar-overlay-w) + 4rem);
    top: 22px;
    z-index: 40;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }
  .zoom {
    display: flex;
    gap: 6px;
  }
  .zoom .zine-box {
    width: 36px;
    height: 36px;
    padding: 0;
    font-size: 19px;
    cursor: pointer;
  }
  .zoom .zine-box:hover {
    background-color: #fff;
  }
  .facts {
    background: #fff;
    padding: 4px 9px;
    font-size: 12.5px;
  }

  .themes {
    position: absolute;
    right: 24px;
    top: 22px;
    z-index: 40;
    display: flex;
    gap: 8px;
    align-items: center;
  }
  .themes .label {
    font-size: 11px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    background: #fff;
    padding: 2px 4px;
  }
  .themes .zine-box {
    position: relative;
  }
  .themes .zine-box.is-on {
    background: var(--sp-pink);
  }
  .themes .zine-box.is-on::before {
    content: "";
    position: absolute;
    left: 50%;
    top: -7px;
    width: 34px;
    height: 12px;
    transform: translateX(-50%) rotate(-4deg);
    background: rgb(255 204 0 / 0.8);
  }
  .themes small {
    font-size: 10.5px;
    margin-left: 4px;
  }

  .basemap {
    position: absolute;
    right: 24px;
    bottom: 16px;
    z-index: 30;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;
    max-width: 30rem;
  }
  .attribution {
    font-size: 11px;
    text-align: right;
    background: rgb(255 255 255 / 0.8);
    padding: 1px 4px;
  }
  .attribution :global(a) {
    text-decoration: underline;
  }

  /* Phone/tablet: below the header piece; the step strip covers the bottom of the map. */
  @media (max-width: 1023px) {
    .map-tools {
      left: auto;
      right: 14px;
      top: 84px;
      align-items: flex-end;
      gap: 8px;
    }
    .zoom {
      display: none;
    }
    .themes {
      left: 14px;
      right: auto;
      top: 90px;
    }
    .themes .label,
    .themes .is-soon {
      display: none;
    }
    .basemap {
      left: 14px;
      right: auto;
      bottom: 82px;
      align-items: flex-start;
      /* leave room for the postcard thumbnail on the right */
      max-width: calc(100% - 130px);
    }
    .basemap :global(.zine-tape) {
      display: none;
    }
    .attribution {
      text-align: left;
      font-size: 10px;
    }
  }
  .map-shell {
    position: relative;
    display: flex;
    width: 100%;
    height: 100%;
    min-width: 0;
  }
  .map-shell.is-hidden {
    opacity: 0;
    pointer-events: none;
  }
  #map {
    position: absolute;
    inset: 0;
    z-index: 0;
  }
  #myCanvas {
    position: absolute;
    inset: 0;
    z-index: 1;
    width: 100%;
    height: 100%;
  }
  .map-ui {
    position: absolute;
    inset: 0;
    z-index: 10;
  }
</style>
