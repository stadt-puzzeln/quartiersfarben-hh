<!-- Step 1 "Ort finden": what the card shows (Umkreis / Stadtteil / Bezirk), then the address
     search or the district search. Used by the desktop column and the phone strip. -->
<script>
  import Search from "./Search.svelte";
  import DistrictSearch from "./DistrictSearch.svelte";
  import { lang, analysisMode } from "$lib/stores.js";
  import { MODES } from "$lib/districts.js";

  import en from "$locales/en.json";
  import de from "$locales/de.json";

  $: appText = $lang === "en" ? en : de;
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
</style>
