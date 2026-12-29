<!-- The book (/buch): all Stadtteil/Bezirk card fronts as A5 spreads to leaf through, with
     cover, contents and optional extras; customisable, state in the URL hash ($lib/book.js).
     Desktop: two pages, the leaf turns like paper. Phone: one page at a time. -->
<script>
  import { onMount, tick } from "svelte";
  import { base } from "$app/paths";
  import BookPage from "$components/book/BookPage.svelte";
  import BookPanel from "$components/book/BookPanel.svelte";
  import BookPrint from "$components/book/BookPrint.svelte";
  import { loadDistricts } from "$lib/districts.js";
  import { bezirkeInOrder, buildPages, formatBookHash, parseBookHash, selected, byName } from "$lib/book.js";
  import { loadFonts } from "$lib/svgTextWrap.js";
  import { documentTitle, defaultLanguage } from "$lib/settings.js";
  import { lang } from "$lib/stores.js";

  import en from "$locales/en.json";
  import de from "$locales/de.json";

  $: appText = $lang === "en" ? en : de;
  $: t = appText.book;

  let data = null;
  let loadError = false;
  let opt = parseBookHash("").opt;
  let langParam = null;
  /** @type {import("$lib/book.js").BookPage[]} */
  let pages = [];
  let firstPage = new Map();
  let sortKey = "greenspace";
  let fontsReady = 0;
  let panelOpen = false;
  let copied = false;
  /** the print pages, while they are in the document: { part, spineMm } */
  let printing = null;
  let printBusy = false;
  let printMissing = 0;

  let innerWidth = 1200;
  $: single = innerWidth <= 900;
  /** desktop: spread k shows pages 2k-1 and 2k; phone: `page` */
  let spread = 0;
  let page = 0;
  $: spreads = Math.ceil((pages.length + 1) / 2);

  /** page turn in progress: { dir, to } */
  let turning = null;

  function rebuild() {
    printing = null;
    printMissing = 0;
    if (!data) return;
    ({ pages, firstPage } = buildPages(data, opt));
  }

  /** Options, language and open page from the URL hash */
  function applyHash() {
    const parsed = parseBookHash(location.hash);
    opt = parsed.opt;
    langParam = parsed.lang;
    if (langParam) $lang = langParam;
    if (!data) return;
    rebuild();
    goToPage(parsed.key && firstPage.has(parsed.key) ? firstPage.get(parsed.key) : Math.min(parsed.page, pages.length - 1));
  }

  onMount(async () => {
    try {
      data = await loadDistricts();
    } catch {
      loadError = true;
      return;
    }
    applyHash();
    loadFonts(['30px "Fira Mono"', '800 20px "Archivo"']).then(() => (fontsReady += 1));
  });

  $: currentPage = single ? page : Math.max(0, 2 * spread);
  $: if (data && typeof history !== "undefined") {
    const h = formatBookHash(opt, currentPage, langParam);
    history.replaceState(history.state, "", location.pathname + location.search + h);
  }

  function goToPage(i) {
    if (i == null || i < 0) return;
    turning = null;
    page = Math.min(i, pages.length - 1);
    spread = Math.floor((page + 1) / 2);
  }

  /** Keeps the same card open (or the nearest page) after the book was rebuilt. */
  function onOptionsChanged() {
    const was = pages[single ? page : Math.max(0, 2 * spread - 1)];
    rebuild();
    const key = was?.d?.key;
    goToPage(key && firstPage.has(key) ? firstPage.get(key) : Math.min(currentPage, pages.length - 1));
  }

  function turn(dir) {
    if (turning) return;
    if (single) {
      page = Math.max(0, Math.min(pages.length - 1, page + dir));
      spread = Math.floor((page + 1) / 2);
      return;
    }
    const to = spread + dir;
    if (to < 0 || to >= spreads) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      spread = to;
      page = 2 * to;
      return;
    }
    turning = { dir, to, go: false };
    // let the leaf render at 0°, then rotate it
    tick().then(() => requestAnimationFrame(() => requestAnimationFrame(() => turning && (turning = { ...turning, go: true }))));
  }
  function turnDone() {
    if (!turning) return;
    spread = turning.to;
    page = 2 * spread;
    turning = null;
  }

  function onKey(e) {
    if (e.target.closest?.("input, textarea, select, [contenteditable]")) return;
    if (e.key === "ArrowRight") turn(1);
    if (e.key === "ArrowLeft") turn(-1);
  }
  let touchX = null;
  const touchStart = (e) => (touchX = e.touches[0].clientX);
  function touchEnd(e) {
    if (touchX == null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) turn(dx < 0 ? 1 : -1);
    touchX = null;
  }

  async function share() {
    try {
      await navigator.clipboard.writeText(location.href);
      copied = true;
      setTimeout(() => (copied = false), 2000);
    } catch {
      /* clipboard blocked: the URL in the address bar is the link anyway */
    }
  }

  /** Loads an SVG <image>; false if the map server didn't deliver it. */
  function imageLoaded(el) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = el.getAttribute("href");
    }).then((ok) => (ok && el.decode ? el.decode().then(() => true, () => false) : ok));
  }

  /** Renders the print pages and opens the browser's print dialog ("save as PDF"). They stay in
   *  the document until the book changes: `afterprint` fires too early in some mobile browsers. */
  async function printBook({ part, spineMm }) {
    printBusy = true;
    printMissing = 0;
    try {
      printing = { part, spineMm };
      await tick(); // the print font is declared with the print pages
      await loadFonts(['30px "Fira Mono"', '900 20px "Archivo Print"']);
      const images = [...document.querySelectorAll(".book-print image")];
      const loaded = await Promise.all(images.map(imageLoaded));
      printMissing = loaded.filter((ok) => !ok).length;
    } finally {
      printBusy = false;
    }
    if (!printing) return; // the book was changed meanwhile
    if (printMissing) {
      printing = null;
      return;
    }
    await tick();
    window.print();
  }

  $: ctx = { data, opt, appText, lang: $lang, firstPage, sortKey, fontsReady };

  // status line below the book
  $: shown = single ? [page] : [2 * spread - 1, 2 * spread].filter((i) => i >= 0 && i < pages.length);
  $: whatOf = (p) => {
    if (!p || p.kind === "blank") return "";
    if (p.d) return p.d.mode === "bezirk" ? appText.district.bezirkTitle.replace("{name}", p.d.name) : p.d.name;
    return t.kinds[p.kind] ?? "";
  };
  $: whereText = (() => {
    if (!pages.length) return "";
    if (!single && spread === 0) return t.cover;
    const nums = shown.length === 2 ? t.pages.replace("{a}", String(shown[0] + 1)).replace("{b}", String(shown[1] + 1)) : t.page.replace("{n}", String(shown[0] + 1));
    const names = [...new Set(shown.map((i) => whatOf(pages[i])).filter(Boolean))].join(" / ");
    return names ? `${nums} · ${names}` : nums;
  })();
  $: openBezirk = pages[shown[shown.length - 1]]?.runner ?? "";
  $: jumpValue = (() => {
    const p = shown.map((i) => pages[i]).find((p) => p?.d?.mode === "stadtteil");
    return p ? p.d.key : "";
  })();
  $: chapters = data ? bezirkeInOrder(data).filter((b) => firstPage.has(b.key)) : [];
  $: jumpList = data ? selected(data, opt).sort(byName) : [];
