<!-- Step 1 "Ort finden": what the card shows (Umkreis / Stadtteil / Bezirk), then the address
     search or the district search. Used by the desktop column and the phone strip. -->
<script>
  import Search from "./Search.svelte";
  import DistrictSearch from "./DistrictSearch.svelte";
  import { base } from "$app/paths";
  import { lang, analysisMode, selectedDistrict } from "$lib/stores.js";
  import { MODES } from "$lib/districts.js";

  import en from "$locales/en.json";
  import de from "$locales/de.json";

  $: appText = $lang === "en" ? en : de;

  function bookHash(d, l) {
    const q = [];
    if (d) q.push(`k=${d.key}`);
    if (l === "en") q.push("lang=en");
    return q.length ? "#" + q.join("&") : "";
  }
</script>

<div class="zine-pills modes" role="radiogroup" aria-label={appText.mode.aria}>
  {#each MODES as m}
    <button type="button" role="radio" aria-checked={$analysisMode === m}
      on:click={() => ($analysisMode = m)}>{appText.mode[m]}</button>
  {/each}
</div>
<div class="gap">
  {#if $analysisMode === "circle"}
    <Search />
  {:else}
    <DistrictSearch />
  {/if}
</div>
<p class="hint">{$analysisMode === "circle" ? appText.steps.findHint : appText.district.hint}</p>
{#if $analysisMode !== "circle"}
  <!-- the book opens at the selected card -->
  <a class="book-link" href="{base}/buch{bookHash($selectedDistrict, $lang)}">{appText.book.fromApp} →</a>
{/if}

<style>
  .modes {
    margin-top: 10px;
  }
  .modes button {
    font-size: 13px;
  }
  /* the step piece is pink itself: the chosen mode is inked instead */
  .modes button[aria-checked="true"] {
    background: var(--sp-ink);
    color: #fff;
  }
  .gap {
    margin-top: 10px;
  }
  .hint {
    margin: 8px 0 0;
    font-size: 12.5px;
  }
  .book-link {
    display: inline-block;
    margin-top: 6px;
    font-size: 12.5px;
    color: inherit;
    font-weight: 700;
  }
</style>
