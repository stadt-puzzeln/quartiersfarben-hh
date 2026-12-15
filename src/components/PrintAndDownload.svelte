<script>
  import { onMount } from "svelte";
  import { browser } from "$app/environment";
  import { lang, printBackUI } from "$lib/stores.js";
  import { printExport } from "$lib/settings.js";
  import { PIECE_ICON } from "$lib/puzzle.js";
  import { downloadPostcard, printPostcardFront } from "$lib/postcardExport.js";

  import en from "$locales/en.json";
  import de from "$locales/de.json";


  function syncPrintModeFromUrl() {
    if (!browser) return;
    const kiosk = new URLSearchParams(window.location.search).has("kiosk");
    $printBackUI = !kiosk;
  }

  onMount(() => {
    syncPrintModeFromUrl();
    window.addEventListener("popstate", syncPrintModeFromUrl);
    return () => {
      window.removeEventListener("popstate", syncPrintModeFromUrl);
    };
  });

  $: appText = $lang === "en" ? en : de;
  $: t = appText.export;

  const FORMATS = ["pdf", "png", "svg"];
  const SIDES = ["both", "front", "back"];

  /** @type {"pdf" | "png" | "svg"} */
  let format = "pdf";
  /** @type {"both" | "front" | "back"} */
  let sides = "both";
  let bleed = false;
  let cropMarks = false;
  let busy = false;
  let failed = false;

  /** Same id prefix twice on the page (desktop sidebar + mobile footer) → make ids unique. */
  const uid = Math.random().toString(36).slice(2, 8);

  $: formatHint = t.formatHints[format].replace("{dpi}", String(printExport.pngDpi));
  $: bleedLabel = t.bleed.replace("{mm}", String(printExport.bleedMm));

  async function run(task) {
    if (busy) return;
    busy = true;
    failed = false;
    try {
      await task();
    } catch (e) {
      console.error("postcard export failed", e);
      failed = true;
    } finally {
      busy = false;
    }
  }

  const download = () => run(() => downloadPostcard({ format, sides, bleed, cropMarks }));
  const print = () => run(() => printPostcardFront());
</script>

{#if $printBackUI}
  <div class="export">
    <div class="zine-opts" role="radiogroup" aria-labelledby="export-format-{uid}">
      <span id="export-format-{uid}" class="sr-only">{t.formatLabel}</span>
      {#each FORMATS as f}
        <button type="button" role="radio" aria-checked={format === f} on:click={() => (format = f)}
          >{f.toUpperCase()}</button
        >
      {/each}
    </div>
    <span class="hint hint-format">{formatHint}</span>

    <div class="zine-opts" role="radiogroup" aria-labelledby="export-sides-{uid}">
      <span id="export-sides-{uid}">{t.sidesLabel}</span>
      {#each SIDES as s}
        <button type="button" role="radio" aria-checked={sides === s} on:click={() => (sides = s)}
          >{t.sides[s]}</button
        >
      {/each}
    </div>

    <details class="shop">
      <summary>{t.printShopLabel} …</summary>
      <label><input type="checkbox" bind:checked={bleed} /> {bleedLabel}</label>
      <label><input type="checkbox" bind:checked={cropMarks} /> {t.cropMarks}</label>
    </details>

    <button type="button" class="zine-go" on:click={download} disabled={busy} aria-busy={busy}>
      <svg width="24" height="24" viewBox="-6 -6 42 42" aria-hidden="true"><path d={PIECE_ICON} fill="currentColor" /></svg>
      <span>{busy ? appText.buttons.downloading : appText.steps.go}</span>
    </button>
    {#if failed}
      <p role="alert" class="error">{t.error}</p>
    {/if}
  </div>
{:else}
  <div class="export">
    <button type="button" class="zine-go" on:click={print} disabled={busy} aria-busy={busy}>
      <svg width="24" height="24" viewBox="-6 -6 42 42" aria-hidden="true"><path d={PIECE_ICON} fill="currentColor" /></svg>
      <span>{appText.buttons.printFront}</span>
    </button>
    {#if failed}
      <p role="alert" class="error">{appText.export.error}</p>
    {/if}
  </div>
{/if}

<style>
  .hint {
    font-size: 12px;
    line-height: 1.4;
    margin-top: -6px;
    opacity: 0.8;
  }
  .shop {
    font-size: 13px;
  }
  .shop summary {
    cursor: pointer;
  }
  .shop label {
    display: flex;
    gap: 8px;
    align-items: center;
    margin-top: 6px;
  }
  .shop input {
    accent-color: var(--sp-ink);
  }
  .export {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .error {
    margin: 0;
    font-size: 13px;
    color: #b91c1c;
  }
</style>
