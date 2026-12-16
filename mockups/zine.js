// Round 4 (J): postcard front and back in the "Zine" look. Needs common.js (QF2) and the
// Archivo + Fira Mono fonts on the page. SVGs must be in the DOM (getBBox / text measuring).
(function () {
  const { CATS, ranked, renderCard, piecePath } = window.QF2;
  const NS = "http://www.w3.org/2000/svg";
  const el = (name, attrs = {}, parent) => {
    const n = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  };
  const INK = "#1b1b1b", PINK = "#f6c", BLUE = "#069", TAPE = "rgba(255, 204, 0, .75)";

  /** Wrap `text` into lines no wider than `maxW` (measured with a throwaway <text>). */
  function wrap(svg, text, maxW, attrs) {
    const probe = el("text", { ...attrs, x: -9999, y: -9999 }, svg);
    const lines = []; let line = "";
    for (const w of text.split(" ")) {
      probe.textContent = line ? line + " " + w : w;
      if (probe.getComputedTextLength() > maxW && line) { lines.push(line); line = w; } else line = probe.textContent;
    }
    lines.push(line); probe.remove();
    return lines;
  }
  function textLines(svg, lines, x, y, lh, attrs) {
    const t = el("text", { x, y, ...attrs }, svg);
    lines.forEach((l, i) => { const s = el("tspan", { x, dy: i ? lh : 0 }, t); s.textContent = l; });
    return t;
  }
  function highlight(svg, textEl, color = PINK) {
    const bb = textEl.getBBox();
    const r = el("rect", { x: bb.x - 3, y: bb.y + bb.height * 0.45, width: bb.width + 6, height: bb.height * 0.5, fill: color, opacity: 0.75,
      transform: `rotate(-.6 ${bb.x} ${bb.y})` });
    svg.insertBefore(r, textEl);
  }

  /** Front: app treemap + mono title on a highlighter stroke, coordinates in a dashed box. */
  function front(svg, place, { title = "", coords = true, radius = 250 } = {}) {
    renderCard(svg, place, { title, coords, radius, font: "Fira Mono", accent: "none" });
    const t = [...svg.querySelectorAll("text")].find((x) => x.getAttribute("y") === "540");
    t.setAttribute("font-weight", 400); t.setAttribute("letter-spacing", 0);
    highlight(svg, t);
    const c = [...svg.querySelectorAll("text")].find((x) => x.textContent.includes(" N · "));
    if (c) {
      c.setAttribute("fill", BLUE);
      const cb = c.getBBox();
      el("rect", { x: cb.x - 6, y: cb.y - 4, width: cb.width + 12, height: cb.height + 8, fill: "none", stroke: BLUE, "stroke-dasharray": "3 2" }, svg);
    }
  }

  /** Back (148 × 105 mm, same unit scale as the front): left = map disk, question, legend;
   *  right = greeting, stamp box, address lines, QR + URL. */
  function back(svg, place, { title = "", url = "viddelfarven.stadtpuzzeln.de", drawMap = null, blurb = null } = {}) {
    const W = 625.83, H = 444, MID = W / 2;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.replaceChildren();
    el("rect", { width: W, height: H, fill: "#fff" }, svg);
    el("line", { x1: MID, y1: 22, x2: MID, y2: H - 22, stroke: INK, "stroke-width": 0.8, "stroke-dasharray": "4 3" }, svg);

    // left: logo, map disk with the double-dashed ring and a strip of tape
    el("image", { href: "../static/stadtpuzzeln-logo-horizontal.svg", x: 22, y: 20, height: 30, width: 120 }, svg);
    const cx = 96, cy = 196, r = 76;
    if (drawMap) drawMap(svg, { cx, cy, r, el }); else {
    const clip = el("clipPath", { id: "disk" }, el("defs", {}, svg));
    el("circle", { cx, cy, r }, clip);
    el("image", { href: "assets/map.jpg", x: cx - 150, y: cy - 94, width: 300, height: 188, preserveAspectRatio: "xMidYMid slice", "clip-path": "url(#disk)" }, svg);
    el("circle", { cx, cy, r, fill: "none", stroke: "#fff", "stroke-width": 1.6, "stroke-dasharray": "4 3" }, svg);
    el("circle", { cx, cy, r: r + 3, fill: "none", stroke: INK, "stroke-width": 1.2, "stroke-dasharray": "4 3" }, svg);
    el("circle", { cx, cy, r: 3, fill: INK, stroke: "#fff", "stroke-width": 1.6 }, svg);
    el("rect", { x: cx + 28, y: cy - r - 6, width: 58, height: 14, fill: TAPE, transform: `rotate(28 ${cx + 57} ${cy - r + 1})` }, svg);
    }

    // legend next to the disk: only what's in the circle, as paper labels
    const L = ranked(place);
        L.forEach(([k, v], i) => {
      const y = cy - (L.length * 19) / 2 + i * 19, x = 182;
      el("rect", { x, y, width: 116, height: 15, fill: "#fff", stroke: INK, "stroke-width": 0.8 }, svg);
      el("rect", { x: x + 5, y: y + 4, width: 7, height: 7, fill: CATS[k][1] }, svg);
      const t = el("text", { x: x + 17, y: y + 10.6, "font-family": "Fira Mono", "font-size": 7.2, fill: INK }, svg);
      t.textContent = CATS[k][0];
      const p = el("text", { x: x + 111, y: y + 10.6, "font-family": "Fira Mono", "font-size": 7.2, fill: INK, "text-anchor": "end" }, svg);
      p.textContent = v + " %";
    });

    // the question, Archivo, last line highlighted
    const q = "Wie viel Platz brauchen wir eigentlich, um zu wohnen, uns fortzubewegen und mal tief durchzuatmen?";
    const qa = { "font-family": "Archivo", "font-weight": 800, "font-size": 17, fill: INK };
    const lines = wrap(svg, q, MID - 46, qa);
    const y0 = H - 26 - (lines.length - 1) * 21;
    const qt = textLines(svg, lines, 22, y0, 21, qa);
    const last = qt.lastChild, bb = last.getBBox();
    svg.insertBefore(el("rect", { x: bb.x - 3, y: bb.y + bb.height * 0.45, width: bb.width + 6, height: bb.height * 0.5, fill: PINK, opacity: 0.75 }), qt);

    // right: greeting, stamp, address lines
    const g = el("text", { x: MID + 22, y: 46, "font-family": "Archivo", "font-weight": 800, "font-size": 15, fill: BLUE }, svg);
    g.textContent = "Grüße aus";
    const n = el("text", { x: MID + 22, y: 66, "font-family": "Fira Mono", "font-size": 14, fill: INK }, svg);
    n.textContent = title || place.name;
    el("rect", { x: W - 22 - 66, y: 22, width: 66, height: 82, fill: "none", stroke: INK, "stroke-width": 0.8, "stroke-dasharray": "4 3" }, svg);
    const st = el("text", { x: W - 22 - 33, y: 67, "font-family": "Fira Mono", "font-size": 7, fill: "#999", "text-anchor": "middle" }, svg);
    st.textContent = "Briefmarke";
    for (const y of [180, 222, 264]) el("line", { x1: MID + 22, y1: y, x2: W - 22, y2: y, stroke: INK, "stroke-width": 0.8, "stroke-dasharray": "1 3", "stroke-linecap": "round" }, svg);

    // QR + URL + blurb, bottom-aligned
    el("image", { href: "../static/qr.svg", x: MID + 22, y: H - 22 - 64, width: 64, height: 64 }, svg);
    const u = el("text", { x: MID + 96, y: H - 22 - 54, "font-family": "Fira Mono", "font-weight": 700, "font-size": 8, fill: INK }, svg);
    u.textContent = url;
    const ba = { "font-family": "Fira Mono", "font-size": 6.6, fill: "#333" };
    blurb = blurb || "Hamburg ist groß und vielfältig: Wald, Wiesen und Wasser treffen auf Industrie, Verkehr und urbanes Leben. Erkunden Sie Ihre Nachbarschaft und machen Sie daraus eine Postkarte.";
    textLines(svg, wrap(svg, blurb, W - 22 - (MID + 96), ba), MID + 96, H - 22 - 40, 9, ba);
  }

  window.ZINE = { front, back };
})();
