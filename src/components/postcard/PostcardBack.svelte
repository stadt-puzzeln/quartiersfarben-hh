<script>
  import { base } from "$app/paths";
  import { browser } from "$app/environment";
  import { onMount } from "svelte";
  import { areaSizes, lang, postcardBackMapDiskReady } from "$lib/stores.js";
  import { categories } from "$lib/settings";
  import { BACK, mmToUnits } from "$lib/postcardFormat.js";
  import { wrapText, firstBaseline, loadFonts } from "$lib/svgTextWrap.js";
  import {
    PIE_OUTER_R,
    renderLandusePieIntoGroup,
  } from "$lib/postcardBackPie.js";
  import { applyMapDiskToPostcardBackImage } from "$lib/postcardMapDisk.js";

  import plexSansCss from "$assets/postcard-back-plex-sans-only.css.txt?raw";
  import firaMonoCss from "$assets/postcard-back-font-fira-mono.txt?raw";

  import en from "$locales/en.json";
  import de from "$locales/de.json";

  /** Landscape; the viewBox maps exactly onto the trim size (see postcardFormat.js). */
  const VB_W = BACK.vbW;
  const VB_H = BACK.vbH;
  /** Positions below are given in mm on the card; both axes share one scale. */
  const xMm = mmToUnits;
  const yMm = mmToUnits;

  /** Map disk: top 5 mm, center shifted 8 mm right of vertical midline; diameter unchanged (2×PIE_OUTER_R) */
  const MID_X = VB_W / 2;
  const DISK_TOP = yMm(5);
  const DISK_CX = MID_X + xMm(8);
  const DISK_SIZE = PIE_OUTER_R * 2;
  const DISK_X = DISK_CX - PIE_OUTER_R;
  const DISK_CY = DISK_TOP + PIE_OUTER_R;

  /** Left: rule at 70 mm from top, from 4 mm, length 62 mm */
  const LEFT_RULE_Y = yMm(70);
  const LEFT_TEXT_X = xMm(4);
  const LEFT_TEXT_W = xMm(62);
  const LEFT_TEXT_Y = yMm(71);
  /** Tighter headline column + slightly smaller gap before legend (legend sits a bit higher). */
  const HEADLINE_BOX_H = yMm(13);
  const HEADLINE_LEGEND_GAP = yMm(2.5);
  const LEGEND_TOP = LEFT_TEXT_Y + HEADLINE_BOX_H + HEADLINE_LEGEND_GAP;
  /** Legend fills to bottom of card — row height derived from remaining space */
  const LEGEND_H = VB_H - LEGEND_TOP;
  /** Second legend column aligned at 36 mm from left; first column at 4 mm */
  const LEGEND_COL2_X = xMm(36) - xMm(4);

  /** Frankieren: 5 mm top & right, 21 × 28 mm */
  const STAMP_W = xMm(21);
  const STAMP_H = yMm(28);
  const STAMP_X = VB_W - xMm(5) - STAMP_W;
  const STAMP_Y = yMm(5);

  /** Address lines: 5 mm from right, y at 47 / 59 / 71 mm, length 63 mm */
  const ADDR_RIGHT = VB_W - xMm(5);
  const ADDR_LEFT = ADDR_RIGHT - xMm(63);
  const ADDR_Y1 = yMm(47);
  const ADDR_Y2 = yMm(59);
  const ADDR_Y3 = yMm(71);

  /** Logo: horizontal Stadtpuzzeln lockup, 5 mm from top, aligned with the left text column */
  const LOGO_ASPECT = 689.8 / 183.9; // viewBox of stadtpuzzeln-logo-horizontal.svg
  const LOGO_H = yMm(12);
  const LOGO_W = LOGO_H * LOGO_ASPECT;
  const LOGO_X = LEFT_TEXT_X;
  const LOGO_Y = yMm(5);

  /** QR: 7 mm right of vertical center, 15×15 mm, 3 mm from bottom */
  const QR_SIZE = xMm(15);
  const QR_X = MID_X + xMm(7);
  const QR_Y = VB_H - yMm(3) - QR_SIZE;

  /** URL + blurb: to the right of QR, aligned with QR row; text slightly smaller */
  const PROMO_GAP = xMm(4);
  const PROMO_X = QR_X + QR_SIZE + PROMO_GAP;
  const PROMO_W = VB_W - xMm(5) - PROMO_X;

  let appText = {};
  $: {
    if ($lang === "en") {
      appText = en;
    } else {
      appText = de;
    }
  }

  $: categoryEntries = Object.values(categories);
  $: leftColumn = categoryEntries.slice(
    0,
    Math.ceil(categoryEntries.length / 2),
  );
  $: rightColumn = categoryEntries.slice(Math.ceil(categoryEntries.length / 2));

  const LEGEND_MONO = '"Fira Mono", ui-monospace, monospace';
  const LEGEND_FONT_SIZE = 8.4;
  /** Vertical centre of lowercase letters (Fira Mono x-height 0.527 em), instead of
   *  dominant-baseline="middle", which PDF and raster renderers interpret differently. */
  const LEGEND_BASELINE_DY = LEGEND_FONT_SIZE * 0.2635;

  /** Plain SVG text (no foreignObject): wrapped here, re-wrapped once fonts are loaded. */
  const SANS = '"IBM Plex Sans Text", sans-serif';
  const SANS_BOLD = '"IBM Plex Sans Bold", sans-serif';
  const TEXT_COLOR = "#292929";

  const HEADLINE_SIZE = 15;
  const HEADLINE_LH = 1.18;
  const URL_SIZE = 8.5;
  const URL_LH = 1.2;
  const BLURB_SIZE = 7.3;
  const BLURB_LH = 1.35;
  const PROMO_LINE_GAP = 4;

  let fontsLoaded = 0;
  /** @type {SVGDefsElement} */
  let fontDefs;
  onMount(() => {
    // The embedded @font-face rules are added from JS: Svelte copies a nested style
    // element's content verbatim (no {@html}), and the preprocessor would parse it as
    // component CSS. Once in the DOM they also register the fonts for the page, which
    // wrapText() needs to measure lines.
    const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
    style.setAttribute("type", "text/css");
    style.textContent = `${firaMonoCss}\n${plexSansCss}`;
    fontDefs.replaceChildren(style);
    loadFonts([
      `${HEADLINE_SIZE}px "IBM Plex Sans Text"`,
      `${URL_SIZE}px "IBM Plex Sans Bold"`,
      `${LEGEND_FONT_SIZE}px "Fira Mono"`,
    ]).then(() => (fontsLoaded += 1));
  });

  $: headlineLines = (fontsLoaded,
  wrapText(appText.postcard?.back?.headline, {
    fontSize: HEADLINE_SIZE,
    fontFamily: SANS,
    maxWidth: LEFT_TEXT_W,
  }));

  $: blurbLines = (fontsLoaded,
  wrapText(appText.postcard?.back?.promoBlurb, {
    fontSize: BLURB_SIZE,
    fontFamily: SANS,
    maxWidth: PROMO_W,
  }));

  /** Promo block (URL line + blurb) is bottom-aligned with the QR code. */
  $: promoTop =
    QR_Y +
    QR_SIZE -
    blurbLines.length * BLURB_SIZE * BLURB_LH -
    PROMO_LINE_GAP -
    URL_SIZE * URL_LH;
  $: urlBaseline = promoTop + firstBaseline(URL_SIZE, URL_LH);
  $: blurbFirstBaseline =
    promoTop +
    URL_SIZE * URL_LH +
    PROMO_LINE_GAP +
    firstBaseline(BLURB_SIZE, BLURB_LH);

  /** Rows packed into 20 mm legend band */
  $: legendRowCount = Math.max(leftColumn.length, rightColumn.length);
  $: legendRowH =
    legendRowCount > 0 ? LEGEND_H / legendRowCount : LEGEND_H;
  /** Slightly tighter row step so bigger labels can still fit. */
  const LEGEND_ROW_COMPACT = 0.86;
  $: legendRowStep = legendRowH * LEGEND_ROW_COMPACT;

  let pieGroup;
  let diskDebounce;

  $: if (browser && $areaSizes !== undefined) {
    clearTimeout(diskDebounce);
    diskDebounce = setTimeout(() => {
      applyMapDiskToPostcardBackImage();
    }, 260);
  }

  $: if (browser && pieGroup && !$postcardBackMapDiskReady) {
    renderLandusePieIntoGroup(pieGroup, $areaSizes, categories);
  }
