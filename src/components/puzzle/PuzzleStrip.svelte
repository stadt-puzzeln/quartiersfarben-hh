<!--
  Phone/tablet layout of the puzzle UI (M3 design J, see mockups/j-mobile.html): a wide header
  piece on top, and the steps as a horizontal strip of interlocking pieces at the bottom that
  you swipe through (the next piece peeks in). Each right tab sits in the next piece's hole.
-->
<script>
  import { base } from "$app/paths";
  import PuzzlePiece from "./PuzzlePiece.svelte";
  import Search from "$components/search/Search.svelte";
  import PostcardTextInput from "$components/postcard/PostcardTextInput.svelte";
  import ShowCoordinatesToggle from "$components/ShowCoordinatesToggle.svelte";
  import PrintAndDownload from "$components/PrintAndDownload.svelte";
  import AboutPiece from "./AboutPiece.svelte";
  import LangSwitch from "./LangSwitch.svelte";
  import { brandLogoHref } from "$lib/settings.js";
  import { lang } from "$lib/stores.js";

  import en from "$locales/en.json";
  import de from "$locales/de.json";

  /** Height of the pieces in the strip (px); +page.svelte sizes the map from it. */
  export let pieceHeight = 236;
  const K = 30;
  const GAP = 4;
  const X0 = 14;

  $: appText = $lang === "en" ? en : de;

  let innerWidth = 390;
  /** Piece width: leave room for the next piece to peek in. */
  $: pw = Math.max(260, Math.min(340, innerWidth - 64));

  /** @type {HTMLDivElement} */
  let strip;
  let active = 0;
  const COLORS = ["pink", "blue", "yellow", null];

  function onScroll() {
    active = Math.max(0, Math.min(3, Math.round(strip.scrollLeft / (pw + GAP))));
  }

  /** Scroll piece `i` (0-based) into view. */
  export function goTo(i) {
    strip?.scrollTo({ left: i * (pw + GAP), behavior: "smooth" });
  }

  const edges = (i) => ({ l: i ? -1 : 0, r: i === 3 ? 0 : 1, t: i % 2 ? 1 : -1 });
  /** Focus inside a piece (keyboard, or tapping a field) makes it the active one. */
  const focusPiece = (i) => () => {
    if (active !== i) goTo(i);
    active = i;
  };
</script>

<svelte:window bind:innerWidth />

<header class="head zine">
  <PuzzlePiece edges={{ b: 1 }} k={22} style="width:100%">
    <div class="brand">
      <a href={brandLogoHref} target="_blank" rel="noopener noreferrer" aria-label="Stadtpuzzeln">
        <img src="{base}/stadtpuzzeln-mark.svg" alt="" width="34" height="34" />
      </a>
      <h1 class="zine-wordmark wordmark" lang="nds" title={appText.header.nameNote.replace(/<[^>]+>/g, "")}><span>Viddel</span><span>farven</span></h1>
      <LangSwitch label={appText.header.language} />
    </div>
  </PuzzlePiece>
</header>

<nav class="dots zine" aria-label={appText.card.stepsNav}>
  {#each ["1", "2", "3", "i"] as n, i}
    <button type="button" class:on={active === i} aria-current={active === i ? "step" : undefined}
      aria-label={i === 3 ? appText.card.info : `${n}`} on:click={() => goTo(i)}>{n}</button>
  {/each}
</nav>

<div class="strip zine" bind:this={strip} on:scroll={onScroll}
  style="--pw:{pw}px;--ph:{pieceHeight}px;--k:{K}px;--gap:{GAP}px;--x0:{X0}px">
  <div class="track">
    {#each [0, 1, 2, 3] as i}
      <div class="slot" on:focusin={focusPiece(i)}>
        <PuzzlePiece edges={edges(i)} k={K} color={COLORS[i]} active={active === i}
          style="width:{pw}px;height:{pieceHeight}px">
          {#if i === 0}
            <h2 class="zine-step-title"><span class="n">1</span>{appText.steps.find}</h2>
            <div class="gap"><Search /></div>
            <p class="hint">{appText.steps.findHint}</p>
          {:else if i === 1}
            <h2 class="zine-step-title"><span class="n">2</span>{appText.steps.design}</h2>
            <div class="gap"><PostcardTextInput /></div>
            <div class="gap"><ShowCoordinatesToggle /></div>
          {:else if i === 2}
            <h2 class="zine-step-title"><span class="n">3</span>{appText.steps.download}</h2>
            <div class="gap"><PrintAndDownload /></div>
          {:else}
            <div class="about">
              <p class="intro">{@html appText.description}</p>
              <AboutPiece />
            </div>
          {/if}
        </PuzzlePiece>
      </div>
    {/each}
  </div>
</div>

<style>
  .head {
    position: fixed;
    left: 0;
    right: 0;
    top: 0;
    z-index: 30;
  }
  .head :global(.body) {
    padding: 10px 14px !important;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .brand img {
    display: block;
    height: 34px;
    width: auto;
  }
  .wordmark {
    font-size: 21px;
  }
  .brand :global(.lang) {
    align-self: center;
  }

  .dots {
    position: fixed;
    left: 14px;
    bottom: calc(var(--strip-h) - 30px);
    z-index: 31;
    display: flex;
    gap: 5px;
  }
  .dots button {
    width: 24px;
    height: 24px;
    display: grid;
    place-items: center;
    font-size: 12px;
    border: 1.5px solid var(--sp-ink);
    background: #fff;
    cursor: pointer;
  }
  .dots button.on {
    background: var(--sp-ink);
    color: #fff;
  }

  /* The strip is a horizontal scroller; its top band (room for the tabs) lets the map show
     through and doesn't take pointer events. */
  .strip {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 30;
    height: var(--strip-h);
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x mandatory;
    scrollbar-width: none;
    pointer-events: none;
  }
  .strip::-webkit-scrollbar {
    display: none;
  }
  .track {
    display: flex;
    gap: var(--gap);
    padding: calc(var(--strip-h) - var(--ph)) var(--x0) 0;
    width: max-content;
    padding-right: calc(100vw - var(--pw));
  }
  .slot {
    scroll-snap-align: start;
    scroll-margin-left: var(--x0);
    pointer-events: auto;
  }
  .slot :global(.piece .body) {
    height: 100%;
    box-sizing: border-box;
    padding-top: 16px;
    padding-bottom: 12px;
  }
  .slot :global(.piece.hole-top .body) {
    padding-top: calc(var(--k) + 6px);
  }
  .slot :global(.piece:not(.hole-left) .body) {
    padding-left: 20px;
  }
  .slot :global(.piece .body) {
    padding-right: 20px;
  }
  .slot :global(.zine-step-title) {
    font-size: 19px;
  }
  .slot :global(.zine-step-title .n) {
    font-size: 26px;
  }
  .gap {
    margin-top: 10px;
  }
  .hint {
    margin: 8px 0 0;
    font-size: 12px;
  }
  /* Download piece: keep it short on the phone. */
  .slot :global(.hint-format) {
    display: none;
  }
  .slot :global(.zine-opts) {
    font-size: 12.5px;
    gap: 10px;
  }
  .about {
    height: 100%;
    overflow-y: auto;
    font-size: 12px;
  }
  .intro {
    margin: 0 0 10px;
    font-size: 11.5px;
    line-height: 1.5;
  }
  /* The address suggestions would be clipped by the scroller: pin them above the strip. */
  .strip :global(.dds-dropdown) {
    position: fixed;
    left: 14px;
    right: 14px;
    top: auto;
    bottom: calc(var(--strip-h) + 6px);
    max-height: 40vh;
  }
</style>
