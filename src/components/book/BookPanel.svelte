<!-- "Anpassen": title, subtitle, dedication, which cards, order, layout and extras of the book.
     Edits `opt` in place and dispatches "change" (the page list is rebuilt by the route). -->
<script>
  import { createEventDispatcher } from "svelte";
  import { autoTitle, bezirkeInOrder, cardCount, estimatedSpineMm, insidePages, stadtteileOf } from "$lib/book.js";
  import { printExport } from "$lib/settings.js";

  export let opt;
  export let data;
  export let appText;
  /** @type {import("$lib/book.js").BookPage[]} */
  export let pages = [];
  /** pages are being prepared for printing */
  export let printBusy = false;
  /** map images that failed to load for the last print */
  export let printMissing = 0;

  const dispatch = createEventDispatcher();
  const STARTER = ["Ottensen", "Altona-Altstadt", "St. Pauli", "Sternschanze", "Eimsbüttel"];
  $: t = appText.book.panel;
  $: tp = appText.book.print;
  $: bezirke = bezirkeInOrder(data);

  /** @type {import("$lib/book.js").PrintPart} */
  let part = "all";
  /** own spine width; empty = estimate */
  let spineInput = null;
  $: spineMm = spineInput > 0 ? Math.min(60, spineInput) : estimatedSpineMm(pages);
  $: printNote = { all: tp.noteAll, inside: tp.noteInside, cover: tp.noteCover }[part]
    .replace("{n}", String(insidePages(pages).length)).replace("{b}", String(printExport.bleedMm));

  let filter = "";
  const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  $: matches = (name) => !filter || fold(name).includes(fold(filter));
  $: custom = new Set(opt.custom);

  function changed() {
    opt = opt;
    dispatch("change");
  }
  let typing;
  function typed() {
    clearTimeout(typing);
    typing = setTimeout(changed, 250);
  }
  function setScope(e) {
    opt.scope = e.currentTarget.value;
    // an own selection starts with a few Stadtteile to show how it works
    if (opt.scope === "custom" && !opt.custom.length)
      opt.custom = data.stadtteile.filter((s) => STARTER.includes(s.name)).map((s) => s.id);
    changed();
  }
  function toggle(ids, on) {
    const next = new Set(opt.custom);
    for (const id of ids) on ? next.add(id) : next.delete(id);
    opt.custom = [...next];
    changed();
  }
</script>

