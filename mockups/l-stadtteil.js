// L: Stadtteil / Bezirk mode (desktop). Page logic; data + card drawing in district.js.
(function () {
  const { piecePath, CATS, ORDER } = QF2;
  const { all, find, front, back, bbox, fit, merc, pathD, wms, km2, facts, D } = DIST;
  const $ = (id) => document.getElementById(id);
  const qs = new URLSearchParams(location.search);
  let mode = qs.get("mode") || "stadtteil";
  let sel = find(mode, qs.get("d") || (mode === "bezirk" ? "Altona" : "Ottensen"));
  let side = qs.get("side") || "front", variant = qs.get("v") || "A";
  $("upd").textContent = D.updated;

  // ---- jigsaw column (as in J) ----
  document.querySelectorAll(".pp").forEach((p) => p.setAttribute("d", piecePath(30, 30, { t: 1, r: 1, b: -1, l: -1 }, 9)));
  const COLORS = { pink: "#f6c", blue: "#006699", yellow: "#fc0" };
  const PW = 400, K = 34, GAP = 4;
  function layoutPieces() {
    const els = [...document.querySelectorAll(".piece")];
    const fixed = els.filter((e) => e.dataset.h !== "fill").reduce((s, e) => s + +e.dataset.h, 0) + GAP * (els.length - 1);
    const fillH = Math.max(120, innerHeight - fixed);
    let y = 0;
    els.forEach((el, i) => {
      const h = el.dataset.h === "fill" ? fillH : +el.dataset.h;
      const last = i === els.length - 1;
      const d = piecePath(PW, h, { t: i ? -1 : 0, b: last ? 0 : 1, r: i % 2 ? 1 : -1, l: 0 }, K);
      const color = COLORS[el.classList[2]];
      el.style.top = y + "px"; el.style.height = h + "px"; el.style.zIndex = 10 - i;
      el.querySelector(".body").style.paddingTop = i ? "38px" : "20px";
      el.querySelector("svg.shape")?.remove();
      el.insertAdjacentHTML("afterbegin", `<svg class="shape" width="${PW + 100}" height="${h + 100}" viewBox="-50 -50 ${PW + 100} ${h + 100}">
        <defs><pattern id="dots${i}" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#f6f1e7" /><circle cx="3" cy="3" r="1" fill="rgba(0,0,0,.06)" /></pattern></defs>
        <path d="${d}" fill="url(#dots${i})" />
        ${color ? `<path class="fill" d="${d}" fill="${color}" transform="translate(-5 -4)" style="mix-blend-mode:multiply" />` : ""}
        <path d="${d}" fill="none" stroke="#1b1b1b" stroke-width="1.5" />
      </svg>`);
      y += h + GAP;
    });
    $("pieces").style.height = y - GAP + "px";
  }
  document.querySelectorAll(".piece.step").forEach((el) => el.addEventListener("click", () =>
    document.querySelectorAll(".piece.step").forEach((x) => x.classList.toggle("active", x === el))));

  // ---- map: basemap image + outlines, zoomed to the selection ----
  const map = $("map");
  function drawMap() {
    const W = innerWidth, H = innerHeight;
    // free area between the column and the postcard
    const deskW = side === "back" ? 540 : 420;
    const free = [490, 90, W - deskW - 490 - 30, H - 200];
    const f = fit(bbox(sel.geometry), ...free, 10);
    // mercator bbox of the whole viewport
    const vb = [f.b[0] - (f.px([f.b[0], 0])[0]) / f.s, 0, 0, f.b[3] + f.px([0, f.b[3]])[1] / f.s];
    vb[2] = vb[0] + W / f.s; vb[1] = vb[3] - H / f.s;
    const P = (c) => f.px(merc(c));
    const others = all(mode).filter((d) => d !== sel);
    map.setAttribute("viewBox", `0 0 ${W} ${H}`);
    map.innerHTML = `<image href="${wms(vb, W, H)}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" opacity=".95" />
      <path class="veil" d="M0,0H${W}V${H}H0Z${pathD(sel.geometry, P)}" />
      ${others.map((d) => `<path class="other" data-n="${d.name}" d="${pathD(d.geometry, P)}" />`).join("")}
      <path class="sel-w" d="${pathD(sel.geometry, P)}" /><path class="sel-k" d="${pathD(sel.geometry, P)}" />`;
    // name on tape above the shape
    const sb = bbox(sel.geometry), [lx, ly] = f.px([(sb[0] + sb[2]) / 2, sb[3]]);
    const lab = $("maplabel");
    lab.textContent = DIST.cardTitle(sel, mode); lab.style.left = lx + "px"; lab.style.top = Math.max(60, ly - 6) + "px";
  }
  map.addEventListener("click", (e) => { const n = e.target.dataset?.n; if (n) select(find(mode, n)); });
  map.addEventListener("mousemove", (e) => {
    const hl = $("hoverlabel"), n = e.target.dataset?.n;
    hl.style.display = n ? "block" : "none";
    if (n) { hl.textContent = n; hl.style.left = e.clientX + 12 + "px"; hl.style.top = e.clientY + 14 + "px"; }
  });

  // ---- card + legend + tools ----
  function drawCard() {
    const box = $("cardbox");
    box.classList.toggle("back", side === "back");
    box.innerHTML = `<svg id="card"></svg>`;
    const title = $("title").value.trim();
    (side === "front" ? front : back)(box.firstChild, sel, mode, { title, variant });
    $("legend").innerHTML = ORDER.map((k) =>
      `<span class="paper ${sel.mix[k] ? "" : "zero"}"><i style="--c:${CATS[k][1]}"></i>${CATS[k][0]}</span>`).join("");
    $("tapeLabel").textContent = mode === "bezirk" ? "Bezirk" : "Stadtteil";
    $("area").textContent = facts(sel, mode);
    $("title").placeholder = DIST.cardTitle(sel, mode);
    $("backHint").textContent = variant === "A" ? "Kartenausschnitt in Stadtteilform" : "Umriss mit Nachbarn";
  }
  function draw() { drawMap(); drawCard(); }
  function select(d) { sel = d; $("q").value = ""; $("sugg").style.display = "none"; draw(); }

  // ---- step 1: mode + search ----
  function setMode(m) {
    if (m === "kreis") { location.href = "j-puzzle-zine.html"; return; }
    mode = m;
    document.querySelectorAll("#modes button").forEach((b) => b.classList.toggle("on", b.dataset.m === m));
    $("q").placeholder = m === "bezirk" ? "Bezirk suchen, z. B. Altona" : "Stadtteil suchen, z. B. Ottensen";
    $("hint").textContent = m === "bezirk" ? "… oder einen der 7 Bezirke auf der Karte antippen." : "… oder einen der 104 Stadtteile auf der Karte antippen.";
    if (!all(m).includes(sel)) sel = m === "bezirk" ? D.bezirke.find((b) => b.id === sel.bezirk) : DIST.inBezirk(sel)[0];
    draw();
  }
  $("modes").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setMode(b.dataset.m); });
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  $("q").addEventListener("input", () => {
    const q = norm($("q").value.trim()), ul = $("sugg");
    const hits = q ? all(mode).filter((d) => norm(d.name).includes(q)).slice(0, 7) : [];
    ul.innerHTML = hits.map((d, i) => `<li data-n="${d.name}" class="${i ? "" : "on"}">${d.name}<small>${mode === "bezirk" ? km2(d.m2) : d.bezirkName}</small></li>`).join("");
    ul.style.display = hits.length ? "block" : "none";
  });
  $("q").addEventListener("keydown", (e) => { if (e.key === "Enter") { const li = $("sugg").querySelector("li"); if (li) select(find(mode, li.dataset.n)); } });
  $("sugg").addEventListener("click", (e) => { const li = e.target.closest("li"); if (li) select(find(mode, li.dataset.n)); });

  // ---- tabs, mockup bar ----
  $("title").oninput = drawCard;
  $("tabs").onclick = (e) => { const b = e.target.closest("button[data-side]"); if (!b) return; side = b.dataset.side; syncTabs(); draw(); };
  const syncTabs = () => document.querySelectorAll("#tabs button").forEach((x) => x.classList.toggle("on", x.dataset.side === side));
  $("mock").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.v) { variant = b.dataset.v; side = "back"; syncTabs(); document.querySelectorAll("#mock [data-v]").forEach((x) => x.classList.toggle("on", x === b)); draw(); }
    if (b.dataset.ex) { const [m, n] = b.dataset.ex.split(":"); if (m !== mode) { mode = m; setMode(m); } select(find(m, n)); }
  });
  document.querySelectorAll("[data-seg]").forEach((g) => g.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) g.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); }));
  document.querySelectorAll("#mock [data-v]").forEach((x) => x.classList.toggle("on", x.dataset.v === variant));
  if (qs.get("q")) { $("q").value = qs.get("q"); setTimeout(() => $("q").dispatchEvent(new Event("input"))); }
  if (qs.get("clean")) $("mock").remove();

  layoutPieces(); syncTabs(); setMode(mode);
  addEventListener("resize", () => { layoutPieces(); drawMap(); });
  document.fonts.ready.then(draw);
})();
