<script>
  import { textVis, lang } from "$lib/stores.js";

  import en from "$locales/en.json";
  import de from "$locales/de.json";

  $: appText = $lang === "en" ? en : de;
</script>

<div class="flex w-full flex-col">
  <label class="sr-only" for="postcard-text-input">{appText.inputs.postcardLabel}</label>
  <input
    id="postcard-text-input"
    type="text"
    bind:value={$textVis}
    placeholder={appText.steps.textPlaceholder}
    class="zine-input"
    maxlength="120"
  />
</div>
