// M5 mockups: Stadtteil / Bezirk postcards from the precomputed shares (assets/districts.js,
// generated from static/districts.json). Needs common.js (QF2) + zine.js (ZINE).
(function () {
  const { miniMapPoint, piecePath } = window.QF2;
  const D = window.DISTRICTS;
  const NS = "http://www.w3.org/2000/svg";
  const INK = "#1b1b1b", PINK = "#f6c", BLUE = "#069", TAPE = "rgba(255, 204, 0, .75)";
  const el = (name, attrs = {}, parent) => {
    const n = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  };

  // ---- geometry -------------------------------------------------------------------------
  const R = 6378137;
  const merc = ([lng, lat]) => [(R * lng * Math.PI) / 180, R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))];
  const rings = (g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);
  function bbox(g) {
    let b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const poly of rings(g)) for (const [x, y] of poly[0].map(merc)) b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)];
    return b;
  }
  /** Fit mercator bbox `b` into the box [x, y, w, h]; returns {s, px(m)} */
  function fit(b, x, y, w, h, pad = 0) {
    const s = Math.min((w - 2 * pad) / (b[2] - b[0]), (h - 2 * pad) / (b[3] - b[1]));
    const ox = x + (w - (b[2] - b[0]) * s) / 2, oy = y + (h - (b[3] - b[1]) * s) / 2;
    return { s, b, px: ([mx, my]) => [ox + (mx - b[0]) * s, oy + (b[3] - my) * s] };
  }
  const pathD = (g, project) => rings(g).map((poly) => poly.map((ring) =>
    "M" + ring.map((c) => project(c).map((v) => v.toFixed(1)).join(",")).join("L") + "Z").join("")).join("");
  const wms = (b, w, h) => "https://geodienste.hamburg.de/HH_WMS_Geobasiskarten_GB?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap" +
    `&LAYERS=geobasiskarten_graublau&STYLES=&CRS=EPSG:3857&BBOX=${b.map((v) => v.toFixed(0)).join(",")}&WIDTH=${Math.round(w)}&HEIGHT=${Math.round(h)}&FORMAT=image/png`;
  /** lng/lat centre of the bbox (for the card's minimap anchor) */
  const centre = (g) => { const b = bbox(g); return [((b[0] + b[2]) / 2 / R) * 180 / Math.PI, (2 * Math.atan(Math.exp((b[1] + b[3]) / 2 / R)) - Math.PI / 2) * 180 / Math.PI]; };

  // ---- data -----------------------------------------------------------------------------
  const km2 = (m2) => (m2 / 1e6).toLocaleString("de-DE", { maximumFractionDigits: m2 < 1e7 ? 1 : 0, minimumFractionDigits: m2 < 1e7 ? 1 : 0 }) + " km²";
  const all = (mode) => (mode === "bezirk" ? D.bezirke : D.stadtteile);
  const find = (mode, name) => all(mode).find((d) => d.name === name);
  const place = (d) => { const [lng, lat] = centre(d.geometry); return { name: d.name, mix: d.mix, lat, lng }; };
  const inBezirk = (b) => D.stadtteile.filter((s) => s.bezirk === b.id);
  const facts = (d, mode) => (mode === "bezirk" ? `${inBezirk(d).length} Stadtteile · ${km2(d.m2)}` : `Bezirk ${d.bezirkName} · ${km2(d.m2)}`);
  const cardTitle = (d, mode) => (mode === "bezirk" ? "Bezirk " + d.name : d.name);

  // ---- front ----------------------------------------------------------------------------
  function front(svg, d, mode, { title = "" } = {}) {
    window.ZINE.front(svg, place(d), { title: title || cardTitle(d, mode), coords: true });
    const texts = [...svg.querySelectorAll("text")];
    texts.find((t) => t.getAttribute("y") === "562").textContent = mode === "bezirk" ? "Flächennutzung im ganzen Bezirk" : "Flächennutzung im ganzen Stadtteil";
    // coordinates box -> facts box
    const c = texts.find((t) => t.textContent.includes(" N · "));
    c.textContent = facts(d, mode);
    const box = [...svg.querySelectorAll("rect")].find((r) => r.getAttribute("stroke-dasharray") === "3 2");
    const cb = c.getBBox();
    box.setAttribute("x", cb.x - 6); box.setAttribute("width", cb.width + 12);
    // minimap: drop the dot, draw the district in pink inside the outline
    const mm = [...svg.querySelectorAll("g")].find((g) => (g.getAttribute("transform") || "").startsWith("translate(") && g.querySelector("g"));
    mm.querySelectorAll(":scope > circle").forEach((x) => x.remove());
    const pr = ([lng, lat]) => miniMapPoint(lat, lng);
    el("path", { d: pathD(d.geometry, pr), fill: PINK, stroke: INK, "stroke-width": 0.6, "vector-effect": "non-scaling-stroke" }, mm);
  }

  // ---- back -----------------------------------------------------------------------------
  /** Map area left of the legend: variant "A" = basemap clipped to the outline, "B" = outline
   *  in the logo technique with the neighbours as dashed lines. */
  function back(svg, d, mode, { title = "", variant = "A" } = {}) {
    const blurb = `Die Vorderseite zeigt, wie die Fläche ${mode === "bezirk" ? "im Bezirk" : "im Stadtteil"} ${d.name} genutzt wird: jede Farbe eine Nutzung, jedes Feld so groß wie ihr Anteil. Deinen eigenen Ort als Postkarte gibt's über den QR-Code.`;
    window.ZINE.back(svg, place(d), {
      title: title || cardTitle(d, mode), blurb,
      drawMap: (svg) => {
        const BX = 18, BY = 74, BW = 158, BH = 232;
        const f = fit(bbox(d.geometry), BX, BY, BW, BH, 4);
        const dd = pathD(d.geometry, (c) => f.px(merc(c)));
        const defs = el("defs", {}, svg);
        if (variant === "A") {
          const clip = el("clipPath", { id: "dshape" }, defs);
          el("path", { d: dd }, clip);
          // the image covers the whole box: mercator bbox of the box
          const x0 = f.b[0] - (f.px([f.b[0], f.b[3]])[0] - BX) / f.s, y1 = f.b[3] + (f.px([f.b[0], f.b[3]])[1] - BY) / f.s;
          const ib = [x0, y1 - BH / f.s, x0 + BW / f.s, y1];
          el("image", { href: wms(ib, BW * 4, BH * 4), x: BX, y: BY, width: BW, height: BH, preserveAspectRatio: "none", "clip-path": "url(#dshape)" }, svg);
          el("path", { d: dd, fill: "none", stroke: INK, "stroke-width": 1.4, "stroke-dasharray": "4 3", "stroke-linejoin": "round" }, svg);
        } else {
          const nb = (mode === "bezirk" ? D.bezirke : D.stadtteile).filter((x) => x !== d);
          const g = el("g", {}, svg);
          const clip = el("clipPath", { id: "dbox" }, defs);
          el("rect", { x: BX - 8, y: BY - 8, width: BW + 16, height: BH + 16 }, clip);
          g.setAttribute("clip-path", "url(#dbox)");
          for (const n of nb) el("path", { d: pathD(n.geometry, (c) => f.px(merc(c))), fill: "none", stroke: "#999", "stroke-width": 0.6, "stroke-dasharray": "2 2" }, g);
          el("path", { d: dd, fill: PINK, transform: "translate(3 2.2)", style: "mix-blend-mode:multiply" }, svg);
          el("path", { d: dd, fill: "none", stroke: INK, "stroke-width": 1.2, "stroke-linejoin": "round" }, svg);
        }
        // tape strip with the area, like the radius tape in the app
        const tx = BX + BW - 64, ty = BY - 2;
        el("rect", { x: tx, y: ty, width: 70, height: 15, fill: TAPE, transform: `rotate(-4 ${tx} ${ty})` }, svg);
        const t = el("text", { x: tx + 35, y: ty + 10.8, "text-anchor": "middle", "font-family": "Fira Mono", "font-size": 7.6, fill: INK, transform: `rotate(-4 ${tx} ${ty})` }, svg);
        t.textContent = km2(d.m2);
      },
    });
    // credit below the map, as on the app's back
    const cr = el("text", { x: 22, y: 322, "font-family": "Fira Mono", "font-size": 6, fill: "#555" }, svg);
    cr.textContent = "Karte & Daten: © FHH, LGV · dl-de/by-2-0";
  }

  window.DIST = { D, all, find, place, front, back, bbox, fit, merc, pathD, wms, km2, facts, inBezirk, cardTitle, piecePath };
})();
