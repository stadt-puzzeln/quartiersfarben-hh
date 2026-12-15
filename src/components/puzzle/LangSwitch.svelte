<script>
  import { lang } from "$lib/stores.js";
  /** @type {string} */
  export let label = "Sprache";
</script>

<div class="zine-opts lang" role="radiogroup" aria-label={label}>
  <button type="button" role="radio" aria-checked={$lang === "de"} on:click={() => ($lang = "de")} lang="de">DE</button>
  <button type="button" role="radio" aria-checked={$lang === "en"} on:click={() => ($lang = "en")} lang="en">EN</button>
</div>

<style>
  .lang {
    margin-left: auto;
    gap: 8px;
    font-size: 13px;
    align-self: flex-start;
  }
</style>
