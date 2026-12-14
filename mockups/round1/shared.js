// M3 design mockup — shared markup + postcard renderer. No build step: open the HTML files directly.
// Each variant page calls QF.mount({ variant: "a" | "b" | "c" }) and styles the same structure.
(function () {
  const CATS = [
    ["traffic", "Verkehr", "#a1a4a4"],
    ["greenspace", "Grünflächen", "#b2d0bb"],
    ["forest", "Wald", "#7eb18e"],
    ["living", "Wohnen", "#965d6f"],
    ["building", "Arbeit & Bildung", "#df8154"],
    ["commerce", "Handel & Gewerbe", "#eaa63e"],
    ["water", "Wasser", "#9ed8ed"],
    ["leisure", "Kultur & Freizeit", "#9077b5"],
    ["industry", "Industrie", "#ceccb0"],
    ["other", "Sonstiges", "#f5f7f5"],
  ];
  // Real treemap from the app (Hamburg-Altstadt, 250 m), card = 444 × 625.83 units = 105 × 148 mm
  const CELLS = [
    [8, 8, 303, 177, "#a1a4a4", 26],
    [319, 8, 117, 177, "#df8154", 11],
    [8, 193, 241, 305, "#eaa63e", 36],
    [257, 193, 179, 136, "#9ed8ed", 12],
    [257, 337, 179, 161, "#9077b5", 14],
  ];
  const W = 444;
  const H = 625.83;
  const NS = "http://www.w3.org/2000/svg";

  // Per-variant postcard front styling (title + coordinates line): the part of the card M3 touches.
  const CARD_STYLE = {
    a: { pad: 8, title: { family: "'Archivo', sans-serif", weight: 900, size: 40, upper: true, stretch: "condensed" }, coords: "bar" },
    b: { pad: 8, title: { family: "'Space Grotesk', sans-serif", weight: 700, size: 36 }, coords: "dots" },
    c: { pad: 8, title: { family: "'Fira Mono', monospace", weight: 400, size: 30 }, coords: "stamp" },
  };

  function el(name, attrs = {}, parent) {
    const n = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  }

  function renderCard(svg, variant, { title, coords }) {
    const st = CARD_STYLE[variant];
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.replaceChildren();
    el("rect", { width: W, height: H, fill: "#fff" }, svg);
    for (const [x, y, w, h, fill, p] of CELLS) {
      el("rect", { x, y, width: w, height: h, fill }, svg);
      const t = el("text", { x: x + w - 6, y: y + h - 9, "text-anchor": "end", "font-family": "'Fira Mono', monospace", "font-size": 10 }, svg);
      t.textContent = p + "%";
    }
    const ty = 535; // same as the app: TITLE_Y 0.855 × card height
    const tt = el("text", {
      x: W / 2, y: ty, "text-anchor": "middle", fill: "#1a1a1a",
      "font-family": st.title.family, "font-weight": st.title.weight, "font-size": st.title.size,
      "font-stretch": st.title.stretch || "normal", class: "card-title",
    }, svg);
    tt.textContent = st.title.upper ? title.toUpperCase() : title;
    // shrink to fit
    let size = st.title.size;
    while (tt.getComputedTextLength() > W - 110 && size > 14) tt.setAttribute("font-size", (size -= 1));

    if (variant === "c") {
      // highlighter stroke behind the title
      const bb = tt.getBBox();
      const hl = el("rect", { x: bb.x - 6, y: bb.y + bb.height * 0.45, width: bb.width + 12, height: bb.height * 0.5, fill: "#f6c", opacity: 0.55, transform: `rotate(-1.2 ${W / 2} ${ty})` });
      svg.insertBefore(hl, tt);
    }
    if (variant === "b") {
      const bb = tt.getBBox();
      ["#fc0", "#f6c", "#069"].forEach((c, i) => el("rect", { x: bb.x + (bb.width / 3) * i, y: bb.y + bb.height + 3, width: bb.width / 3, height: 4, fill: c }, svg));
    }

    if (coords) {
      const txt = "53.55110 N · 9.99370 E";
      if (st.coords === "bar") {
        el("rect", { x: W / 2 - 93, y: 568, width: 186, height: 20, fill: "#fc0" }, svg);
        const c = el("text", { x: W / 2 - 85, y: 582, "font-family": "'Fira Mono', monospace", "font-size": 11, fill: "#1a1a1a" }, svg);
        c.textContent = txt;
      } else if (st.coords === "dots") {
        const c = el("text", { x: W / 2, y: 584, "text-anchor": "middle", "font-family": "'Fira Mono', monospace", "font-size": 11, fill: "#069" }, svg);
        c.textContent = "● " + txt;
      } else {
        const g = el("g", { transform: "translate(133 566) rotate(-3)" }, svg);
        el("rect", { width: 178, height: 26, fill: "none", stroke: "#069", "stroke-width": 1.5, "stroke-dasharray": "4 2", rx: 3 }, g);
        const c = el("text", { x: 89, y: 17, "text-anchor": "middle", "font-family": "'Fira Mono', monospace", "font-size": 11, fill: "#069" }, g);
        c.textContent = txt;
      }
    }
    const mm = el("g", { transform: `translate(${W - 72} ${H - 74})` }, svg);
    for (const d of window.MINIMAP.paths) el("path", { d, fill: variant === "a" ? "#fc0" : "none", stroke: "#000", "stroke-width": 0.65, "vector-effect": "non-scaling-stroke" }, mm);
    const [mx, my] = window.MINIMAP.marker;
    el("circle", { cx: mx, cy: my, r: 3, fill: variant === "a" ? "#f6c" : "#e3000f", stroke: variant === "a" ? "#000" : "none", "stroke-width": 0.8 }, mm);
  }

  const STEPS = [
    ["Ort finden", "Adresse in Hamburg suchen – oder die Karte verschieben."],
    ["Karte gestalten", "Eigener Text auf der Vorderseite, Koordinaten an/aus."],
    ["Herunterladen", "Als PDF, PNG oder SVG – auch druckfertig."],
  ];

  function sidebar(variant) {
    const step = (i, body) => `
      <section class="step step-${i + 1}">
        <h2 class="step-head"><span class="step-num">${i + 1}</span><span class="step-title">${STEPS[i][0]}</span></h2>
        <p class="step-hint">${STEPS[i][1]}</p>
        ${body}
      </section>`;
    return `
    <aside class="sidebar">
      <header class="brand">
        <img src="../../static/stadtpuzzeln-mark.svg" alt="" class="brand-mark" />
        <span class="brand-name">Stadt<b>.</b>puzzeln</span>
        <button class="lang">DE</button>
      </header>
      <div class="sidebar-body">
        <div class="hero">
          <h1 class="title"><span>Quartiers</span><span>farben</span></h1>
          <p class="claim">Hamburg · Flächennutzung als Postkarte</p>
          <p class="intro">Vom Wald zum Wasser, von der Industrie zum Park – die Nutzung des Bodens prägt unser Umfeld.
          Erkunden Sie Ihre Nachbarschaft und machen Sie daraus eine persönliche Postkarte.</p>
        </div>
        <nav class="themes" aria-label="Thema">
          <span class="themes-label">Thema</span>
          <div class="themes-row">
            <button class="theme is-active" data-theme="landuse"><i style="--c:#eaa63e"></i>Flächennutzung</button>
            <button class="theme" data-theme="trees"><i style="--c:#7eb18e"></i>Straßenbäume <em>bald</em></button>
            <button class="theme" data-theme="floors"><i style="--c:#069"></i>Geschosse <em>bald</em></button>
          </div>
        </nav>
        ${step(0, `<div class="search"><input placeholder="z. B. Rathausmarkt 1" /><span class="search-icon">⌕</span></div>`)}
        ${step(1, `<label class="field"><span>Text auf der Vorderseite</span><input placeholder="Hamburg-Altstadt" /></label>
          <label class="toggle"><input type="checkbox" id="coords-${variant}" checked /><span class="toggle-ui"></span>Koordinaten auf der Karte</label>`)}
        ${step(2, `
          <div class="pills" data-group="format"><button class="is-active">PDF</button><button>PNG</button><button>SVG</button></div>
          <div class="pills" data-group="sides"><button class="is-active">Beide Seiten</button><button>Vorne</button><button>Hinten</button></div>
          <details class="printshop"><summary>Für die Druckerei</summary>
            <label class="check"><input type="checkbox" /> 3 mm Beschnitt</label>
            <label class="check"><input type="checkbox" /> Schnittmarken</label>
          </details>
          <button class="cta">Postkarte herunterladen</button>`)}
        <footer class="foot">Daten: ALKIS Hamburg (LGV) · Karte: © OpenStreetMap · Ein Projekt von Stadtpuzzeln</footer>
      </div>
    </aside>`;
  }

  function stage() {
    return `
    <main class="stage">
      <div class="map"><div class="map-circle"></div><div class="map-dot"></div></div>
      <div class="map-tools">
        <div class="zoom"><button>+</button><button>−</button></div>
        <div class="radius"><span>Radius</span><div class="pills small" data-group="radius"><button class="is-active">250 m</button><button>500 m</button></div></div>
      </div>
      <div class="legend">${CATS.map(([, n, c]) => `<span><i style="--c:${c}"></i>${n}</span>`).join("")}</div>
      <div class="card-area">
        <div class="card-pages" role="tablist" aria-label="Postkarte">
          <button class="page is-active" data-page="front">Vorderseite</button>
          <button class="page" data-page="back">Rückseite</button>
          <button class="page is-soon" title="Zweite Karte: kommt mit M4">+ Karte 2 · Bäume</button>
        </div>
        <div class="card"><svg class="card-svg"></svg><img class="card-back" src="../assets/back.png" alt="Rückseite" hidden /></div>
      </div>
    </main>`;
  }

  function wire(root, variant) {
    root.querySelectorAll(".pills").forEach((g) =>
      g.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        g.querySelectorAll("button").forEach((x) => x.classList.toggle("is-active", x === b));
      }),
    );
    root.querySelectorAll(".theme").forEach((b) =>
      b.addEventListener("click", () => root.querySelectorAll(".theme").forEach((x) => x.classList.toggle("is-active", x === b))),
    );
    const svg = root.querySelector(".card-svg");
    const back = root.querySelector(".card-back");
    const titleInput = root.querySelector(".field input");
    const coords = root.querySelector(`#coords-${variant}`);
    const draw = () => renderCard(svg, variant, { title: titleInput.value.trim() || "Hamburg-Altstadt", coords: coords.checked });
    titleInput.addEventListener("input", draw);
    coords.addEventListener("change", draw);
    root.querySelectorAll(".page[data-page]").forEach((b) =>
      b.addEventListener("click", () => {
        root.querySelectorAll(".page[data-page]").forEach((x) => x.classList.toggle("is-active", x === b));
        const isBack = b.dataset.page === "back";
        svg.style.display = isBack ? "none" : "";
        back.hidden = !isBack;
        root.querySelector(".card").classList.toggle("is-back", isBack);
      }),
    );
    document.fonts.ready.then(draw);
    draw();
  }

  window.QF = {
    mount({ variant }) {
      const root = document.getElementById("app");
      root.className = `app variant-${variant}`;
      root.innerHTML = sidebar(variant) + stage();
      wire(root, variant);
    },
  };
})();
