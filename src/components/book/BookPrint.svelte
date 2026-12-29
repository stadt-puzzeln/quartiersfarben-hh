<!-- The book on paper: one sheet per PDF page, invisible on screen (see `.printing` in the route).
     "all": single A5 pages as on screen; "inside" / "cover": files for the print shop (softcover),
     with bleed. The pages are laid out like on screen (420 px wide) and scaled to millimetres. -->
<script>
  import { onDestroy } from "svelte";
  import BookPage from "./BookPage.svelte";
  import { bookPrint, printExport } from "$lib/settings.js";
  import { autoTitle, insidePages } from "$lib/book.js";

  /** @type {import("$lib/book.js").BookPage[]} */
  export let pages;
  export let ctx;
  /** @type {import("$lib/book.js").PrintPart} */
  export let part = "all";
  export let spineMm = 0;

  const PAGE_PX = 420; // the pages' layout width, as on the desktop
  const PX_PER_MM = PAGE_PX / bookPrint.widthMm;
  const SCALE = ((bookPrint.widthMm / 25.4) * 96) / PAGE_PX;
  /** a spine text needs some room to stay on the spine when folding is slightly off */
  const SPINE_TEXT_MIN_MM = 5;

  $: bleed = part === "all" ? 0 : printExport.bleedMm;
  $: sheetW = (part === "cover" ? 2 * bookPrint.widthMm + spineMm : bookPrint.widthMm) + 2 * bleed;
  $: sheetH = bookPrint.heightMm + 2 * bleed;
  $: list = part === "all" ? pages : part === "inside" ? insidePages(pages) : [];
  $: isWhite = (p) => (p.kind === "card" || p.kind === "hamburg") && ctx.opt.fit === "full";

  /** Full-page cards on the inside pages: away from the spine and the cutting edge */
  function cardInset(i) {
    if (part !== "inside") return "";
    const inner = bookPrint.cardGutterMm * PX_PER_MM;
    const outer = bookPrint.cardOuterMm * PX_PER_MM;
    const [l, r] = i % 2 === 0 ? [inner, outer] : [outer, inner];
    return `--card-l:${l.toFixed(2)}px;--card-r:${r.toFixed(2)}px`;
  }

  // `@page` can't use component state, so the rule is written from here
  let pageRule;
  $: if (typeof document !== "undefined") {
    if (!pageRule) {
      pageRule = document.createElement("style");
      document.head.append(pageRule);
    }
    pageRule.textContent = `@page { size: ${sheetW.toFixed(2)}mm ${sheetH.toFixed(2)}mm; margin: 0; }`;
  }
  onDestroy(() => pageRule?.remove());
</script>

<div class="book-print" aria-hidden="true" style="--pw:{PAGE_PX}px;--sheet-w:{sheetW}mm;--sheet-h:{sheetH}mm;--bleed:{bleed}mm;--bleed-px:{bleed * PX_PER_MM}px;--scale:{SCALE}">
  {#each list as page, i (i)}
    <div class="sheet">
      <div class="scaled" style="width:var(--pw);{cardInset(i)}">
        <div class="bg" class:zine-paper={!isWhite(page)}></div>
        <BookPage {page} index={i} side={i % 2 === 0 ? "r" : "l"} print {ctx} />
      </div>
    </div>
  {/each}
  {#if part === "cover"}
    {@const spinePx = spineMm * PX_PER_MM}
    <div class="sheet">
      <div class="scaled" style="width:{2 * PAGE_PX + spinePx}px">
        <div class="bg zine-paper"></div>
        <BookPage page={pages[pages.length - 1]} index={pages.length - 1} side="l" print {ctx} />
        {#if spineMm >= SPINE_TEXT_MIN_MM}
          <div class="spine" style="left:{PAGE_PX}px;width:{spinePx}px;font-size:{Math.min(14, spinePx * 0.55)}px">
            <span>{ctx.opt.title.trim() || autoTitle(ctx.data, ctx.opt, ctx.appText.book)}</span>
          </div>
        {/if}
        <div class="front" style="left:{PAGE_PX + spinePx}px">
          <BookPage page={pages[0]} index={0} side="r" print {ctx} />
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  /* Static cut of the display font: browsers embed variable fonts in PDFs as Type 3 glyphs,
     which some print shops reject. */
  @font-face {
    font-family: "Archivo Print";
    src: url("../../assets/fonts/archivo-black.woff2") format("woff2");
    font-weight: 400 900;
  }
  /* on screen: not visible, but rendered, so the map images load */
  .book-print {
    --ph: calc(var(--pw) * 210 / 148);
    --sp-display: "Archivo Print", "Archivo", sans-serif;
    position: absolute;
    width: 0;
    height: 0;
    overflow: hidden;
    visibility: hidden;
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }
  .sheet {
    position: relative;
    width: var(--sheet-w);
    /* a hair less than the page, so rounding never spills onto an extra one */
    height: calc(var(--sheet-h) - 0.05mm);
    overflow: hidden;
    break-inside: avoid;
  }
  .sheet:not(:last-child) { break-after: page; }
  .scaled {
    position: absolute;
    left: var(--bleed);
    top: var(--bleed);
    height: var(--ph);
    transform: scale(var(--scale));
    transform-origin: 0 0;
  }
  .bg { position: absolute; inset: calc(-1 * var(--bleed-px) - 1px); }
  .front { position: absolute; top: 0; width: var(--pw); height: var(--ph); }
  .spine {
    position: absolute;
    top: 0;
    height: var(--ph);
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--sp-display);
    font-weight: 800;
    line-height: 1;
    white-space: nowrap;
  }
  /* reads from bottom to top, as usual on German books */
  .spine span { writing-mode: vertical-rl; transform: rotate(180deg); }

  @media print {
    .book-print { position: static; width: auto; height: auto; overflow: visible; visibility: visible; }
  }
</style>
