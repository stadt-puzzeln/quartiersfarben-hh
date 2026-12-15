<!--
  Desktop: the postcard taped onto the map (M3 design), with tabs to flip between front and
  back, and a placeholder tab for the second card (M4). Both sides stay in the DOM: the
  export reads them from here.
-->
<script>
  import PostcardFront from "./PostcardFront.svelte";
  import PostcardBack from "./PostcardBack.svelte";
  import { lang } from "$lib/stores.js";
  import { FRONT, BACK } from "$lib/postcardFormat.js";

  import en from "$locales/en.json";
  import de from "$locales/de.json";

  $: appText = $lang === "en" ? en : de;

  /** @type {"front" | "back"} */
  let side = "front";
  let innerHeight = 900;
  let innerWidth = 1440;

  /** On-screen size: the front is 1 unit = 1 px; scale down to fit short/narrow windows. */
  const BACK_W = 560;
  $: frontScale = Math.min(1, (innerHeight - 150) / FRONT.vbH, (innerWidth - 900) / FRONT.vbW);
  $: backScale = Math.min(1, (innerWidth - 880) / BACK_W);
</script>

<svelte:window bind:innerHeight bind:innerWidth />

<div class="desk zine" class:is-back={side === "back"}>
  <div class="tabs" role="tablist" aria-label={appText.card.tabsAria}>
    <button type="button" role="tab" class="zine-box" aria-selected={side === "front"} on:click={() => (side = "front")}
      >{appText.card.front}</button
    >
    <button type="button" role="tab" class="zine-box" aria-selected={side === "back"} on:click={() => (side = "back")}
      >{appText.card.back}</button
    >
    <button type="button" class="zine-box is-soon" aria-disabled="true">{appText.card.second}</button>
  </div>

  <div class="card front" hidden={side !== "front"}
    style="width:{FRONT.vbW * frontScale}px;height:{FRONT.vbH * frontScale}px;--s:{frontScale}">
    <div class="scaler"><PostcardFront /></div>
  </div>
  <div class="card back" hidden={side !== "back"}
    style="width:{BACK_W * backScale}px;height:{(BACK_W * backScale * BACK.vbH) / BACK.vbW}px">
    <PostcardBack />
  </div>
</div>

<style>
  .desk {
    position: absolute;
    right: 40px;
    top: 50%;
    transform: translateY(-50%) rotate(1.4deg);
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
    pointer-events: auto;
  }
  .tabs {
    display: flex;
    gap: 6px;
  }
  .tabs .zine-box {
    cursor: pointer;
  }
  .tabs .zine-box[aria-selected="true"] {
    background: var(--sp-blue);
    color: #fff;
  }
  .tabs .zine-box.is-soon {
    cursor: default;
  }
  .card {
    position: relative;
    background: #fff;
    box-shadow: 0 14px 30px rgb(0 0 0 / 0.35);
  }
  .card[hidden] {
    display: none;
  }
  /* two strips of tape */
  .card::before,
  .card::after {
    content: "";
    position: absolute;
    top: -10px;
    width: 90px;
    height: 24px;
    background: rgb(255 204 0 / 0.7);
    z-index: 2;
  }
  .card::before {
    left: 30px;
    transform: rotate(-8deg);
  }
  .card::after {
    right: 30px;
    transform: rotate(6deg);
  }
  .front .scaler {
    transform: scale(var(--s));
    transform-origin: 0 0;
  }
  .back :global(svg) {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
