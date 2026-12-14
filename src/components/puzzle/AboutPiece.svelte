<!-- Last piece of the column: where the tool comes from (Berlin → Wien → Basel → Hamburg),
     data credits, imprint and contact. -->
<script>
  import { lang } from "$lib/stores.js";
  import { footerLinks, feedbackEmail, feedbackSubjectPrefix, categories } from "$lib/settings.js";
  import { PIECE_ICON } from "$lib/puzzle.js";

  import en from "$locales/en.json";
  import de from "$locales/de.json";

  $: appText = $lang === "en" ? en : de;
  $: a = appText.about;
  $: year = new Date().getFullYear();
  $: feedbackHref = `mailto:${feedbackEmail}?subject=${encodeURIComponent(feedbackSubjectPrefix)}`;

  // Each city gets a puzzle piece in one of the land-use colours.
  $: chain = [
    { name: "Kiezcolors", href: footerLinks.kiezcolors, where: a.berlin, color: categories.forest?.color },
    { name: "Grätzlfarben", href: footerLinks.graetzlfarben, where: a.wien, color: categories.water?.color },
    { name: "Quartierfarben", href: "https://github.com/statabs/quartierfarben", where: a.basel, color: categories.commerce?.color },
    { name: "Quartiersfarben", href: footerLinks.githubRepo, where: a.hamburg, color: "#f6c", here: true },
  ];
</script>

<h2 class="title">{a.title}</h2>
<ul class="chain">
  {#each chain as c}
    <li class:here={c.here}>
      <svg width="13" height="13" viewBox="-4 -4 38 38" aria-hidden="true"
        ><path d={PIECE_ICON} fill={c.color ?? "#ccc"} stroke="#1b1b1b" stroke-width="2.5" /></svg
      >
      <a href={c.href} target="_blank" rel="noopener noreferrer"><b>{c.name}</b></a>
      <span>{c.where}</span>
    </li>
  {/each}
</ul>
<p class="small">{a.data}</p>
<details class="small legal">
  <summary>{a.legal}</summary>
  <div class="impressum">{@html appText.footer.impressumHtml}</div>
  <p>{appText.footer.accessibilityStatement}</p>
</details>
<p class="links">
  <a href={feedbackHref}>{a.feedback}</a>
  <a href={footerLinks.socialInstagram} target="_blank" rel="noopener noreferrer">{a.instagram}</a>
  <a href={footerLinks.startseite} target="_blank" rel="noopener noreferrer">stadtpuzzeln.de</a>
  <span>{appText.siteFooter.copyright.replace("{year}", String(year))}</span>
</p>

<style>
  .title {
    margin: 0 0 8px;
    font-family: var(--sp-display);
    font-weight: 800;
    font-size: 16px;
  }
  .chain {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 3px;
    font-size: 12px;
  }
  .chain li {
    display: grid;
    grid-template-columns: 19px 128px 1fr;
    align-items: center;
    white-space: nowrap;
  }
  .chain svg {
    display: block;
  }
  .chain a {
    color: inherit;
    text-decoration: underline dotted;
    text-underline-offset: 3px;
  }
  .chain li.here a {
    text-decoration: none;
    background: rgb(255 102 204 / 0.55);
    padding: 0 3px;
    margin-left: -3px;
  }
  .chain span {
    color: #555;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .small {
    font-size: 11px;
    line-height: 1.5;
    color: #444;
    margin: 10px 0 0;
  }
  .legal summary {
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .legal :global(a) {
    color: inherit;
    text-decoration: underline;
  }
  .impressum {
    margin-top: 6px;
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    font-size: 11.5px;
    margin: 10px 0 0;
  }
  .links a {
    color: inherit;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .links span {
    color: #666;
  }
</style>
