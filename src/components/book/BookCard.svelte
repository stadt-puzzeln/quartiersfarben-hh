<!-- One postcard front in the book, drawn with the app's own front code ($lib/postcardFrontDraw.js).
     `full`: scaled to the A5 page (A6 and A5 share the aspect ratio); else real size, taped on. -->
<script>
  import { onMount } from "svelte";
  import { drawFrontBase, drawFrontTitle } from "$lib/postcardFrontDraw.js";
  import { geometryBounds } from "$lib/districts.js";

  /** @type {{ sizes: any, geometry?: any }} */
  export let d;
  export let title = "";
  export let subtitle = "";
  export let facts = "";
  export let footer = "";
  export let lang = "de";
  export let full = true;
  /** on paper: the whole card fits its box (BookPrint may inset it with --card-l/--card-r), no shadow */
  export let print = false;
  /** bump to redraw once the web fonts are in (title width is measured) */
  export let fontsReady = 0;

  let el;
  let mounted = false;
  onMount(() => (mounted = true));

  function centre(g) {
    const [[w, s], [e, n]] = geometryBounds(g);
    return [(w + e) / 2, (s + n) / 2];
  }

  function draw() {
    if (!el) return;
    el.replaceChildren();
    const svg = drawFrontBase(el, {
      sizes: d.sizes,
      lang,
      footer,
      district: d.geometry ? d : null,
      center: d.geometry ? centre(d.geometry) : null,
      className: "book-card",
      sizeStyle: false,
    });
    // the full-page card fills the A5 page (A5 is 0.7 % taller than a scaled A6)
    if (full && !print) svg.attr("preserveAspectRatio", "xMidYMid slice");
    drawFrontTitle(svg, { title, subtitle, facts });
  }

  $: mounted, d, title, subtitle, facts, footer, lang, full, print, fontsReady, draw();
</script>

<div class="card" class:full class:taped={!full} class:print bind:this={el}></div>

<style>
  .card :global(svg) {
    display: block;
    width: 100%;
    height: 100%;
  }
  .full {
    position: absolute;
    inset: 0 var(--card-r, 0) 0 var(--card-l, 0);
    background: #fff;
  }
  .taped {
    position: relative;
    margin: auto;
    width: 71%;
    aspect-ratio: 105 / 148;
    transform: rotate(-1deg);
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.25);
  }
  .taped.print { box-shadow: none; outline: 0.5px solid rgba(0, 0, 0, 0.25); }
  .taped::before,
  .taped::after {
    content: "";
    position: absolute;
    width: 26%;
    height: 4%;
    background: rgba(255, 204, 0, 0.75);
    top: -1.5%;
    z-index: 2;
  }
  .taped::before { left: 6%; transform: rotate(-8deg); }
  .taped::after { right: 6%; transform: rotate(6deg); }
</style>
