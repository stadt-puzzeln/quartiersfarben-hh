<!-- Step 1 in Stadtteil/Bezirk mode: filter the 104 Stadtteile / 7 Bezirke by name (local, no
     request). Same combobox pattern and look as the address search (Search.svelte). -->
<script>
  import { lang, analysisMode, selectedDistrict, districtData } from "$lib/stores.js";
  import { districtsOf, formatKm2 } from "$lib/districts.js";

  import en from "$locales/en.json";
  import de from "$locales/de.json";

  $: appText = $lang === "en" ? en : de;

  const inputId = "district-search-combobox";
  const listboxId = "district-search-listbox";

  let value = "";
  let open = false;
  let hi = 0;

  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ß/g, "ss");

  $: all = $districtData && $analysisMode !== "circle" ? districtsOf($districtData, $analysisMode) : [];
  $: q = norm(value.trim());
  // Names starting with the query first, then names containing it.
  $: hits = q
    ? [...all.filter((d) => norm(d.name).startsWith(q)), ...all.filter((d) => !norm(d.name).startsWith(q) && norm(d.name).includes(q))].slice(0, 8)
    : [];
  $: if (hi >= hits.length) hi = 0;
  $: placeholder = $analysisMode === "bezirk" ? appText.district.placeholderBezirk : appText.district.placeholderStadtteil;
  // Switching mode clears the query.
  $: $analysisMode, (value = "");

  function select(d) {
    if (!d) return;
    $selectedDistrict = d;
    value = "";
    open = false;
  }

  function onKeydown(e) {
    if (e.key === "Escape") open = false;
    if (!hits.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); open = true; hi = (hi + 1) % hits.length; }
    if (e.key === "ArrowUp") { e.preventDefault(); open = true; hi = (hi - 1 + hits.length) % hits.length; }
    if (e.key === "Enter") { e.preventDefault(); select(hits[hi]); }
  }

  function onWindowDown(e) {
    if (!(e.target instanceof Element && e.target.closest(".district-search"))) open = false;
  }
</script>

<svelte:window on:mousedown={onWindowDown} />

<div class="district-search">
  <label class="sr-only" for={inputId}>{appText.district.searchLabel}</label>
  <div class="wrap">
    <input
      id={inputId}
      class="zine-input"
      type="text"
      autocomplete="off"
      role="combobox"
      aria-expanded={open && hits.length > 0}
      aria-controls={listboxId}
      aria-activedescendant={open && hits.length ? `${listboxId}-${hi}` : undefined}
      aria-autocomplete="list"
      {placeholder}
      bind:value
      on:input={() => { open = true; hi = 0; }}
      on:focus={() => (open = true)}
      on:keydown={onKeydown}
    />
    {#if open && q}
      <ul id={listboxId} class="dropdown" role="listbox">
        {#each hits as d, i (d.key)}
          <li id="{listboxId}-{i}" class="option" class:is-highlighted={i === hi} role="option" aria-selected={i === hi}
            on:mouseenter={() => (hi = i)} on:mousedown={() => select(d)}>
            <span>{d.name}</span><small>{d.mode === "bezirk" ? formatKm2(d.m2, $lang) : d.bezirkName}</small>
          </li>
        {:else}
          <li class="option empty">{appText.district.noMatch}</li>
        {/each}
      </ul>
    {/if}
  </div>
</div>

<style>
  .wrap {
    position: relative;
  }
  .dropdown {
    position: absolute;
    left: -8px;
    right: -8px;
    margin: 6px 0 0;
    padding: 0;
    max-height: 16rem;
    overflow-y: auto;
    z-index: 320;
    border: 1.5px solid var(--sp-ink);
    background-color: var(--sp-paper);
    color: var(--sp-ink);
    box-shadow: 0 8px 18px rgb(0 0 0 / 0.18);
  }
  .option {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    padding: 7px 10px;
    font-size: 13.5px;
    cursor: pointer;
    list-style: none;
  }
  .option + .option {
    border-top: 1px dashed rgb(0 0 0 / 0.25);
  }
  .option small {
    color: #555;
    font-size: 12px;
    white-space: nowrap;
  }
  .option.is-highlighted {
    background: rgb(255 204 0 / 0.55);
  }
  .option.empty {
    cursor: default;
    color: #555;
  }
  /* Phone/tablet: pin the list above the step strip (as in Search.svelte). */
  @media (max-width: 1023px) {
    .dropdown {
      position: fixed;
      left: 14px;
      right: 14px;
      bottom: calc(var(--strip-h, 290px) + 6px);
      max-height: 40vh;
    }
  }
</style>
