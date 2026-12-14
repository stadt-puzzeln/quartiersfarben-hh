// M3 mockups, round 2 — shared data, treemap and postcard renderer. No build step.
// See KONZEPT.md for the ideas behind D/E/F.
(function () {
  const CATS = {
    traffic: ["Verkehr", "#a1a4a4"],
    greenspace: ["Grünflächen", "#b2d0bb"],
    forest: ["Wald", "#7eb18e"],
    living: ["Wohnen", "#965d6f"],
    building: ["Arbeit & Bildung", "#df8154"],
    commerce: ["Handel & Gewerbe", "#eaa63e"],
    water: ["Wasser", "#9ed8ed"],
    leisure: ["Kultur & Freizeit", "#9077b5"],
    industry: ["Industrie", "#ceccb0"],
    other: ["Sonstiges", "#f5f7f5"],
  };
  const ORDER = Object.keys(CATS);

  // Altstadt = real app result (250 m); Volksdorf and Wilhelmsburg are invented for the mockup.
  const PLACES = {
    altstadt: { name: "Hamburg-Altstadt", anchor: "den Rathausmarkt", lat: 53.5511, lng: 9.9937,
      mix: { traffic: 26, building: 11, commerce: 36, water: 12, leisure: 14, other: 1 } },
    volksdorf: { name: "Volksdorf", anchor: "den Volksdorfer Marktplatz", lat: 53.6497, lng: 10.1611,
      mix: { traffic: 11, greenspace: 14, forest: 31, living: 34, water: 2, leisure: 4, other: 4 } },
    wilhelmsburg: { name: "Wilhelmsburg", anchor: "den Stübenplatz", lat: 53.4993, lng: 10.0069,
      mix: { traffic: 15, greenspace: 12, living: 19, building: 6, water: 16, industry: 28, other: 4 } },
  };

  const W = 444, H = 625.83; // card = 105 × 148 mm (same units as the app)
  const NS = "http://www.w3.org/2000/svg";
  const el = (name, attrs = {}, parent) => {
    const n = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  };

  /** Entries [key, pct] in app order, ≥ 1 %. */
  const entries = (place) => ORDER.filter((k) => (place.mix[k] || 0) >= 1).map((k) => [k, place.mix[k]]);
  const ranked = (place) => entries(place).slice().sort((a, b) => b[1] - a[1]);

  /** d3.treemapBinary-like split: keeps order, balances sums. */
  function binary(items, x0, y0, x1, y1, out) {
    if (items.length === 1) return out.push({ ...items[0], x0, y0, x1, y1 });
    const total = items.reduce((s, d) => s + d.v, 0);
    let acc = 0, i = 0;
    while (i < items.length - 1 && acc + items[i].v / 2 < total / 2) acc += items[i++].v;
    i = Math.max(1, Math.min(items.length - 1, i));
    const a = items.slice(0, i), b = items.slice(i);
    const sa = a.reduce((s, d) => s + d.v, 0) / total;
    if (x1 - x0 > y1 - y0) {
      const xm = x0 + (x1 - x0) * sa;
      binary(a, x0, y0, xm, y1, out); binary(b, xm, y0, x1, y1, out);
    } else {
      const ym = y0 + (y1 - y0) * sa;
      binary(a, x0, y0, x1, ym, out); binary(b, x0, ym, x1, y1, out);
    }
    return out;
  }

  // Mini-map: outline from the app (60 × 60 units); project lon/lat via the outline's bbox.
  let mmBox = null;
  function miniMapBox() {
    if (mmBox) return mmBox;
    const nums = window.MINIMAP.paths.join(" ").match(/-?\d+(\.\d+)?/g).map(Number);
    const xs = nums.filter((_, i) => i % 2 === 0), ys = nums.filter((_, i) => i % 2 === 1);
    mmBox = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    return mmBox;
  }
  const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  function miniMapPoint(lat, lng) {
    // Hamburg mainland bbox (Neuwerk dropped, as in miniMapOutline.js)
    const [lo0, lo1, la0, la1] = [9.7302, 10.3253, 53.3951, 53.7393];
    const [x0, y0, x1, y1] = miniMapBox();
    return [x0 + ((lng - lo0) / (lo1 - lo0)) * (x1 - x0), y1 - ((merc(lat) - merc(la0)) / (merc(la1) - merc(la0))) * (y1 - y0)];
  }

  /**
   * Postcard front, brand-true version used by all round-2 concepts:
   * calm treemap, bold place name + light explanatory line, mono coordinates,
   * mini-map drawn like the logo (black outline + colour field slightly offset).
   */
  function renderCard(svg, place, { title, coords = true, radius = 250, accent = "#fc0" } = {}) {
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.replaceChildren();
    el("rect", { width: W, height: H, fill: "#fff" }, svg);
    const cells = binary(entries(place).map(([k, v]) => ({ k, v })), 4, 4, W - 4, 502, []);
    for (const c of cells) {
      const x = c.x0 + 4, y = c.y0 + 4, w = c.x1 - c.x0 - 8, h = c.y1 - c.y0 - 8;
      el("rect", { x, y, width: w, height: h, fill: CATS[c.k][1] }, svg);
      if (w > 30 && h > 26) {
        const t = el("text", { x: x + w - 6, y: y + h - 8, "text-anchor": "end", "font-family": "Fira Mono", "font-size": 10, fill: "#111" }, svg);
        t.textContent = c.v + "%";
      }
    }
    const t = el("text", { x: 12, y: 540, "font-family": "Inter", "font-weight": 700, "font-size": 30, "letter-spacing": "-0.5", fill: "#111" }, svg);
    t.textContent = title || place.name;
    let size = 30;
    while (t.getComputedTextLength() > W - 110 && size > 14) t.setAttribute("font-size", (size -= 1));
    const sub = el("text", { x: 12, y: 562, "font-family": "Inter", "font-weight": 300, "font-size": 13, fill: "#111" }, svg);
    sub.textContent = `Flächennutzung im Umkreis von ${radius} m`;
    if (coords) {
      const c = el("text", { x: 12, y: 600, "font-family": "Fira Mono", "font-size": 10.5, fill: "#555" }, svg);
      c.textContent = `${place.lat.toFixed(5)} N · ${place.lng.toFixed(5)} E`;
    }
    const mm = el("g", { transform: `translate(${W - 74} ${H - 76})` }, svg);
    const shift = el("g", { transform: "translate(2.2 1.6)" }, mm); // offset colour field (logo technique)
    for (const d of window.MINIMAP.paths) el("path", { d, fill: accent, stroke: "none" }, shift);
    for (const d of window.MINIMAP.paths) el("path", { d, fill: "none", stroke: "#111", "stroke-width": 0.7, "vector-effect": "non-scaling-stroke" }, mm);
    const [mx, my] = miniMapPoint(place.lat, place.lng);
    el("circle", { cx: mx, cy: my, r: 3.2, fill: "#fff", stroke: "#111", "stroke-width": 1 }, mm);
    el("circle", { cx: mx, cy: my, r: 1.2, fill: "#111" }, mm);
  }

  /** "26 % Verkehr, 14 % Kultur & Freizeit und 12 % Wasser" */
  function sentence(place, n = 3) {
    const top = ranked(place).slice(0, n).map(([k, v]) => `<b>${v} %</b> ${CATS[k][0]}`);
    return top.slice(0, -1).join(", ") + " und " + top[top.length - 1];
  }

  /** Mockup-only control: switch the example place. */
  function placeSwitcher(onChange, initial = "altstadt") {
    const box = document.createElement("div");
    box.className = "mock-places";
    box.innerHTML = `<span>Mockup · Beispielort:</span>` +
      Object.entries(PLACES).map(([k, p]) => `<button data-k="${k}" class="${k === initial ? "on" : ""}">${p.name}</button>`).join("");
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      box.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      onChange(b.dataset.k);
    });
    document.body.appendChild(box);
  }

  window.QF2 = { CATS, ORDER, PLACES, entries, ranked, renderCard, sentence, placeSwitcher };
})();
