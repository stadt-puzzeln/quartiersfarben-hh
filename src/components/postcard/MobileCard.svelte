<!--
  Phone/tablet: the postcard taped onto the map as a small thumbnail; tapping it opens the
  card full screen with tabs for front and back (the back turned 90°, it's landscape).
  The front is rendered once and only rescaled/repositioned, so the export finds exactly one
  postcard SVG; the back stays in the DOM (hidden) for the export too.
-->
<script>
  import { createEventDispatcher, tick } from "svelte";
  import PostcardFront from "./PostcardFront.svelte";
  import PostcardBack from "./PostcardBack.svelte";
  import { lang } from "$lib/stores.js";
  import { FRONT, BACK } from "$lib/postcardFormat.js";
  import { PIECE_ICON } from "$lib/puzzle.js";

  import en from "$locales/en.json";
  import de from "$locales/de.json";

  /** Distance of the thumbnail from the bottom of the screen (px), i.e. above the strip. */
  export let bottom = 280;

  const dispatch = createEventDispatcher();
  $: appText = $lang === "en" ? en : de;

  let open = false;
  /** @type {"front" | "back"} */
  let side = "front";
  let innerWidth = 390;
  let innerHeight = 844;
  /** @type {HTMLButtonElement} */
  let closeBtn;
  /** @type {HTMLButtonElement} */
  let thumbBtn;

  const THUMB_W = 78;
  // Room the overlay leaves for the bar on top and the button + hint below.
  const CHROME_V = 190;
  $: frontScale = open
    ? Math.min((innerWidth - 40) / FRONT.vbW, (innerHeight - CHROME_V) / FRONT.vbH)
    : THUMB_W / FRONT.vbW;
  // The back is shown turned by 90°: its height runs across the screen.
  $: backScale = Math.min((innerWidth - 40) / BACK.vbH, (innerHeight - CHROME_V - 20) / BACK.vbW);
  /** Opened: centre the card in the space between the bar and the button. */
  const TOP = 66;
  $: frontTop = TOP + Math.max(0, (innerHeight - CHROME_V - FRONT.vbH * frontScale) / 2);
  $: backTop = TOP + Math.max(0, (innerHeight - CHROME_V - 20 - BACK.vbW * backScale) / 2);

  async function show() {
    open = true;
    await tick();
    closeBtn?.focus();
  }
  async function hide() {
    open = false;
    side = "front";
    await tick();
    thumbBtn?.focus();
  }
  function toDownload() {
    hide();
    dispatch("download");
  }
  /** @param {KeyboardEvent} e */
  function onKey(e) {
    if (open && e.key === "Escape") hide();
  }
</script>

<svelte:window bind:innerWidth bind:innerHeight on:keydown={onKey} />

<div class="mcard zine" class:open style="--bottom:{bottom}px">
  {#if open}
    <div class="overlay zine-paper" role="dialog" aria-modal="true" aria-label={appText.card.dialog}>
      <div class="bar">
        <button type="button" class="zine-box" bind:this={closeBtn} on:click={hide}>{appText.card.close}</button>
        <div class="tabs" role="tablist" aria-label={appText.card.tabsAria}>
          <button type="button" role="tab" class="zine-box" aria-selected={side === "front"}
            on:click={() => (side = "front")}>{appText.card.frontShort}</button>
          <button type="button" role="tab" class="zine-box" aria-selected={side === "back"}
            on:click={() => (side = "back")}>{appText.card.backShort}</button>
          <button type="button" class="zine-box is-soon" aria-disabled="true">{appText.card.secondShort}</button>
        </div>
      </div>
      <div class="below">
        {#if side === "back"}<p class="turn">{appText.card.turnHint}</p>{/if}
        <button type="button" class="cta" on:click={toDownload}>
          <svg width="22" height="22" viewBox="-6 -6 42 42" aria-hidden="true"><path d={PIECE_ICON} fill="currentColor" /></svg>
          {appText.card.toDownload}
        </button>
      </div>
    </div>
  {/if}

  <div class="card front" hidden={open && side === "back"}
    style="width:{FRONT.vbW * frontScale}px;height:{FRONT.vbH * frontScale}px;--s:{frontScale};--top:{frontTop}px">
    <div class="scaler" aria-hidden={!open}><PostcardFront /></div>
    {#if !open}
      <button type="button" class="thumb-hit" bind:this={thumbBtn} on:click={show}>
        <span>{appText.card.view} →</span>
      </button>
    {/if}
  </div>

  <div class="card back" hidden={!open || side !== "back"}
    style="width:{BACK.vbH * backScale}px;height:{BACK.vbW * backScale}px;--bw:{BACK.vbW * backScale}px;--bh:{BACK.vbH * backScale}px;--top:{backTop}px">
    <PostcardBack />
  </div>
</div>

<style>
  .card {
    position: fixed;
    z-index: 26;
    background: #fff;
    box-shadow: 0 6px 14px rgb(0 0 0 / 0.35);
  }
  .card[hidden] {
    display: none;
  }
  .scaler {
    transform: scale(var(--s));
    transform-origin: 0 0;
  }
  .card :global(svg.postcard) {
    display: block;
  }

  /* Thumbnail taped onto the map */
  .mcard:not(.open) .front {
    right: 16px;
    bottom: var(--bottom);
    transform: rotate(3deg);
  }
  .mcard:not(.open) .front::before {
    content: "";
    position: absolute;
    left: 18px;
    top: -7px;
    width: 42px;
    height: 13px;
    background: rgb(255 204 0 / 0.8);
    transform: rotate(-6deg);
    z-index: 1;
  }
  .mcard:not(.open) .scaler {
    overflow: hidden;
    width: calc(100% / var(--s));
    height: calc(100% / var(--s));
  }
  .thumb-hit {
    position: absolute;
    inset: 0;
    background: none;
    border: 0;
    padding: 0;
    cursor: pointer;
  }
  .thumb-hit span {
    position: absolute;
    right: -4px;
    bottom: calc(100% + 10px);
    white-space: nowrap;
    font-size: 11.5px;
    background: #fff;
    padding: 1px 5px;
    border: 1.5px solid var(--sp-ink);
    transform: rotate(-3deg);
  }

  /* Opened: full screen on paper */
  .overlay {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 16px 18px 20px;
  }
  .bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .bar .zine-box {
    background: #fff;
    cursor: pointer;
    font-size: 12.5px;
  }
  .tabs {
    display: flex;
    gap: 6px;
  }
  .tabs .zine-box[aria-selected="true"] {
    background: var(--sp-blue);
    color: #fff;
  }
  .tabs .zine-box.is-soon {
    background: none;
    cursor: default;
  }
  .below {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .turn {
    margin: 0;
    font-size: 11.5px;
    text-align: center;
    color: #555;
  }
  .cta {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 9px;
    border: 0;
    background: var(--sp-ink);
    color: var(--sp-paper);
    font-family: var(--sp-display);
    font-weight: 800;
    font-size: 17px;
    padding: 12px;
    box-shadow: 5px 5px 0 var(--sp-pink);
    cursor: pointer;
  }
  .mcard.open .card {
    z-index: 51;
    left: 50%;
    top: var(--top);
    box-shadow: 0 12px 26px rgb(0 0 0 / 0.3);
  }
  .mcard.open .front {
    transform: translateX(-50%) rotate(-1deg);
  }
  .mcard.open .front::before,
  .mcard.open .front::after {
    content: "";
    position: absolute;
    top: -9px;
    width: 64px;
    height: 18px;
    background: rgb(255 204 0 / 0.75);
    z-index: 1;
  }
  .mcard.open .front::before {
    left: 22px;
    transform: rotate(-8deg);
  }
  .mcard.open .front::after {
    right: 22px;
    transform: rotate(6deg);
  }
  .mcard.open .back {
    transform: translateX(-50%) rotate(1deg);
  }
  .back :global(svg) {
    position: absolute;
    left: 50%;
    top: 50%;
    width: var(--bw);
    height: var(--bh);
    transform: translate(-50%, -50%) rotate(90deg);
  }
</style>