</script>

<svelte:window bind:innerWidth on:keydown={onKey} on:hashchange={applyHash} />

<svelte:head>
  <!-- the browser suggests the title as the PDF's file name -->
  <title>{printing ? `Viddelfarven ${t.title} – ${t.print[printing.part]}` : `${t.pageTitle} | ${documentTitle}`}</title>
</svelte:head>

<div class="book-app zine" class:panel-open={panelOpen} class:printing>
  <header class="bar">
    <div class="zine-wordmark wm"><span>Viddel</span><span>farven</span></div>
    <a class="chip" href="{base}/{$lang !== defaultLanguage ? `#lang=${$lang}` : ''}">{t.back}</a>
    <button type="button" class="chip" on:click={() => goToPage(firstPage.get("toc"))} disabled={!data}>{t.contents}</button>
    <span class="chips">
      {#each chapters as b (b.key)}
        <button type="button" class="chip" class:on={openBezirk === b.name} on:click={() => goToPage(firstPage.get(b.key))}>{b.name}</button>
      {/each}
    </span>
    <span class="sp"></span>
    <button type="button" class="chip" class:on={panelOpen} aria-expanded={panelOpen} on:click={() => (panelOpen = !panelOpen)} disabled={!data}>✎ {t.customize}</button>
    <select class="jump" aria-label={t.jumpLabel} value={jumpValue} on:change={(e) => e.currentTarget.value && goToPage(firstPage.get(e.currentTarget.value))}>
      <option value="">{t.jump}</option>
      {#each jumpList as s (s.key)}<option value={s.key}>{s.name}</option>{/each}
    </select>
  </header>

  <div class="stage" on:touchstart|passive={touchStart} on:touchend={touchEnd}>
    {#if loadError}
      <p class="msg">{t.loadError}</p>
    {:else if !data}
      <p class="msg">{t.loading}</p>
    {:else}
      <div class="book" class:single>
        {#if single}
          <BookPage page={pages[page]} index={page} side="r" {ctx} on:go={(e) => goToPage(e.detail)} on:sort={(e) => (sortKey = e.detail)} />
        {:else if turning}
          {@const fwd = turning.dir > 0}
          {@const to = turning.to}
          <!-- underneath: the pages that stay put and the ones revealed -->
          <BookPage page={pages[fwd ? 2 * spread - 1 : 2 * to - 1]} index={fwd ? 2 * spread - 1 : 2 * to - 1} side="l" {ctx} />
          <BookPage page={pages[fwd ? 2 * to : 2 * spread]} index={fwd ? 2 * to : 2 * spread} side="r" {ctx} />
          <div class="leaf" class:back-turn={!fwd} style:transform={turning.go ? `rotateY(${fwd ? -180 : 180}deg)` : "none"}
            on:transitionend|self={turnDone}>
            <BookPage page={pages[fwd ? 2 * spread : 2 * spread - 1]} index={fwd ? 2 * spread : 2 * spread - 1} side={fwd ? "r" : "l"} {ctx} />
            <BookPage page={pages[fwd ? 2 * to - 1 : 2 * to]} index={fwd ? 2 * to - 1 : 2 * to} side={fwd ? "l" : "r"} flip {ctx} />
          </div>
        {:else}
          {#key spread}
            <BookPage page={pages[2 * spread - 1]} index={2 * spread - 1} side="l" {ctx} on:go={(e) => goToPage(e.detail)} on:sort={(e) => (sortKey = e.detail)} />
            <BookPage page={pages[2 * spread]} index={2 * spread} side="r" {ctx} on:go={(e) => goToPage(e.detail)} on:sort={(e) => (sortKey = e.detail)} />
          {/key}
        {/if}
      </div>
    {/if}
  </div>

  <nav class="nav" aria-label={t.title}>
    <button type="button" aria-label={t.prev} on:click={() => turn(-1)} disabled={!data || (single ? page === 0 : spread === 0)}>←</button>
    <span class="where" aria-live="polite">{whereText}</span>
    <button type="button" aria-label={t.next} on:click={() => turn(1)} disabled={!data || (single ? page >= pages.length - 1 : spread >= spreads - 1)}>→</button>
  </nav>
  <p class="keys">{t.hintKeys}</p>

  {#if panelOpen && data}
    <BookPanel bind:opt {data} {appText} {pages} {printBusy} {printMissing} on:print={(e) => printBook(e.detail)} on:change={onOptionsChanged} on:close={() => (panelOpen = false)} on:share={share}>
      {#if copied}<p class="copied" role="status">{t.panel.copied}</p>{/if}
    </BookPanel>
  {/if}
</div>

{#if printing}
  <BookPrint {pages} {ctx} part={printing.part} spineMm={printing.spineMm} />
{/if}

<style>
  .book-app {
    --pw: 420px;
    --ph: calc(var(--pw) * 210 / 148);
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    background: #3a3a3a;
    color: #fff;
    overflow: hidden;
  }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
  button:disabled { cursor: default; }

  .bar { width: 100%; display: flex; align-items: center; gap: 10px; padding: 12px 18px; font-size: 13px; flex-wrap: wrap; }
  .wm { font-size: 20px; margin-right: 8px; }
  /* on the dark desk the overprint (multiply) would vanish */
  .wm :global(span) { mix-blend-mode: normal; }
  .wm :global(span:last-child) { color: #4fb3e0; }
  .chip { border: 1.5px solid #fff; padding: 4px 9px; color: #fff; text-decoration: none; }
  .chip.on { background: var(--sp-pink); border-color: var(--sp-pink); color: var(--sp-ink); }
  .chips { display: contents; }
  .sp { flex: 1; }
  .jump { font: inherit; background: #fff; color: var(--sp-ink); border: 1.5px solid #fff; padding: 4px 6px; max-width: 220px; }

  .stage { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; width: 100%; perspective: 2400px; }
  .book { position: relative; width: calc(var(--pw) * 2); height: var(--ph); }
  .book:not(.single)::after {
    content: "";
    position: absolute;
    left: 50%;
    top: 0;
    bottom: 0;
    width: 40px;
    transform: translateX(-50%);
    pointer-events: none;
    background: linear-gradient(90deg, transparent, rgba(0, 0, 0, 0.18) 45%, rgba(0, 0, 0, 0.25) 50%, rgba(0, 0, 0, 0.18) 55%, transparent);
    z-index: 5;
  }
  .leaf {
    position: absolute;
    top: 0;
    left: var(--pw);
    width: var(--pw);
    height: var(--ph);
    transform-origin: 0 50%;
    transform-style: preserve-3d;
    transition: transform 0.7s cubic-bezier(0.3, 0.1, 0.3, 1);
    z-index: 6;
  }
  .leaf.back-turn { left: 0; transform-origin: 100% 50%; }
  .msg { margin: auto; }

  .nav { display: flex; align-items: center; gap: 16px; padding: 14px; font-size: 13px; }
  .nav button { width: 44px; height: 44px; border: 1.5px solid #fff; font-size: 20px; }
  .nav button:disabled { opacity: 0.3; }
  .nav button:focus-visible, .chip:focus-visible { outline: 2px solid var(--sp-yellow); outline-offset: 2px; }
  .where { min-width: 240px; text-align: center; }
  .keys { position: fixed; right: 10px; bottom: 10px; margin: 0; font-size: 11px; color: #bbb; }
  .copied { color: var(--sp-blue); margin: 6px 0 0; }

  .panel-open .stage, .panel-open .nav { padding-right: 360px; }

  @media print {
    .book-app.printing { display: none; }
  }
  @media (max-width: 1500px) {
    .book-app { --pw: min(420px, calc((100vh - 190px) * 148 / 210)); }
  }
  @media (max-width: 900px) {
    .book-app { --pw: min(92vw, calc((100vh - 190px) * 148 / 210)); }
    .book.single { width: var(--pw); }
    .book.single :global(.page.r) { left: 0; }
    .chips, .keys { display: none; }
    .jump { max-width: 160px; }
    .panel-open .stage, .panel-open .nav { padding-right: 0; }
  }
</style>
