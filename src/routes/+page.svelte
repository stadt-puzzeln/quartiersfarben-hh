<script>
  import Map from "$components/map/Map.svelte";
  import PostcardDesk from "$components/postcard/PostcardDesk.svelte";
  import MobileCard from "$components/postcard/MobileCard.svelte";
  import PuzzleColumn from "$components/puzzle/PuzzleColumn.svelte";
  import PuzzleStrip from "$components/puzzle/PuzzleStrip.svelte";

  import {
    documentTitle,
    og_siteName,
    url,
    sidebarWidthLgPx
  } from "$lib/settings.js"
  import { lang, isMobile, screenWidth } from "$lib/stores.js";

  import en from "$locales/en.json";
  import de from "$locales/de.json";

  let innerWidth = 0;

  $: $isMobile = innerWidth <= 1023;
  $: $screenWidth = innerWidth;

  $: appText = $lang === "en" ? en : de;

  /** Phone/tablet: height of the step pieces, the strip (pieces + room for their top tabs). */
  const PIECE_H = 250;
  const STRIP_H = PIECE_H + 40;
  /** The map reaches under the strip's top band and the holes of its pieces. */
  const MAP_UNDER_STRIP = 74;

  /** @type {PuzzleStrip} */
  let strip;
</script>

<svelte:window bind:innerWidth />

<svelte:head>
  <title>{documentTitle}</title>
  <meta
    name="description"
    content={appText.meta.description}
  />
  <meta property="og:title" content="{documentTitle}" />
  <meta property="og:site_name" content="{og_siteName}" />
  <meta
    property="og:description"
    content={appText.meta.description}
  />
  <meta property="og:url" content={url} />

</svelte:head>

<!-- Desktop: puzzle column on the left, the card taped on the right. Phone/tablet (M3 design J):
     header piece, map, swipeable strip of step pieces, taped card thumbnail. The map stays
     mounted across the breakpoint. -->
<section class={$isMobile ? "mobile" : "desktop"} style="--strip-h:{STRIP_H}px">
  <div
    class={$isMobile ? "mobile-map" : "desktop-map"}
    style={$isMobile ? `bottom:${STRIP_H - MAP_UNDER_STRIP}px` : ""}
  >
    <Map />
  </div>
  {#if !$isMobile}
    <PuzzleColumn width={sidebarWidthLgPx} />
    <div class="desk-layer pointer-events-none">
      <PostcardDesk />
    </div>
  {:else}
    <PuzzleStrip bind:this={strip} pieceHeight={PIECE_H} />
    <MobileCard bottom={STRIP_H + 16} on:download={() => strip?.goTo(2)} />
  {/if}
</section>

<style>
  .mobile {
    position: fixed;
    inset: 0;
    overflow: hidden;
    background: var(--sp-paper);
  }
  .mobile-map {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
  }
  .desktop {
    position: relative;
    min-height: 100dvh;
  }
  .desktop-map {
    position: fixed;
    inset: 0;
    z-index: 0;
  }
  .desk-layer {
    position: fixed;
    inset: 0;
    z-index: 25;
  }
</style>
