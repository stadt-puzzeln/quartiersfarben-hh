<!-- One A5 page of the book (see $lib/book.js for the page kinds). -->
<script>
  import { createEventDispatcher } from "svelte";
  import { base } from "$app/paths";
  import BookCard from "./BookCard.svelte";
  import BookMapClip from "./BookMapClip.svelte";
  import { categories } from "$lib/settings.js";
  import { districtFacts, districtTitle, formatKm2, mainlandGeometry } from "$lib/districts.js";
  import {
    autoSub, autoTitle, bestRank, compareSplit, dominant, pct, selected, share, splitTitle, stadtteileOf,
  } from "$lib/book.js";

  /** @type {import("$lib/book.js").BookPage | undefined} */
  export let page;
  export let index = 0;
  /** "l" | "r" */
  export let side = "r";
  export let flip = false;
  /** on paper: no buttons, links or shadows; the sheet (BookPrint) draws the background */
  export let print = false;
  /** { data, opt, appText, lang, firstPage, sortKey, fontsReady } */
  export let ctx;

  const dispatch = createEventDispatcher();
  const CATS = Object.keys(categories);

  $: ({ data, opt, appText, lang, firstPage, sortKey, fontsReady } = ctx);
  $: t = appText.book;
  $: catName = (k) => (lang === "en" ? categories[k].name_en : categories[k].name);
  $: full = (page?.kind === "card" || page?.kind === "hamburg") && opt.fit === "full";
  $: showFolio = page && index > 0 && !full && !["back", "compare", "cover", "blank", "title"].includes(page.kind);
  $: kindClass = page ? page.kind : "void";

  // cover
  $: title = opt.title.trim() || autoTitle(data, opt, t);
  $: lines = splitTitle(title);
  $: titleSize = Math.min(52, Math.floor(560 / Math.max(...lines.map((l) => l.length), 1)));
  $: chosen = selected(data, opt);
  $: mosaicCols = Math.max(8, Math.ceil(Math.sqrt(chosen.length * 1.6)));

  const go = (key) => dispatch("go", firstPage.get(key));
  const pageNo = (key) => (firstPage.get(key) ?? 0) + 1;

  function cardProps(d) {
    if (!d) return {};
    return {
      title: districtTitle(d, appText),
      subtitle: d.mode === "bezirk" ? appText.postcard.front.subtitleBezirk : appText.postcard.front.subtitleStadtteil,
      facts: districtFacts(d, data, appText, lang),
    };
  }
  function rankText(s) {
    const b = bestRank(data, s);
    if (!b) return "";
    const tpl = b.rank === 1 ? t.rankFirst : t.rank;
    return tpl.replace("{cat}", catName(b.k)).replace("{v}", String(b.v)).replace("{name}", s.name)
      .replace("{rank}", String(b.rank)).replace("{n}", String(data.stadtteile.length));
  }
  const mapLink = (d) => `${base}/#d=${d.key}${lang === "en" ? "&lang=en" : ""}`;
  const legend = (d) => CATS.filter((k) => pct(d, k) >= 1).sort((a, b) => share(d, b) - share(d, a));
  $: sorted = page?.kind === "compare" ? chosen.slice().sort((a, b) => share(b, sortKey) - share(a, sortKey)) : [];
  $: split = compareSplit(sorted.length);
  $: rows = page?.kind === "compare" ? (page.part === 0 ? sorted.slice(0, split) : sorted.slice(split)) : [];
  $: barOrder = [sortKey, ...CATS.filter((k) => k !== sortKey)];
  $: mainland = (d) => ({ ...d, geometry: mainlandGeometry(d.geometry) });
</script>

