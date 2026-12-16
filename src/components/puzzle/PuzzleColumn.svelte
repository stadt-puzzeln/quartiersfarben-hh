<!--
  Desktop sidebar (M3 design "Puzzle × Zine"): a column of jigsaw pieces flush with the left
  edge, running from top to bottom. Brand · 1 find · 2 design · 3 download · about/credits.
  The step you're working in carries its logo colour (pink / blue / yellow).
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

  /** Width of the pieces (the map's left inset); tabs stick out by `k` beyond it. */
  export let width = 400;
  const k = 34;

  $: appText = $lang === "en" ? en : de;

  let activeStep = 1;
  const activate = (n) => () => (activeStep = n);
</script>

<nav class="column zine" style="--w:{width}px;--k:{k}px" aria-label="Viddelfarven">
  <div class="stack">
    <PuzzlePiece edges={{ b: 1, r: -1 }} {k}>
      <div class="brand">
        {#if brandLogoHref}
          <a href={brandLogoHref} target="_blank" rel="noopener noreferrer" aria-label="Stadtpuzzeln">
            <img src="{base}/stadtpuzzeln-mark.svg" alt="" width="44" height="44" />
          </a>
        {:else}
          <img src="{base}/stadtpuzzeln-mark.svg" alt="Stadtpuzzeln" width="44" height="44" />
        {/if}
        <div class="name">
          <h1 class="zine-wordmark wordmark" lang="nds"><span>Viddel</span><span>farven</span></h1>
          <p class="name-note">{@html appText.header.nameNote}</p>
        </div>
        <LangSwitch label={appText.header.language} />
      </div>
      <p class="intro">{@html appText.description}</p>
    </PuzzlePiece>

    <PuzzlePiece edges={{ t: -1, b: 1, r: 1 }} {k} color="pink" active={activeStep === 1}
      on:focusin={activate(1)} on:pointerdown={activate(1)}>
      <h2 class="zine-step-title"><span class="n">1</span>{appText.steps.find}</h2>
      <div class="gap"><Search /></div>
      <p class="hint">{appText.steps.findHint}</p>
    </PuzzlePiece>

    <PuzzlePiece edges={{ t: -1, b: 1, r: -1 }} {k} color="blue" active={activeStep === 2}
      on:focusin={activate(2)} on:pointerdown={activate(2)}>
      <h2 class="zine-step-title"><span class="n">2</span>{appText.steps.design}</h2>
      <div class="gap"><PostcardTextInput /></div>
      <div class="gap"><ShowCoordinatesToggle /></div>
    </PuzzlePiece>

    <PuzzlePiece edges={{ t: -1, b: 1, r: 1 }} {k} color="yellow" active={activeStep === 3}
      on:focusin={activate(3)} on:pointerdown={activate(3)}>
      <h2 class="zine-step-title"><span class="n">3</span>{appText.steps.download}</h2>
      <div class="gap"><PrintAndDownload /></div>
    </PuzzlePiece>

    <PuzzlePiece edges={{ t: -1, r: -1 }} {k} grow>
      <AboutPiece />
    </PuzzlePiece>
  </div>
</nav>

<style>
  /* Scroll container is wider than the pieces so the right-hand tabs aren't clipped;
     only the pieces themselves take pointer events. */
  .column {
    position: fixed;
    left: 0;
    top: 0;
    bottom: 0;
    z-index: 30;
    width: calc(var(--w) + var(--k) + 12px);
    overflow-x: hidden;
    overflow-y: auto;
    pointer-events: none;
    scrollbar-width: thin;
  }
  .stack {
    width: var(--w);
    min-height: 100%;
    display: flex;
    flex-direction: column;
    gap: 4px;
    pointer-events: auto;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .brand img {
    display: block;
    height: 44px;
    width: auto;
  }
  .wordmark {
    font-size: 34px;
  }
  .name-note {
    margin: 6px 0 0;
    font-size: 10.5px;
    line-height: 1.3;
  }
  .name-note :global(i) {
    font-style: normal;
    background: rgb(255 204 0 / 0.8);
    padding: 0 3px;
  }
  .intro {
    margin: 14px 0 0;
    font-size: 12.5px;
    line-height: 1.55;
  }
  .gap {
    margin-top: 12px;
  }
  .hint {
    margin: 8px 0 0;
    font-size: 12.5px;
  }
</style>
