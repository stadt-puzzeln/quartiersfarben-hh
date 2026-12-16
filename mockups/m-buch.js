// M: the book to leaf through. Pages are built from the precomputed district data
// (assets/districts.js); cards are drawn with the same code as the app mockups (district.js).
(function () {
  const { D, front, inBezirk, km2, bbox, fit, merc, pathD, wms } = DIST;
  const { CATS, ORDER } = QF2;
  const NS = "http://www.w3.org/2000/svg";
  const $ = (id) => document.getElementById(id);
  const coll = new Intl.Collator("de");
  const bezirke = D.bezirke.slice().sort((a, b) => a.id - b.id);
  const stOf = (b) => inBezirk(b).sort((x, y) => coll.compare(x.name, y.name));
  const N = D.stadtteile.length;

  // ---- page list ---------------------------------------------------------------------
  // Page 1 is a right-hand page (the cover); then spreads. Bezirk openers and Stadtteil cards
  // always sit on a left page, their partner on the right.
  /** @type {{ kind: string, d?: any, part?: number, runner?: string }[]} */
  const pages = [{ kind: "cover" }, { kind: "intro" }, { kind: "hamburg" }, { kind: "toc", part: 0 }, { kind: "toc", part: 1 }];
  const firstPage = new Map(); // name → page index (for the contents and the jump list)
  for (const b of bezirke) {
    firstPage.set("bz:" + b.id, pages.length);
    pages.push({ kind: "opener", d: b, runner: b.name }, { kind: "card", d: b, mode: "bezirk", runner: b.name });
    for (const s of stOf(b)) {
      firstPage.set(s.name, pages.length);
      pages.push({ kind: "card", d: s, mode: "stadtteil", runner: b.name }, { kind: "info", d: s, runner: b.name });
    }
  }
  firstPage.set("compare", pages.length);
  pages.push({ kind: "compare", part: 0, runner: "Vergleich" }, { kind: "compare", part: 1, runner: "Vergleich" }, { kind: "back" });

  // ---- facts -------------------------------------------------------------------------
  /** The land use where this Stadtteil ranks highest among all 104 (share ≥ 3 %). */
  function bestRank(s) {
    let best = null;
    for (const k of ORDER) {
      const v = s.mix[k] || 0;
      if (v < 3) continue;
      const rank = 1 + D.stadtteile.filter((o) => (o.mix[k] || 0) > v).length;
      if (!best || rank < best.rank) best = { k, v, rank };
    }
    return best;
  }
  function factText(s) {
    const b = bestRank(s);
    if (!b) return "";
    const name = CATS[b.k][0];
    if (b.rank === 1) return `Nirgends in Hamburg ist der Anteil an ${name} höher: ${b.v} % der Fläche.`;
    return `Beim Anteil an ${name} (${b.v} %) liegt ${s.name} auf Platz ${b.rank} von ${N} Stadtteilen.`;
  }

  /** Drop polygons outside the mainland (Neuwerk), like mainlandGeometry() in the app. */
  function mainland(d) {
    const g = d.geometry;
    if (g.type !== "MultiPolygon") return d;
    const keep = g.coordinates.filter((poly) => poly[0].every(([lng]) => lng > 9.6));
    return keep.length ? { ...d, geometry: { type: "MultiPolygon", coordinates: keep } } : d;
  }

  // ---- drawing helpers -----------------------------------------------------------------
  /** Map clip of district `d` in an SVG, neighbours of the same kind as dashed lines. */
  function mapClip(svg, d, others, W, H, { label = false } = {}) {
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const f = fit(bbox(d.geometry), 0, 0, W, H, 6);
    const P = (c) => f.px(merc(c));
    const x0 = f.b[0] - f.px([f.b[0], f.b[3]])[0] / f.s, y1 = f.b[3] + f.px([f.b[0], f.b[3]])[1] / f.s;
    const ib = [x0, y1 - H / f.s, x0 + W / f.s, y1];
    const id = "c" + Math.random().toString(36).slice(2, 8);
    const dd = pathD(d.geometry, P);
    svg.innerHTML = `<defs><clipPath id="${id}"><path d="${dd}" /></clipPath></defs>
      <image href="${wms(ib, W * 2, H * 2)}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" clip-path="url(#${id})" />
      ${others.map((o) => `<path d="${pathD(o.geometry, P)}" fill="none" stroke="#069" stroke-width="${label ? 1 : 0.8}" stroke-dasharray="2 2" opacity=".8" />`).join("")}
      <path d="${dd}" fill="none" stroke="#1b1b1b" stroke-width="1.4" stroke-dasharray="4 3" stroke-linejoin="round" />`;
    if (label) {
      for (const o of others) {
        const ob = bbox(o.geometry);
        const [cx, cy] = f.px([(ob[0] + ob[2]) / 2, (ob[1] + ob[3]) / 2]);
        svg.insertAdjacentHTML("beforeend", `<text x="${cx}" y="${cy}" text-anchor="middle" font-family="Fira Mono" font-size="7.5" fill="#1b1b1b" paint-order="stroke" stroke="#fff" stroke-width="2.5">${o.name}</text>`);
      }
    }
  }
  const labels = (mix) => ORDER.filter((k) => mix[k]).sort((a, b) => mix[b] - mix[a])
    .map((k) => `<div><i style="background:${CATS[k][1]}"></i>${CATS[k][0]}<b>${mix[k]} %</b></div>`).join("");

  // ---- page renderers ---------------------------------------------------------------
  function render(el, i) {
    const p = pages[i];
    el.className = `page ${el.dataset.side} paper ${p ? (p.kind === "compare" ? "cmp" : p.kind) : "blank"}`;
    if (!p) { el.className = `page ${el.dataset.side} blank`; el.innerHTML = ""; return; }
    const folio = i > 0 && p.kind !== "back" && p.kind !== "compare" ? `<span class="folio">${i + 1}</span>` : "";
    const runner = p.runner ? `<span class="runner">${p.runner}</span>` : "";
    el.innerHTML = `${runner}<div class="pg"></div>${folio}`;
    const pg = el.querySelector(".pg");
    RENDER[p.kind](pg, p);
  }

  const RENDER = {
    cover(pg) {
      pg.innerHTML = `<div><span class="tape">Viddelfarven</span></div>
        <h1><span class="a">Hamburg</span><span class="b">in ${N + 7}</span><span>Postkarten</span></h1>
        <div class="mosaic">${D.stadtteile.map((s) => { const k = ORDER.reduce((a, c) => ((s.mix[c] || 0) > (s.mix[a] || 0) ? c : a)); return `<i style="background:${CATS[k][1]}" title="${s.name}"></i>`; }).join("")}</div>
        <p class="sub">Wie Hamburg seine Fläche nutzt: alle 7 Bezirke und ${N} Stadtteile, jede Farbe eine Nutzung.</p>`;
    },
    intro(pg) {
      pg.innerHTML = `<h2 style="font-size:24px;font-weight:900">So liest du die Karten</h2>
        <p style="font-size:12.5px;line-height:1.6">Jede Postkarte zeigt, wie die Fläche eines Stadtteils genutzt wird. Jedes Feld steht für eine Nutzung und ist so groß wie ihr Anteil an der Fläche: Wohnen, Verkehr, Grün, Wasser, Arbeit und mehr.</p>
        <p style="font-size:12.5px;line-height:1.6">Grundlage ist das Liegenschaftskataster (ALKIS): jedes Flurstück in Hamburg mit seiner tatsächlichen Nutzung, Stand ${D.updated}.</p>
        <div class="labels" style="margin-top:18px">${ORDER.map((k) => `<div><i style="background:${CATS[k][1]}"></i>${CATS[k][0]}</div>`).join("")}</div>
        <p style="font-size:10px;color:#555;margin-top:auto">Daten: Urban Data Platform Hamburg (LGV), dl-de/by-2-0 · Karten: GeoBasisKarten Hamburg (LGV) · Idee: Kiezcolors (CityLAB Berlin), Grätzlfarben (TU Wien), Quartierfarben (Basel)</p>`;
    },
    toc(pg, p) {
      const half = p.part === 0 ? bezirke.slice(0, 4) : bezirke.slice(4);
      pg.innerHTML = `${p.part === 0 ? `<h2 style="font-size:24px;font-weight:900;margin-bottom:4px">Inhalt</h2>` : ""}
        <div class="toc" style="columns:2;column-gap:16px;font-size:9.5px;line-height:1.3">${half.map((b) =>
          `<div style="break-inside:avoid"><a class="bz" data-page="${firstPage.get("bz:" + b.id)}"><span>${b.name}</span><span>${firstPage.get("bz:" + b.id) + 1}</span></a>
          ${stOf(b).map((s) => `<a data-page="${firstPage.get(s.name)}"><span>${s.name}</span><span>${firstPage.get(s.name) + 1}</span></a>`).join("")}</div>`).join("")}
          ${p.part === 1 ? `<a class="bz" data-page="${firstPage.get("compare")}"><span>Vergleich</span><span>${firstPage.get("compare") + 1}</span></a>` : ""}</div>`;
    },
    hamburg(pg) {
      pg.innerHTML = `<div class="cardbox"><svg></svg></div>`;
      const svg = pg.querySelector("svg");
      ZINE.front(svg, { name: "Hamburg", mix: D.hamburg.mix, lat: 53.55, lng: 10 }, { title: "Hamburg", coords: true });
      fixFront(svg, "Flächennutzung in ganz Hamburg", `7 Bezirke · ${N} Stadtteile · ${km2(D.hamburg.m2)}`);
    },
    opener(pg, p) {
      const b = mainland(p.d), st = stOf(p.d).map(mainland);
      pg.innerHTML = `<span class="tape" style="align-self:flex-start">Bezirk</span><h2>${b.name}</h2>
        <div class="facts">${st.length} Stadtteile · ${km2(b.m2)}</div><svg class="clip"></svg>`;
      const svg = pg.querySelector("svg");
      const box = pg.getBoundingClientRect();
      mapClip(svg, b, st, 352, Math.max(200, box.height - 150), { label: false });
    },
    card(pg, p) {
      pg.innerHTML = `<div class="cardbox"><svg></svg></div>`;
      front(pg.querySelector("svg"), p.d, p.mode);
    },
    info(pg, p) {
      const s = p.d;
      pg.innerHTML = `<h2>${s.name}</h2><div class="facts">Bezirk ${s.bezirkName} · ${km2(s.m2)}</div>
        <svg class="clip"></svg><div class="labels">${labels(s.mix)}</div><div class="fact">${factText(s)}</div>`;
      const nb = D.stadtteile.filter((o) => o !== s);
      mapClip(pg.querySelector("svg"), s, nb, 352, 250);
    },
    compare(pg, p) {
      const sorted = D.stadtteile.slice().sort((a, b) => (b.mix[sortKey] || 0) - (a.mix[sortKey] || 0));
      const half = 44; // the left page also carries the title and the sort buttons
      const rows = p.part === 0 ? sorted.slice(0, half) : sorted.slice(half);
      const off = p.part === 0 ? 0 : half;
      pg.innerHTML = (p.part === 0
        ? `<h2>Hamburg im Vergleich</h2><div class="note">Alle ${N} Stadtteile, sortiert nach ${CATS[sortKey][0]}:</div>
           <div class="sortby">${ORDER.map((k) => `<button data-k="${k}" class="${k === sortKey ? "on" : ""}"><i style="background:${CATS[k][1]}"></i>${CATS[k][0]}</button>`).join("")}</div>`
        : `<div class="note" style="margin-top:8px">… Fortsetzung</div>`) +
        `<div class="bars">${rows.map((s, i) => `<div>${off + i + 1}. ${s.name}</div><div class="cb">${[sortKey, ...ORDER.filter((k) => k !== sortKey)].filter((k) => s.mix[k]).map((k) => `<i style="width:${s.mix[k]}%;background:${CATS[k][1]}"></i>`).join("")}</div><div class="r">${s.mix[sortKey] || 0} %</div>`).join("")}</div>`;
    },
    back(pg) {
      pg.innerHTML = `<div style="margin:auto;text-align:center;font-size:13px;line-height:1.6">
        <div style="font-family:Archivo;font-weight:900;font-size:28px;line-height:.9"><span style="color:#f6c">Viddel</span><br><span style="color:#069;margin-left:12px">farven</span></div>
        <p>Deinen eigenen Ort als Postkarte:<br><b>viddelfarven.stadtpuzzeln.de</b></p>
        <img src="../static/qr.svg" width="90" height="90" alt="" /></div>`;
    },
  };

  /** Hamburg card: subtitle and facts box (renderCard writes coordinates there). */
  function fixFront(svg, subtitle, facts) {
    const texts = [...svg.querySelectorAll("text")];
    texts.find((t) => t.getAttribute("y") === "562").textContent = subtitle;
    const c = texts.find((t) => t.textContent.includes(" N · "));
    c.textContent = facts;
    const box = [...svg.querySelectorAll("rect")].find((r) => r.getAttribute("stroke-dasharray") === "3 2");
    const cb = c.getBBox();
    box.setAttribute("x", cb.x - 6); box.setAttribute("width", cb.width + 12);
  }

  // ---- spreads, turning, navigation ----------------------------------------------------
  const book = $("book");
  const single = () => matchMedia("(max-width: 900px)").matches;
  let sortKey = "greenspace";
  let spread = 0; // spread k shows pages 2k-1 (left) and 2k (right)
  let page = 0; // single-page mode
  const spreads = Math.ceil((pages.length + 1) / 2);
  let busy = false;

  function pageEl(side, i) {
    const el = document.createElement("div");
    el.dataset.side = side;
    return el;
  }
  function draw() {
    book.innerHTML = "";
    if (single()) {
      const r = pageEl("r");
      book.append(r);
      render(r, page);
    } else {
      const l = pageEl("l"), r = pageEl("r");
      book.append(l, r);
      render(l, 2 * spread - 1);
      render(r, 2 * spread);
    }
    updateNav();
  }
  function updateNav() {
    const i = single() ? page : 2 * spread;
    const p = pages[Math.min(i, pages.length - 1)] ?? pages[i - 1];
    $("prev").disabled = single() ? page === 0 : spread === 0;
    $("next").disabled = single() ? page === pages.length - 1 : spread === spreads - 1;
    const nums = single() ? `Seite ${page + 1}` : spread === 0 ? "Umschlag" : `Seite ${2 * spread}–${Math.min(2 * spread + 1, pages.length)}`;
    const what = p?.d ? (p.mode === "bezirk" || p.kind === "opener" ? "Bezirk " + p.d.name : p.d.name) : { toc: "Inhalt", intro: "Einleitung", hamburg: "Hamburg", compare: "Vergleich", cover: "", back: "Rückseite" }[p?.kind] ?? "";
    $("where").textContent = `${nums}${what ? " · " + what : ""}`;
    const bzNow = p?.runner;
    document.querySelectorAll("#chips .chip").forEach((c) => c.classList.toggle("on", c.textContent === bzNow));
    const sel = p?.kind === "card" && p.mode === "stadtteil" ? p.d.name : p?.kind === "info" ? p.d.name : "";
    $("jump").value = sel;
    history.replaceState(null, "", "#" + (single() ? "p=" + (page + 1) : "p=" + (2 * spread)));
  }

  /** Turn one leaf forward (+1) or back (-1), with the paper animation on desktop. */
  function turn(dir) {
    if (busy) return;
    if (single()) { page = Math.max(0, Math.min(pages.length - 1, page + dir)); return draw(); }
    const to = spread + dir;
    if (to < 0 || to >= spreads) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { spread = to; return draw(); }
    busy = true;
    book.innerHTML = "";
    const l = pageEl("l"), r = pageEl("r");
    book.append(l, r);
    const leaf = document.createElement("div");
    leaf.className = "leaf" + (dir < 0 ? " back-turn" : "");
    const a = pageEl(dir > 0 ? "r" : "l"), b = pageEl(dir > 0 ? "l" : "r");
    leaf.append(a, b);
    book.append(leaf);
    if (dir > 0) {
      render(l, 2 * spread - 1); render(r, 2 * to);
      render(a, 2 * spread); render(b, 2 * to - 1);
    } else {
      render(l, 2 * to - 1); render(r, 2 * spread);
      render(a, 2 * spread - 1); render(b, 2 * to);
    }
    b.classList.add("flip");
    requestAnimationFrame(() => requestAnimationFrame(() => (leaf.style.transform = `rotateY(${dir > 0 ? -180 : 180}deg)`)));
    leaf.addEventListener("transitionend", () => { spread = to; busy = false; draw(); }, { once: true });
  }
  function goToPage(i) {
    if (single()) page = i;
    else spread = Math.floor((i + 1) / 2);
    draw();
  }

  $("prev").onclick = () => turn(-1);
  $("next").onclick = () => turn(1);
  addEventListener("keydown", (e) => {
    if (e.target.closest?.("select")) return;
    if (e.key === "ArrowRight") turn(1);
    if (e.key === "ArrowLeft") turn(-1);
  });
  let tx = null;
  $("stage").addEventListener("touchstart", (e) => (tx = e.touches[0].clientX), { passive: true });
  $("stage").addEventListener("touchend", (e) => {
    if (tx == null) return;
    const dx = e.changedTouches[0].clientX - tx;
    if (Math.abs(dx) > 50) turn(dx < 0 ? 1 : -1);
    tx = null;
  });
  book.addEventListener("click", (e) => {
    const a = e.target.closest("[data-page]");
    if (a) return goToPage(+a.dataset.page);
    const s = e.target.closest(".sortby button");
    if (s) { sortKey = s.dataset.k; draw(); }
  });
  document.querySelector("[data-go=toc]").onclick = () => goToPage(3);
  $("chips").innerHTML = bezirke.map((b) => `<button class="chip" data-page="${firstPage.get("bz:" + b.id)}">${b.name}</button>`).join(" ");
  $("chips").onclick = (e) => { const c = e.target.closest("[data-page]"); if (c) goToPage(+c.dataset.page); };
  $("jump").innerHTML = `<option value="">Stadtteil aufschlagen …</option>` +
    D.stadtteile.slice().sort((a, b) => coll.compare(a.name, b.name)).map((s) => `<option>${s.name}</option>`).join("");
  $("jump").onchange = (e) => { if (e.target.value) goToPage(firstPage.get(e.target.value)); };

  const m = location.hash.match(/p=(\d+)/);
  if (m) { const i = +m[1] - 1; if (single()) page = i; else spread = Math.floor((i + 1) / 2); }
  addEventListener("resize", draw);
  document.fonts.ready.then(draw);
})();