<div class="page {side} {kindClass}" class:paper={page && !full} class:full class:flip class:print>
  {#if page && page.kind !== "blank"}
    {#if page.runner && !full}<span class="runner">{page.runner}</span>{/if}
    <div class="pg">
      {#if page.kind === "cover"}
        <div><span class="tape">Viddelfarven</span></div>
        <h1 style="font-size:{titleSize}px">
          {#each lines as l, i}<span class={["a", "b", ""][i] ?? ""}>{l}</span>{/each}
        </h1>
        <div class="mosaic" style="grid-template-columns:repeat({mosaicCols},1fr)">
          {#each chosen as s (s.key)}<i style="background:{categories[dominant(s)].color}" title={s.name}></i>{/each}
        </div>
        <p class="sub">{opt.sub.trim() || autoSub(data, opt, t)}</p>
      {:else if page.kind === "title"}
        <h1 style="font-size:{Math.round(titleSize * 0.6)}px">
          {#each lines as l, i}<span class={["a", "b", ""][i] ?? ""}>{l}</span>{/each}
        </h1>
        <p class="sub">{opt.sub.trim() || autoSub(data, opt, t)}</p>
      {:else if page.kind === "dedication"}
        <p class="dedi">{opt.dedication}</p>
      {:else if page.kind === "intro"}
        <h2 class="h">{t.introTitle}</h2>
        <p class="txt">{t.intro1}</p>
        <p class="txt">{t.intro2.replace("{date}", new Date(data.updated).toLocaleDateString(lang === "en" ? "en-GB" : "de-DE"))}</p>
        <div class="labels">
          {#each CATS as k}<div><i style="background:{categories[k].color}"></i>{catName(k)}</div>{/each}
        </div>
        <p class="credits">{t.credits}</p>
      {:else if page.kind === "toc"}
        {#if page.part === 0}<h2 class="h">{t.contents}</h2>{/if}
        <div class="toc" class:few={chosen.length < 30}>
          {#each page.rows as r}
            {#if r.bz}
              {#if firstPage.has(r.bz.key)}
                <button type="button" class="bz" on:click={() => go(r.bz.key)}><span>{r.bz.name}</span><span>{pageNo(r.bz.key)}</span></button>
              {:else}
                <div class="bz"><span>{r.bz.name}</span></div>
              {/if}
            {:else if r.s}
              <button type="button" on:click={() => go(r.s.key)}><span>{r.s.name}</span><span>{pageNo(r.s.key)}</span></button>
            {:else}
              <button type="button" class="bz" on:click={() => go("compare")}><span>{t.compare}</span><span>{pageNo("compare")}</span></button>
            {/if}
          {/each}
        </div>
      {:else if page.kind === "hamburg"}
        <BookCard d={data.hamburg} {lang} {full} {print} {fontsReady}
          title="Hamburg" subtitle={t.hamburgSubtitle}
          facts={t.hamburgFacts.replace("{n}", String(data.stadtteile.length)).replace("{a}", formatKm2(data.hamburg.m2, lang))} />
      {:else if page.kind === "card"}
        <BookCard d={page.d} {lang} {full} {print} {fontsReady} {...cardProps(page.d)} />
        {#if !full && !print}<a class="maplink" href={mapLink(page.d)}>{t.openMap} ↗</a>{/if}
      {:else if page.kind === "opener"}
        <span class="tape">{t.bezirk}</span>
        <h2 class="big">{page.d.name}</h2>
        <div class="facts">{districtFacts(page.d, data, appText, lang)}</div>
        <div class="clipbox grow">
          <BookMapClip d={mainland(page.d)} others={stadtteileOf(data, page.d)} width={352} height={380} {print} />
        </div>
      {:else if page.kind === "info"}
        <h2 class="name">{page.d.name}</h2>
        <div class="facts">{districtFacts(page.d, data, appText, lang)}{#if !print} · <a href={mapLink(page.d)}>{t.openMap} ↗</a>{/if}</div>
        <div class="clipbox"><BookMapClip d={page.d} others={data.stadtteile.filter((o) => o !== page.d)} {print} /></div>
        <div class="labels">
          {#each legend(page.d) as k}<div><i style="background:{categories[k].color}"></i>{catName(k)}<b>{pct(page.d, k)} %</b></div>{/each}
        </div>
        <div class="fact">{rankText(page.d)}</div>
      {:else if page.kind === "compare"}
        {#if page.part === 0}
          <h2 class="h">{t.compareTitle}</h2>
          <div class="note">
            {(sorted.length === data.stadtteile.length ? t.compareNoteAll : t.compareNote).replace("{n}", String(sorted.length)).replace("{cat}", catName(sortKey))}
          </div>
          {#if !print}
            <div class="sortby" role="radiogroup" aria-label={t.compare}>
              {#each CATS as k}
                <button type="button" role="radio" aria-checked={k === sortKey} on:click={() => dispatch("sort", k)}>
                  <i style="background:{categories[k].color}"></i>{catName(k)}
                </button>
              {/each}
            </div>
          {/if}
        {:else}
          <div class="note more">{t.compareMore}</div>
        {/if}
        <div class="bars">
          {#each rows as s, i (s.key)}
            <button type="button" class="n" on:click={() => go(s.key)}>{(page.part === 0 ? 0 : split) + i + 1}. {s.name}</button>
            <div class="cb">{#each barOrder as k}{#if share(s, k) > 0}<i style="width:{share(s, k)}%;background:{categories[k].color}"></i>{/if}{/each}</div>
            <div class="pc">{pct(s, sortKey)} %</div>
          {/each}
        </div>
      {:else if page.kind === "back"}
        <div class="backc">
          <div class="zine-wordmark wm"><span>Viddel</span><span>farven</span></div>
          <p>{t.backCover}<br /><b>viddelfarven.stadtpuzzeln.de</b></p>
          <img src="{base}/qr.svg" width="90" height="90" alt="" />
        </div>
      {/if}
    </div>
    {#if showFolio}<span class="folio">{index + 1}</span>{/if}
  {/if}
</div>

<style>
  .page {
    position: absolute;
    top: 0;
    width: var(--pw);
    height: var(--ph);
    overflow: hidden;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
    background: var(--sp-paper);
    color: var(--sp-ink);
    font-family: var(--sp-mono);
  }
  .paper {
    background-image: radial-gradient(rgba(0, 0, 0, 0.06) 1px, transparent 1.2px);
    background-size: 6px 6px;
  }
  .page.l { left: 0; }
  .page.r { left: var(--pw); }
  .page.void { background: transparent; box-shadow: none; }
  .page.full { background: #fff; }
  .flip { transform: rotateY(180deg); }
  .page.print { left: 0; background: none; box-shadow: none; }
  :global(.leaf) > .page { left: 0; backface-visibility: hidden; }

  .pg { position: absolute; inset: 0; padding: 34px 34px 40px; display: flex; flex-direction: column; }
  .full .pg { padding: 0; }
  .folio { position: absolute; bottom: 14px; font-size: 10px; color: #777; }
  .l .folio { left: 34px; }
  .r .folio { right: 34px; }
  .runner { position: absolute; top: 14px; font-size: 10px; letter-spacing: 0.08em; text-transform: uppercase; color: #777; }
  .l .runner { left: 34px; }
  .r .runner { right: 34px; }
  h1, h2 { font-family: var(--sp-display); margin: 0; }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; text-align: left; }
  a { color: var(--sp-blue); }
  .tape { display: inline-block; align-self: flex-start; background: rgba(255, 204, 0, 0.85); padding: 2px 8px; transform: rotate(-2deg); font-size: 12px; }
  .h { font-size: 24px; font-weight: 900; margin-bottom: 4px; }

  /* cover */
  .cover .pg { justify-content: space-between; }
  h1 { font-weight: 900; line-height: 0.95; letter-spacing: -0.02em; }
  h1 span { display: block; }
  h1 .a { color: var(--sp-pink); mix-blend-mode: multiply; }
  h1 .b { color: var(--sp-blue); mix-blend-mode: multiply; margin-left: 24px; }
  .title .pg { justify-content: center; gap: 24px; }
  .sub { font-size: 15px; line-height: 1.5; margin: 0; }
  .mosaic { display: grid; gap: 2px; }
  .mosaic i { aspect-ratio: 105 / 148; display: block; }
  .dedi { margin: auto 10px; font-size: 16px; line-height: 1.6; font-style: italic; text-align: center; white-space: pre-line; }

  /* intro */
  .txt { font-size: 12.5px; line-height: 1.6; margin-top: 12px; }
  .credits { font-size: 10px; color: #555; margin-top: auto; }

  /* contents */
  .toc { columns: 2; column-gap: 16px; font-size: 9.5px; line-height: 1.3; }
  .toc.few { columns: 1; font-size: 12px; line-height: 1.55; }
  .toc > * { display: flex; justify-content: space-between; gap: 6px; width: 100%; }
  .toc .bz { font-family: var(--sp-display); font-weight: 800; font-size: 13px; margin-top: 8px; break-after: avoid; }
  .toc button:hover { background: rgba(255, 204, 0, 0.5); }
  .toc button span:first-child { flex: 1; overflow: hidden; white-space: nowrap; }
  .toc button span:first-child::after { content: " ........................................................"; color: #aaa; }

  /* opener, info */
  .big { font-size: 44px; font-weight: 900; line-height: 1; letter-spacing: -0.02em; margin-top: 30px; overflow-wrap: anywhere; }
  .name { font-size: 30px; font-weight: 900; letter-spacing: -0.01em; }
  .facts { font-size: 12px; margin: 6px 0 14px; color: #333; }
  .opener .facts { font-size: 13px; margin: 10px 0 18px; }
  /* gives way when the legend and the rank line need the room */
  .clipbox { flex: 0 1 250px; min-height: 0; }
  .clipbox.grow { flex: 1; }
  .labels { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 10px; font-size: 11px; margin-top: 12px; }
  .labels div { display: flex; align-items: center; gap: 6px; border: 1px solid var(--sp-ink); background: #fff; padding: 2px 6px; }
  .labels i { width: 9px; height: 9px; display: block; flex: none; }
  .labels b { margin-left: auto; font-weight: 400; }
  .info .labels { margin-bottom: 12px; }
  .fact { margin-top: auto; font-size: 12.5px; line-height: 1.5; border: 1.5px dashed var(--sp-blue); color: var(--sp-blue); padding: 8px 10px; }
  /* opposite the folio */
  .maplink { position: absolute; bottom: 14px; font-size: 10px; }
  .l .maplink { right: 34px; }
  .r .maplink { left: 34px; }

  /* comparison */
  .note { font-size: 11px; margin: 4px 0 10px; color: #444; }
  .note.more { margin-top: 8px; }
  .sortby { display: flex; gap: 4px; flex-wrap: wrap; margin-bottom: 8px; }
  .sortby button { font-size: 10px; border: 1px solid var(--sp-ink); background: #fff; padding: 2px 5px; display: inline-flex; gap: 4px; align-items: center; }
  .sortby button i { width: 8px; height: 8px; display: block; }
  .sortby button[aria-checked="true"] { background: var(--sp-ink); color: #fff; }
  .bars { display: grid; grid-template-columns: 112px 1fr 30px; gap: 0.5px 6px; align-items: center; font-size: 7.2px; line-height: 7.5px; }
  .bars .n { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .bars .n:hover { background: rgba(255, 204, 0, 0.5); }
  .cb { display: flex; height: 6px; }
  .cb i { display: block; height: 100%; }
  .pc { text-align: right; }

  /* back cover */
  .backc { margin: auto; text-align: center; font-size: 13px; line-height: 1.6; }
  .backc p { margin: 14px 0; }
  .backc img { margin: 0 auto; }
  .wm { font-size: 28px; align-items: center; }

  @media screen and (max-width: 900px) {
    .pg { padding: 26px 22px 30px; }
  }
</style>