<aside class="panel zine" aria-label={t.title}>
  <div class="ph">
    <b>{t.title}</b>
    <button type="button" class="x" aria-label={t.close} on:click={() => dispatch("close")}>✕</button>
  </div>

  <label class="f">{t.bookTitle}
    <input class="in" bind:value={opt.title} on:input={typed} placeholder={autoTitle(data, { ...opt, title: "" }, appText.book)} maxlength="160" />
  </label>
  <label class="f">{t.sub}
    <input class="in" bind:value={opt.sub} on:input={typed} placeholder={t.auto} maxlength="160" />
  </label>
  <label class="f">{t.dedication} <small>{t.dedicationHint}</small>
    <textarea class="in" rows="2" bind:value={opt.dedication} on:input={typed} placeholder={t.dedicationPlaceholder} maxlength="160"></textarea>
  </label>

  <label class="f">{t.scope}
    <select class="in" value={opt.scope} on:change={setScope}>
      <option value="all">{t.scopeAll}</option>
      {#each bezirke as b (b.key)}<option value="bz:{b.id}">{appText.district.bezirkTitle.replace("{name}", b.name)}</option>{/each}
      <option value="custom">{t.scopeCustom}</option>
    </select>
  </label>
  {#if opt.scope === "custom"}
    <div class="f">
      <input class="in" bind:value={filter} placeholder={t.filter} aria-label={t.filter} />
      <div class="picklist">
        {#each bezirke as b (b.key)}
          {@const sts = stadtteileOf(data, b).filter((s) => matches(s.name))}
          {#if sts.length}
            {@const on = sts.filter((s) => custom.has(s.id)).length}
            <label class="bzrow">
              <input type="checkbox" checked={on === sts.length} indeterminate={on > 0 && on < sts.length}
                on:change={(e) => toggle(sts.map((s) => s.id), e.currentTarget.checked)} />
              {b.name} <small>{on}/{sts.length}</small>
            </label>
            {#each sts as s (s.key)}
              <label><input type="checkbox" checked={custom.has(s.id)} on:change={(e) => toggle([s.id], e.currentTarget.checked)} />{s.name}</label>
            {/each}
          {/if}
        {/each}
      </div>
      <small>{t.chosen.replace("{n}", String(opt.custom.length))}</small>
    </div>
  {/if}

  {#each [
    ["order", t.order, [["bezirk", t.orderBezirk], ["az", t.orderAz]]],
    ["fit", t.fit, [["full", t.fitFull], ["taped", t.fitTaped]]],
    ["layout", t.layout, [["karten", t.layoutCards], ["info", t.layoutInfo]]],
  ] as [name, label, items]}
    <div class="f">
      <span id="lbl-{name}">{label}</span>
      <div class="pills" role="radiogroup" aria-labelledby="lbl-{name}">
        {#each items as [v, l]}
          <button type="button" role="radio" aria-checked={opt[name] === v} on:click={() => { opt[name] = v; changed(); }}>{l}</button>
        {/each}
      </div>
    </div>
  {/each}

  <div class="f checks">
    <label><input type="checkbox" bind:checked={opt.bezirkCards} on:change={changed} disabled={opt.order === "az"} /> {t.bezirkCards}</label>
    <label><input type="checkbox" bind:checked={opt.intro} on:change={changed} /> {t.intro}</label>
    <label><input type="checkbox" bind:checked={opt.compare} on:change={changed} /> {t.compare}</label>
  </div>

  <p class="sum">{t.summary.replace("{c}", String(cardCount(data, opt))).replace("{p}", String(pages.length))}</p>
  <button type="button" class="zine-go share" on:click={() => dispatch("share")}>{t.share}</button>
  <slot />

  <div class="f print">
    <span id="lbl-print">{tp.label}</span>
    <div class="pills" role="radiogroup" aria-labelledby="lbl-print">
      {#each ["all", "inside", "cover"] as v}
        <button type="button" role="radio" aria-checked={part === v} on:click={() => (part = v)}>{tp[v]}</button>
      {/each}
    </div>
    <small>{printNote}</small>
    {#if part === "cover"}
      <label>{tp.spine} <small>{tp.spineHint}</small>
        <input class="in" type="number" min="1" max="60" step="0.1" bind:value={spineInput} placeholder={String(estimatedSpineMm(pages))} />
      </label>
    {/if}
  </div>
  <button type="button" class="zine-go share" disabled={printBusy} on:click={() => dispatch("print", { part, spineMm })}>{printBusy ? tp.busy : tp.go}</button>
  {#if printMissing}<p class="err" role="alert">{tp.mapError.replace("{n}", String(printMissing))}</p>{/if}
</aside>

<style>
  .panel {
    position: fixed;
    top: 64px;
    right: 14px;
    bottom: 14px;
    width: 330px;
    z-index: 20;
    overflow: auto;
    background: #fff;
    border: 2px solid var(--sp-ink);
    box-shadow: 6px 6px 0 var(--sp-pink);
    padding: 14px 16px;
    font-size: 12px;
  }
  .ph { display: flex; justify-content: space-between; align-items: center; font-family: var(--sp-display); font-size: 18px; margin-bottom: 8px; }
  .x { background: none; border: 0; font-size: 16px; cursor: pointer; }
  .f { display: flex; flex-direction: column; gap: 4px; margin: 10px 0; }
  .in { font: inherit; border: 0; border-bottom: 2px solid var(--sp-ink); background: #fff; padding: 4px 2px; resize: vertical; color: inherit; }
  .in:focus-visible { outline: none; background: rgba(255, 204, 0, 0.35); }
  .pills { display: flex; flex-wrap: wrap; gap: 4px; }
  .pills button { font: inherit; border: 1.5px solid var(--sp-ink); background: #fff; padding: 3px 8px; cursor: pointer; color: inherit; }
  .pills button[aria-checked="true"] { background: var(--sp-ink); color: #fff; }
  .pills button:focus-visible { outline: 2px solid var(--sp-pink); outline-offset: 1px; }
  .checks label, .picklist label { display: flex; gap: 6px; align-items: center; }
  .picklist { max-height: 220px; overflow: auto; border: 1px dashed var(--sp-blue); padding: 4px 6px; }
  .picklist .bzrow { font-weight: 700; margin-top: 6px; }
  .picklist label:not(.bzrow) { padding-left: 14px; }
  .sum { color: var(--sp-blue); margin: 12px 0 8px; }
  .print { border-top: 1.5px dashed var(--sp-ink); margin-top: 16px; padding-top: 12px; }
  .err { color: #b00020; margin: 6px 0 0; }
  .share { width: 100%; justify-content: center; font-size: 14px; background: var(--sp-yellow); border: 2px solid var(--sp-ink); padding: 8px; }

  @media (max-width: 900px) {
    .panel { inset: 0; width: auto; box-shadow: none; border: 0; }
  }
</style>
