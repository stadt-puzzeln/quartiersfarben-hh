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
    altstadt: { name: "Hamburg-Altstadt", plz: "20095", anchor: "den Rathausmarkt", lat: 53.5511, lng: 9.9937,
      mix: { traffic: 26, building: 11, commerce: 36, water: 12, leisure: 14, other: 1 } },
    volksdorf: { name: "Volksdorf", plz: "22359", anchor: "den Volksdorfer Marktplatz", lat: 53.6497, lng: 10.1611,
      mix: { traffic: 11, greenspace: 14, forest: 31, living: 34, water: 2, leisure: 4, other: 4 } },
    wilhelmsburg: { name: "Wilhelmsburg", plz: "21107", anchor: "den Stübenplatz", lat: 53.4993, lng: 10.0069,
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
  function renderCard(svg, place, { title, coords = true, radius = 250, accent = "#fc0", font = "Inter", marker = "dot" } = {}) {
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.replaceChildren();
    el("rect", { width: W, height: H, fill: "#fff" }, svg);
    const cells = binary(entries(place).map(([k, v]) => ({ k, v })), 4, 4, W - 4, 502, []);
    for (const c of cells) {
      const x = c.x0 + 4, y = c.y0 + 4, w = c.x1 - c.x0 - 8, h = c.y1 - c.y0 - 8;
      el("rect", { x, y, width: Math.max(1, w), height: Math.max(1, h), fill: CATS[c.k][1] }, svg);
      if (w > 30 && h > 26) {
        const t = el("text", { x: x + w - 6, y: y + h - 8, "text-anchor": "end", "font-family": "Fira Mono", "font-size": 10, fill: "#111" }, svg);
        t.textContent = c.v + "%";
      }
    }
    const t = el("text", { x: 12, y: 540, "font-family": font, "font-weight": 700, "font-size": 30, "letter-spacing": "-0.5", fill: "#111" }, svg);
    t.textContent = title || place.name;
    let size = 30;
    while (t.getComputedTextLength() > W - 110 && size > 14) t.setAttribute("font-size", (size -= 1));
    const sub = el("text", { x: 12, y: 562, "font-family": font, "font-weight": 300, "font-size": 13, fill: "#111" }, svg);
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
    if (marker === "puzzle") {
      el("path", { d: piecePath(9, 9, { t: 1, r: 1, b: -1, l: -1 }, 3), transform: `translate(${mx - 4.5} ${my - 4.5}) rotate(45 4.5 4.5)`, fill: "#f6c", stroke: "#111", "stroke-width": 0.6 }, mm);
    } else {
      el("circle", { cx: mx, cy: my, r: 3.2, fill: "#fff", stroke: "#111", "stroke-width": 1 }, mm);
      el("circle", { cx: mx, cy: my, r: 1.2, fill: "#111" }, mm);
    }
  }

  /**
   * Jigsaw piece outline, w × h body; edges t/r/b/l: 1 = tab out, -1 = hole, 0 = flat.
   * k = knob size in px (the tab sticks out by k). Path starts at (0,0), clockwise.
   */
  function piecePath(w, h, { t = 0, r = 0, b = 0, l = 0 } = {}, k = 24) {
    const T = [[-0.5, 0], [-0.33, 0, -0.29, 0.17, -0.42, 0.33], [-0.62, 0.6, -0.42, 1, 0, 1], [0.42, 1, 0.62, 0.6, 0.42, 0.33], [0.29, 0.17, 0.33, 0, 0.5, 0]];
    const edge = (x0, y0, x1, y1, sign, nx, ny) => {
      const L = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / L, dy = (y1 - y0) / L;
      if (!sign) return `L${x1},${y1}`;
      const P = (u, v) => { const a = L / 2 + u * k, o = v * k * sign; return `${(x0 + dx * a + nx * o).toFixed(2)},${(y0 + dy * a + ny * o).toFixed(2)}`; };
      let d = `L${P(T[0][0], T[0][1])}`;
      for (const c of T.slice(1)) d += `C${P(c[0], c[1])} ${P(c[2], c[3])} ${P(c[4], c[5])}`;
      return d + `L${x1},${y1}`;
    };
    return `M0,0${edge(0, 0, w, 0, t, 0, -1)}${edge(w, 0, w, h, r, 1, 0)}${edge(w, h, 0, h, b, 0, 1)}${edge(0, h, 0, 0, l, -1, 0)}Z`;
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
    if (!document.querySelector("link[href='common.css']")) // round-3 pages don't load common.css
      box.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:8px;z-index:99;display:flex;gap:4px;align-items:center;font:12px system-ui,sans-serif;background:#222;color:#ddd;padding:6px 8px;border-radius:6px;opacity:.9";
    box.innerHTML = `<span>Mockup · Beispielort:</span>` +
      Object.entries(PLACES).map(([k, p]) => `<button data-k="${k}" class="${k === initial ? "on" : ""}">${p.name}</button>`).join("");
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      box.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      box.querySelectorAll("button").forEach((x) => (x.style.cssText = "color:#ddd;background:none;border:0;padding:3px 7px;border-radius:4px;cursor:pointer;" + (x === b ? "background:#555;color:#fff" : "")));
      onChange(b.dataset.k);
    });
    box.querySelectorAll("button").forEach((x) => (x.style.cssText = "color:#ddd;background:none;border:0;padding:3px 7px;border-radius:4px;cursor:pointer;" + (x.classList.contains("on") ? "background:#555;color:#fff" : "")));
    document.body.appendChild(box);
  }

  window.QF2 = { CATS, ORDER, PLACES, entries, ranked, renderCard, sentence, placeSwitcher, piecePath, miniMapPoint };
})();
