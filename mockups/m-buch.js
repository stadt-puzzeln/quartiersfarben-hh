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

  // ---- options (the "Anpassen" panel) ---------------------------------------------------
  const opt = {
    title: "", // empty = automatic "Hamburg in N Postkarten"
    sub: "",
    dedication: "",
    scope: "all", // "all" | "bz:<id>" | "custom"
    custom: new Set(["Ottensen", "Altona-Altstadt", "St. Pauli", "Sternschanze", "Eimsbüttel", "Wilhelmsburg", "Finkenwerder"]),
    order: "bezirk", // "bezirk" | "az"
    bezirkCards: true,
    layout: "karten", // "karten" = fronts only | "info" = card + info page per Stadtteil
    fit: "full", // "full" = card scaled to the page (A6 → A5) | "taped" = real size on the page
    intro: true,
    compare: true,
  };
  const selected = () => D.stadtteile.filter((s) =>
    opt.scope === "all" ? true : opt.scope === "custom" ? opt.custom.has(s.name) : "bz:" + s.bezirk === opt.scope);
  const cardCount = () => {
    const st = selected();
    const bz = opt.bezirkCards && opt.order === "bezirk" ? bezirke.filter((b) => st.some((s) => s.bezirk === b.id)).length : 0;
    return st.length + bz + (opt.scope === "all" ? 1 : 0);
  };
  const autoTitle = () => {
    if (opt.scope.startsWith("bz:")) return `${bezirke.find((b) => "bz:" + b.id === opt.scope).name} in ${cardCount()} Postkarten`;
    if (opt.scope === "custom") return `Mein Hamburg in ${cardCount()} Postkarten`;
    return `Hamburg in ${cardCount()} Postkarten`;
  };
  const title = () => opt.title.trim() || autoTitle();

  // ---- page list ---------------------------------------------------------------------
  // Page 1 is a right-hand page (the cover); then spreads. In the info layout a Stadtteil card
  // always sits on a left page with its info page on the right (blank pages pad when needed).
  /** @type {{ kind: string, d?: any, part?: number, runner?: string, rows?: any[] }[]} */
  let pages = [];
  let firstPage = new Map(); // key → page index (contents, chips, jump list)
  function build() {
    const st = selected();
    const groups = opt.order === "bezirk"
      ? bezirke.map((b) => ({ b, st: stOf(b).filter((s) => st.includes(s)) })).filter((g) => g.st.length)
      : [{ b: null, st: st.slice().sort((x, y) => coll.compare(x.name, y.name)) }];
    // contents rows (header rows count double), split into pages
    const rows = [];
    for (const g of groups) {
      if (g.b) rows.push({ bz: g.b });
      for (const s of g.st) rows.push({ s });
    }
    if (opt.compare) rows.push({ cmp: true });
    const tocPages = [];
    let cur = [], used = 0;
    for (const r of rows) {
      const cap = tocPages.length === 0 ? 72 : 82, h = r.s ? 1 : 2;
      if (used + h > cap) { tocPages.push(cur); cur = []; used = 0; }
      cur.push(r); used += h;
    }
    tocPages.push(cur);

    pages = [{ kind: "cover" }];
    if (opt.dedication.trim()) pages.push({ kind: "dedication" });
    if (opt.intro) pages.push({ kind: "intro" });
    if (pages.length % 2 === 0 && tocPages.length > 1) pages.push({ kind: "blank" }); // contents as a spread
    tocPages.forEach((rows, part) => pages.push({ kind: "toc", part, rows }));
    if (opt.scope === "all") pages.push({ kind: "hamburg" });
    firstPage = new Map();
    const left = () => { if (opt.layout === "info" && pages.length % 2 === 0) pages.push({ kind: "blank" }); };
    for (const g of groups) {
      const runner = g.b ? g.b.name : "";
      if (g.b && opt.bezirkCards) {
        left();
        firstPage.set("bz:" + g.b.id, pages.length);
        if (opt.layout === "info") pages.push({ kind: "opener", d: g.b, runner });
        pages.push({ kind: "card", d: g.b, mode: "bezirk", runner });
      }
      for (const s of g.st) {
        left();
        if (g.b && !firstPage.has("bz:" + g.b.id)) firstPage.set("bz:" + g.b.id, pages.length);
        firstPage.set(s.name, pages.length);
        pages.push({ kind: "card", d: s, mode: "stadtteil", runner });
        if (opt.layout === "info") pages.push({ kind: "info", d: s, runner });
      }
    }
    if (opt.compare) {
      if (pages.length % 2 === 0) pages.push({ kind: "blank" });
      firstPage.set("compare", pages.length);
      pages.push({ kind: "compare", part: 0, runner: "Vergleich" }, { kind: "compare", part: 1, runner: "Vergleich" });
    }
    if (pages.length % 2 === 1) pages.push({ kind: "blank" }); // back cover on its own (left) page
    pages.push({ kind: "back" });
    firstPage.set("toc", pages.findIndex((p) => p.kind === "toc"));
  }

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
    if (!p) { el.className = `page ${el.dataset.side} void`; el.innerHTML = ""; return; }
    const full = p.kind === "card" && opt.fit === "full";
    el.className = `page ${el.dataset.side} paper ${p.kind === "compare" ? "cmp" : p.kind}${full ? " full" : ""}`;
    if (p.kind === "blank") { el.innerHTML = ""; return; }
    const folio = i > 0 && !full && !["back", "compare", "cover"].includes(p.kind) ? `<span class="folio">${i + 1}</span>` : "";
    const runner = p.runner && !full ? `<span class="runner">${p.runner}</span>` : "";
    el.innerHTML = `${runner}<div class="pg"></div>${folio}`;
    const pg = el.querySelector(".pg");
    RENDER[p.kind](pg, p);
  }

  const RENDER = {
    cover(pg) {
      const lines = splitTitle(title());
      const longest = Math.max(...lines.map((l) => l.length));
      const st = selected();
      const cols = Math.max(8, Math.ceil(Math.sqrt(st.length * 1.3)));
      pg.innerHTML = `<div><span class="tape">Viddelfarven</span></div>
        <h1 style="font-size:${Math.min(52, Math.floor(560 / longest))}px">${lines.map((l, i) => `<span class="${["a", "b", ""][i] || ""}">${esc(l)}</span>`).join("")}</h1>
        <div class="mosaic" style="grid-template-columns:repeat(${cols},1fr)">${st.map((s) => { const k = ORDER.reduce((a, c) => ((s.mix[c] || 0) > (s.mix[a] || 0) ? c : a)); return `<i style="background:${CATS[k][1]}" title="${s.name}"></i>`; }).join("")}</div>
        <p class="sub">${esc(opt.sub.trim() || autoSub())}</p>`;
    },
    dedication(pg) {
      pg.innerHTML = `<p class="dedi">${esc(opt.dedication).replace(/\n/g, "<br>")}</p>`;
    },
    intro(pg) {
      pg.innerHTML = `<h2 style="font-size:24px;font-weight:900">So liest du die Karten</h2>
        <p style="font-size:12.5px;line-height:1.6">Jede Postkarte zeigt, wie die Fläche eines Stadtteils genutzt wird. Jedes Feld steht für eine Nutzung und ist so groß wie ihr Anteil an der Fläche: Wohnen, Verkehr, Grün, Wasser, Arbeit und mehr.</p>
        <p style="font-size:12.5px;line-height:1.6">Grundlage ist das Liegenschaftskataster (ALKIS): jedes Flurstück in Hamburg mit seiner tatsächlichen Nutzung, Stand ${D.updated}.</p>
        <div class="labels" style="margin-top:18px">${ORDER.map((k) => `<div><i style="background:${CATS[k][1]}"></i>${CATS[k][0]}</div>`).join("")}</div>
        <p style="font-size:10px;color:#555;margin-top:auto">Daten: Urban Data Platform Hamburg (LGV), dl-de/by-2-0 · Karten: GeoBasisKarten Hamburg (LGV) · Idee: Kiezcolors (CityLAB Berlin), Grätzlfarben (TU Wien), Quartierfarben (Basel)</p>`;
    },
    toc(pg, p) {
      const a = (key, name, cls = "") => `<a class="${cls}" data-page="${firstPage.get(key)}"><span>${name}</span><span>${firstPage.get(key) + 1}</span></a>`;
      const few = selected().length < 30;
      pg.innerHTML = `${p.part === 0 ? `<h2 style="font-size:24px;font-weight:900;margin-bottom:4px">Inhalt</h2>` : ""}
        <div class="toc" style="columns:${few ? 1 : 2};column-gap:16px;font-size:${few ? 12 : 9.5}px;line-height:${few ? 1.55 : 1.3}">${p.rows.map((r) =>
          r.bz ? (firstPage.has("bz:" + r.bz.id) ? a("bz:" + r.bz.id, r.bz.name, "bz") : "")
          : r.s ? a(r.s.name, r.s.name) : a("compare", "Vergleich", "bz")).join("")}</div>`;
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
      pg.innerHTML = opt.fit === "full" ? `<svg preserveAspectRatio="xMidYMid slice"></svg>` : `<div class="cardbox"><svg></svg></div>`;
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
      const sorted = selected().sort((a, b) => (b.mix[sortKey] || 0) - (a.mix[sortKey] || 0));
      const half = Math.min(44, Math.ceil(sorted.length / 2)); // the left page also carries the title and the sort buttons
      const rows = p.part === 0 ? sorted.slice(0, half) : sorted.slice(half);
      const off = p.part === 0 ? 0 : half;
      pg.innerHTML = (p.part === 0
        ? `<h2>Im Vergleich</h2><div class="note">${sorted.length === N ? "Alle " : ""}${sorted.length} Stadtteile, sortiert nach ${CATS[sortKey][0]}:</div>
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

  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  /** Up to three cover lines of similar length (pink, blue, ink). */
  function splitTitle(t) {
    const words = t.split(/\s+/);
    if (words.length <= 3) return words;
    const target = t.length / 3, lines = [""];
    for (const w of words) {
      const l = lines[lines.length - 1];
      if (l && l.length + w.length / 2 > target && lines.length < 3) lines.push(w);
      else lines[lines.length - 1] = l ? l + " " + w : w;
    }
    return lines;
  }
  function autoSub() {
    const n = selected().length;
    if (opt.scope === "all") return `Wie Hamburg seine Fläche nutzt: alle 7 Bezirke und ${N} Stadtteile, jede Farbe eine Nutzung.`;
    return `Wie ${n === 1 ? "ein Stadtteil" : n + " Stadtteile"} ihre Fläche nutzen, jede Farbe eine Nutzung.`;
  }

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
  const spreads = () => Math.ceil((pages.length + 1) / 2);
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
    const lp = single() ? null : pages[2 * spread - 1];
    $("prev").disabled = single() ? page === 0 : spread === 0;
    $("next").disabled = single() ? page === pages.length - 1 : spread === spreads() - 1;
    const nums = single() ? `Seite ${page + 1}` : spread === 0 ? "Umschlag" : `Seite ${2 * spread}–${Math.min(2 * spread + 1, pages.length)}`;
    const what = p?.kind === "blank" ? "" : p?.d ? (p.mode === "bezirk" || p.kind === "opener" ? "Bezirk " + p.d.name : p.d.name) : { toc: "Inhalt", intro: "Einleitung", dedication: "Widmung", hamburg: "Hamburg", compare: "Vergleich", cover: "", back: "Rückseite" }[p?.kind] ?? "";
    const both = lp?.kind === "card" && p?.kind === "card" ? `${lp.d.name} / ${p.d.name}` : "";
    $("where").textContent = `${nums}${both || what ? " · " + (both || what) : ""}`;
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
    if (to < 0 || to >= spreads()) return;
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
    if (e.target.closest?.("select, input, textarea")) return;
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
  document.querySelector("[data-go=toc]").onclick = () => goToPage(firstPage.get("toc"));
  $("chips").onclick = (e) => { const c = e.target.closest("[data-key]"); if (c) goToPage(firstPage.get(c.dataset.key)); };
  $("jump").onchange = (e) => { if (e.target.value) goToPage(firstPage.get(e.target.value)); };
  function refreshJump() {
    $("chips").innerHTML = bezirke.filter((b) => firstPage.has("bz:" + b.id))
      .map((b) => `<button class="chip" data-key="bz:${b.id}">${b.name}</button>`).join(" ");
    $("jump").innerHTML = `<option value="">Stadtteil aufschlagen …</option>` +
      selected().sort((a, b) => coll.compare(a.name, b.name)).map((s) => `<option>${s.name}</option>`).join("");
  }

  // ---- the "Anpassen" panel ------------------------------------------------------------
  const panel = $("panel");
  $("customize").onclick = () => {
    panel.hidden = !panel.hidden;
    $("customize").classList.toggle("on", !panel.hidden);
    document.body.classList.toggle("panel-open", !panel.hidden);
  };
  $("panel-close").onclick = () => $("customize").click();
  function renderPanel() {
    const pills = (name, items) => `<div class="pills" role="radiogroup">${items.map(([v, l]) =>
      `<label><input type="radio" name="${name}" value="${v}" ${String(opt[name]) === v ? "checked" : ""}><span>${l}</span></label>`).join("")}</div>`;
    $("panel-body").innerHTML = `
      <label class="f">Titel<input name="title" value="${esc(opt.title)}" placeholder="${esc(autoTitle())}"></label>
      <label class="f">Untertitel<input name="sub" value="${esc(opt.sub)}" placeholder="automatisch"></label>
      <label class="f">Widmung <small>(eigene Seite nach dem Umschlag)</small><textarea name="dedication" rows="2" placeholder="z. B. Für Oma Inge, die jeden Stadtteil kennt">${esc(opt.dedication)}</textarea></label>
      <div class="f">Welche Karten?
        <select name="scope"><option value="all">Ganz Hamburg</option>${bezirke.map((b) => `<option value="bz:${b.id}">Bezirk ${b.name}</option>`).join("")}<option value="custom">Eigene Auswahl …</option></select></div>
      ${opt.scope === "custom" ? `<div class="f pick"><input name="filter" placeholder="Stadtteil filtern …" value="${esc(filter)}">
        <div class="picklist">${bezirke.map((b) => { const sts = stOf(b).filter((s) => matches(s.name)); if (!sts.length) return "";
          const on = sts.filter((s) => opt.custom.has(s.name)).length;
          return `<label class="bzrow"><input type="checkbox" data-bz="${b.id}" ${on === sts.length ? "checked" : ""}>${b.name} <small>${on}/${sts.length}</small></label>` +
            sts.map((s) => `<label><input type="checkbox" data-st="${esc(s.name)}" ${opt.custom.has(s.name) ? "checked" : ""}>${s.name}</label>`).join(""); }).join("")}</div>
        <small>${opt.custom.size} ausgewählt</small></div>` : ""}
      <div class="f">Reihenfolge${pills("order", [["bezirk", "nach Bezirken"], ["az", "A–Z"]])}</div>
      <div class="f">Karte auf der Seite${pills("fit", [["full", "seitenfüllend"], ["taped", "Originalgröße, aufgeklebt"]])}</div>
      <div class="f">Seiten${pills("layout", [["karten", "nur Vorderseiten"], ["info", "+ Infoseite je Stadtteil"]])}</div>
      <div class="f checks">
        <label><input type="checkbox" name="bezirkCards" ${opt.bezirkCards ? "checked" : ""} ${opt.order === "az" ? "disabled" : ""}> Bezirkskarte als Kapitelanfang</label>
        <label><input type="checkbox" name="intro" ${opt.intro ? "checked" : ""}> Einleitung „So liest du die Karten“</label>
        <label><input type="checkbox" name="compare" ${opt.compare ? "checked" : ""}> Vergleich am Ende</label>
      </div>
      <p class="sum">${cardCount()} Karten · ${pages.length} Seiten</p>
      <button class="zine-go" disabled title="Im Mockup noch ohne Funktion">Als PDF fürs Buch herunterladen</button>`;
    panel.querySelector("[name=scope]").value = opt.scope;
  }
  let filter = "";
  const fold = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const matches = (name) => !filter || fold(name).includes(fold(filter));
  /** Rebuild the book and stay on (or near) the page that was open. */
  function rebuild() {
    const was = pages[single() ? page : Math.max(0, 2 * spread - 1)];
    build();
    const key = was?.d ? (was.mode === "bezirk" || was.kind === "opener" ? "bz:" + was.d.id : was.d.name) : null;
    const i = key && firstPage.has(key) ? firstPage.get(key) : Math.min(single() ? page : 2 * spread, pages.length - 1);
    if (single()) page = i; else spread = Math.floor((i + 1) / 2);
    refreshJump();
    draw();
  }
  let typing;
  panel.addEventListener("input", (e) => {
    const t = e.target;
    if (t.name === "filter") { filter = t.value; renderPanel(); const f = panel.querySelector("[name=filter]"); f.focus(); f.setSelectionRange(f.value.length, f.value.length); return; }
    if (["title", "sub", "dedication"].includes(t.name)) {
      opt[t.name] = t.value;
      clearTimeout(typing);
      typing = setTimeout(() => { rebuild(); panel.querySelector(".sum").textContent = `${cardCount()} Karten · ${pages.length} Seiten`; }, 250);
      return;
    }
  });
  panel.addEventListener("change", (e) => {
    const t = e.target;
    if (t.dataset.st) { t.checked ? opt.custom.add(t.dataset.st) : opt.custom.delete(t.dataset.st); }
    else if (t.dataset.bz) { const b = bezirke.find((x) => x.id === t.dataset.bz); for (const s of stOf(b).filter((s) => matches(s.name))) t.checked ? opt.custom.add(s.name) : opt.custom.delete(s.name); }
    else if (t.type === "checkbox") opt[t.name] = t.checked;
    else if (t.name && t.name in opt && !["title", "sub", "dedication"].includes(t.name)) opt[t.name] = t.value;
    else return;
    if (opt.scope === "custom" && !opt.custom.size) opt.custom.add("Ottensen");
    rebuild();
    renderPanel();
  });

  build();
  refreshJump();
  renderPanel();
  const m = location.hash.match(/p=(\d+)/);
  if (m) { const i = +m[1] - 1; if (single()) page = i; else spread = Math.floor((i + 1) / 2); }
  addEventListener("resize", draw);
  document.fonts.ready.then(draw);
})();
