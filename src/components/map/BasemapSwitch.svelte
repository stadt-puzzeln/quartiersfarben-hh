<!-- Background map switch (M3 design): a strip of tape plus pills, like the radius control.
     Only two options (Hamburg grey-blue map / none), so no dropdown. -->
<script>
  import { basemapId } from "$lib/stores.js";
  import { BASEMAP_IDS } from "$lib/basemapTiles.js";

  /** @type {string} */
  export let ariaLabel = "Hintergrundkarte";
  /** @type {string} */
  export let label = "";
  /** @type {Record<string, string>} labels keyed by basemap id */
  export let optionLabels = {};
</script>

<div class="basemap-switch">
  {#if label}<span class="zine-tape" aria-hidden="true">{label}</span>{/if}
  <div class="zine-pills" role="radiogroup" aria-label={ariaLabel}>
    {#each BASEMAP_IDS as id (id)}
      <button type="button" role="radio" aria-checked={$basemapId === id} on:click={() => ($basemapId = id)}
        >{optionLabels[id] ?? id}</button
      >
    {/each}
  </div>
</div>

<style>
  .basemap-switch {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .zine-pills button {
    font-size: 12.5px;
  }
</style>