</script>

<svg
  encoding="UTF-8"
  version="1.0"
  width="{BACK.widthMm}mm"
  height="{BACK.heightMm}mm"
  viewBox="0 0 {VB_W} {VB_H}"
  xmlns="http://www.w3.org/2000/svg"
  xmlns:xlink="http://www.w3.org/1999/xlink"
  id="postcardBack"
  style="print-color-adjust: exact;"
>
  <rect x="0" y="0" width={VB_W} height={VB_H} fill="#fff" />

  <defs bind:this={fontDefs} />

  <!-- Vertical center -->
  <line
    x1={MID_X}
    y1={yMm(5)}
    x2={MID_X}
    y2={VB_H - yMm(3)}
    stroke="#292929"
    stroke-width="0.55"
  />

  <!-- Left column: first horizontal rule -->
  <line
    x1={LEFT_TEXT_X}
    y1={LEFT_RULE_Y}
    x2={LEFT_TEXT_X + xMm(62)}
    y2={LEFT_RULE_Y}
    stroke="#292929"
    stroke-width="0.75"
  />

  <!-- Logo: Stadtpuzzeln, top-left on the text column -->
  <image
    href="{base}/stadtpuzzeln-logo-horizontal.svg"
    x={LOGO_X}
    y={LOGO_Y}
    width={LOGO_W}
    height={LOGO_H}
    preserveAspectRatio="xMinYMin meet"
  />

  <!-- Live map disk / pie fallback -->
  <image
    id="postcard-back-map-disk"
    x={DISK_X}
    y={DISK_TOP}
    width={DISK_SIZE}
    height={DISK_SIZE}
    preserveAspectRatio="xMidYMid slice"
    opacity={$postcardBackMapDiskReady ? 1 : 0}
  />

  <g visibility={$postcardBackMapDiskReady ? "hidden" : "visible"}>
    <g
      id="postcard-back-landuse-pie"
      bind:this={pieGroup}
      transform="translate({DISK_CX}, {DISK_CY})"
    />
  </g>

  <!-- Headline: wrapped into the left column, above the legend -->
  <text
    class="postcard-back-headline"
    x={LEFT_TEXT_X}
    y={LEFT_TEXT_Y + firstBaseline(HEADLINE_SIZE, HEADLINE_LH)}
    font-family={SANS}
    font-size={HEADLINE_SIZE}
    fill={TEXT_COLOR}
  >
    {#each headlineLines as line, i}
      <tspan x={LEFT_TEXT_X} dy={i === 0 ? 0 : HEADLINE_SIZE * HEADLINE_LH}
        >{line}</tspan
      >
    {/each}
  </text>

  <!-- Legend: larger swatches + labels, positioned slightly higher -->
  <g transform="translate({LEFT_TEXT_X}, {LEGEND_TOP})">
    {#each leftColumn as { color, name, name_en }, i}
      {@const cy = i * legendRowStep + legendRowStep / 2}
      {@const sh = Math.min(12, legendRowStep * 0.58)}
      <rect
        x="0"
        y={cy - sh / 2}
        width="20"
        height={sh}
        rx="1"
        fill={color}
      />
      <text
        x="25"
        y={cy + LEGEND_BASELINE_DY}
        text-anchor="start"
        font-family={LEGEND_MONO}
        font-size={LEGEND_FONT_SIZE}
        fill={TEXT_COLOR}>{$lang == "en" ? name_en : name}</text
      >
    {/each}

    {#each rightColumn as { color, name, name_en }, i}
      {@const cy = i * legendRowStep + legendRowStep / 2}
      {@const sh = Math.min(12, legendRowStep * 0.58)}
      <rect
        x={LEGEND_COL2_X}
        y={cy - sh / 2}
        width="20"
        height={sh}
        rx="1"
        fill={color}
      />
      <text
        x={LEGEND_COL2_X + 25}
        y={cy + LEGEND_BASELINE_DY}
        text-anchor="start"
        font-family={LEGEND_MONO}
        font-size={LEGEND_FONT_SIZE}
        fill={TEXT_COLOR}>{$lang == "en" ? name_en : name}</text
      >
    {/each}
  </g>

  <!-- Frankieren -->
  <rect
    x={STAMP_X}
    y={STAMP_Y}
    width={STAMP_W}
    height={STAMP_H}
    fill="transparent"
    stroke="rgb(0, 0, 0)"
    stroke-width="0.75"
    stroke-dasharray="3 3"
  />

  <!-- Address lines: horizontal, 63 mm, 5 mm from right -->
  <line
    x1={ADDR_LEFT}
    y1={ADDR_Y1}
    x2={ADDR_RIGHT}
    y2={ADDR_Y1}
    stroke="rgb(0,0,0)"
    stroke-width="0.5"
  />
  <line
    x1={ADDR_LEFT}
    y1={ADDR_Y2}
    x2={ADDR_RIGHT}
    y2={ADDR_Y2}
    stroke="rgb(0,0,0)"
    stroke-width="0.5"
  />
  <line
    x1={ADDR_LEFT}
    y1={ADDR_Y3}
    x2={ADDR_RIGHT}
    y2={ADDR_Y3}
    stroke="rgb(0,0,0)"
    stroke-width="0.5"
  />

  <!-- QR: 7 mm right of center vertical, 15×15 mm, 3 mm from bottom -->
  <image
    href="{base}/qr.svg"
    x={QR_X}
    y={QR_Y}
    width={QR_SIZE}
    height={QR_SIZE}
    preserveAspectRatio="xMidYMid meet"
  />

  <!-- URL + blurb: same vertical band as QR (bottom 3 mm), smaller type, bottom-aligned -->
  <text
    x={PROMO_X}
    y={urlBaseline}
    font-family={SANS_BOLD}
    font-size={URL_SIZE}
    fill={TEXT_COLOR}>{appText.postcard.back.urlLine}</text
  >
  <text
    x={PROMO_X}
    y={blurbFirstBaseline}
    font-family={SANS}
    font-size={BLURB_SIZE}
    fill={TEXT_COLOR}
  >
    {#each blurbLines as line, i}
      <tspan x={PROMO_X} dy={i === 0 ? 0 : BLURB_SIZE * BLURB_LH}>{line}</tspan>
    {/each}
  </text>
</svg>
