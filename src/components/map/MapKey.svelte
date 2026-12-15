<!-- Map legend as paper labels (M3 design). Categories that don't occur inside the circle
     are shown faded with a dashed border. -->
<script>
  import { lang, isMobile, areaSizes } from "$lib/stores.js";
  import { categories } from "$lib/settings.js";

  $: present = (key) => ($areaSizes?.[key]?.p ?? 0) >= 0.5;
</script>

<ul class="map-legend zine pointer-events-auto" class:desktop={!$isMobile}>
  {#each Object.entries(categories) as [key, { color, name, name_en }] (key)}
    <li class="zine-paper" class:absent={$areaSizes && !present(key)}>
      <i style="background:{color}"></i>{$lang === "de" ? name : name_en}
    </li>
  {/each}
</ul>

<style>
  .map-legend {
    list-style: none;
    margin: 1rem 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .map-legend.desktop {
    position: absolute;
    z-index: 20;
    margin: 0;
    left: calc(var(--sidebar-overlay-w, 0px) + 4rem);
    bottom: 16px;
    max-width: min(40rem, calc(100% - var(--sidebar-overlay-w, 0px) - 30rem));
  }
  li {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 9px;
    font-size: 12px;
    border: 1.5px solid var(--sp-ink);
  }
  li.absent {
    opacity: 0.45;
    border-style: dashed;
  }
  i {
    width: 11px;
    height: 11px;
    display: inline-block;
  }
</style>
