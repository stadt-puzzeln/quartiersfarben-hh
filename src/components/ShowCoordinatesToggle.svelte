<script>
  import { lang, showCoordinates, analysisMode } from "$lib/stores.js";

  import en from "$locales/en.json";
  import de from "$locales/de.json";

  $: appText = $lang === "en" ? en : de;
  // Stadtteil/Bezirk cards show Bezirk + area in the box instead of coordinates.
  $: label =
    $analysisMode === "stadtteil" ? appText.district.factsToggle
    : $analysisMode === "bezirk" ? appText.district.factsToggleBezirk
    : appText.steps.coords;
  const uid = Math.random().toString(36).slice(2, 8);
</script>

<div class="zine-opts" role="radiogroup" aria-labelledby="coords-{uid}">
  <span id="coords-{uid}" title={$analysisMode === "circle" ? appText.inputs.showCoordinates : label}>{label}</span>
  <button type="button" role="radio" aria-checked={$showCoordinates} on:click={() => ($showCoordinates = true)}
    >{appText.steps.coordsOn}</button
  >
  <button type="button" role="radio" aria-checked={!$showCoordinates} on:click={() => ($showCoordinates = false)}
    >{appText.steps.coordsOff}</button
  >
</div>
