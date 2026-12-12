<script>
  import { onMount } from "svelte";
  import { browser } from "$app/environment";
  import { lang, printBackUI } from "$lib/stores.js";
  import { printExport, colors as themeColors } from "$lib/settings.js";
  import { downloadPostcard, printPostcardFront } from "$lib/postcardExport.js";

  import en from "$locales/en.json";
  import de from "$locales/de.json";

  // Minimal, functional controls in the current style; the visual design follows in M3.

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
  const ACTIVE_COLOR = themeColors.primary;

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
  <div class="flex w-full flex-col gap-[1rem]">
    <div class="flex flex-col gap-[0.5rem]">
      <span id="export-format-{uid}" class="text-base font-medium leading-snug text-gray-900"
        >{t.formatLabel}</span
      >
      <div
        role="radiogroup"
        aria-labelledby="export-format-{uid}"
        class="inline-flex self-start overflow-hidden rounded-full border border-gray-400 bg-white"
      >
        {#each FORMATS as f, i}
          <button
            type="button"
            role="radio"
            aria-checked={format === f}
            on:click={() => (format = f)}
            class="px-[0.9rem] py-[0.4rem] text-base font-semibold uppercase leading-none transition-colors
              {i > 0 ? 'border-l border-gray-300' : ''}
              {format === f ? 'text-white' : 'text-gray-800 hover:bg-gray-100'}"
            style={format === f ? `background-color:${ACTIVE_COLOR};` : ""}
          >
            {f}
          </button>
        {/each}
      </div>
      <span class="text-sm leading-snug text-gray-700">{formatHint}</span>
    </div>

    <div class="flex flex-col gap-[0.5rem]">
      <span id="export-sides-{uid}" class="text-base font-medium leading-snug text-gray-900"
        >{t.sidesLabel}</span
      >
      <div
        role="radiogroup"
        aria-labelledby="export-sides-{uid}"
        class="inline-flex self-start overflow-hidden rounded-full border border-gray-400 bg-white"
      >
        {#each SIDES as s, i}
          <button
            type="button"
            role="radio"
            aria-checked={sides === s}
            on:click={() => (sides = s)}
            class="px-[0.9rem] py-[0.4rem] text-base font-semibold leading-none transition-colors
              {i > 0 ? 'border-l border-gray-300' : ''}
              {sides === s ? 'text-white' : 'text-gray-800 hover:bg-gray-100'}"
            style={sides === s ? `background-color:${ACTIVE_COLOR};` : ""}
          >
            {t.sides[s]}
          </button>
        {/each}
      </div>
    </div>

    <fieldset class="m-0 flex flex-col gap-[0.5rem] border-0 p-0">
      <legend class="mb-[0.5rem] p-0 text-base font-medium leading-snug text-gray-900">
        {t.printShopLabel}
      </legend>
      <label class="checkbox"><input type="checkbox" bind:checked={bleed} />{bleedLabel}</label>
      <label class="checkbox"
        ><input type="checkbox" bind:checked={cropMarks} />{t.cropMarks}</label
      >
    </fieldset>

    <button
      type="button"
      on:click={download}
      disabled={busy}
      aria-busy={busy}
      class="button group/download w-full max-w-none"
    >
      <svg
        class="shrink-0 group-hover/download:animate-jump-y"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 20 20"
        width="20"
        height="20"
        aria-hidden="true"
      >
        <path
          stroke="currentColor"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
          d="M5 16.667h10M10 3.333v10m0 0 2.917-2.916M10 13.333l-2.917-2.916"
        />
      </svg>
      <span>{busy ? appText.buttons.downloading : appText.buttons.download}</span>
    </button>
    {#if failed}
      <p role="alert" class="m-0 text-sm text-red-700">{t.error}</p>
    {/if}
  </div>
{:else}
  <div class="flex w-full flex-col gap-[1.25rem]">
    <button
      type="button"
      on:click={print}
      disabled={busy}
      aria-busy={busy}
      class="button group/download w-full max-w-none"
    >
      <svg
        class="h-5 w-5 shrink-0 origin-center group-hover/download:animate-[ds-icon-pop_0.45s_ease]"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
          d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
        />
      </svg>
      <span>{appText.buttons.printFront}</span>
    </button>
    {#if failed}
      <p role="alert" class="m-0 text-sm text-red-700">{appText.export.error}</p>
    {/if}
  </div>
{/if}
