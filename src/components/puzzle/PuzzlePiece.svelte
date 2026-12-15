<!--
  One jigsaw piece of the sidebar column (M3 design). Sizes itself to its content and draws
  its outline behind it: dotted paper, the brand colour offset like the logo when `active`,
  and a fine black line on top. Edges: 1 = tab out, -1 = hole, 0 = straight.
-->
<script>
  import { piecePath, BRAND } from "$lib/puzzle.js";

  /** @type {{ t?: number, r?: number, b?: number, l?: number }} */
  export let edges = {};
  /** "pink" | "blue" | "yellow" | null — colour shown while active */
  export let color = null;
  export let active = false;
  /** Tab depth in px */
  export let k = 34;
  export let grow = false;
  /** Optional element id for aria / anchors */
  export let id = undefined;
  export let label = undefined;
  /** Extra inline style for the piece box (e.g. a fixed size in the mobile strip) */
  export let style = "";

  let w = 0;
  let h = 0;
  const pad = k + 16;
  const uid = Math.random().toString(36).slice(2, 8);
  $: d = w && h ? piecePath(w, h, edges, k) : "";
  $: fill = color ? BRAND[color] : null;
</script>

<section
  {id}
  aria-label={label}
  class="piece"
  class:active
  class:grow
  class:hole-top={edges.t === -1}
  class:hole-left={edges.l === -1}
  class:dark={active && color === "blue"}
  style="--k:{k}px;{style}"
  bind:clientWidth={w}
  bind:clientHeight={h}
  on:focusin
  on:pointerdown
>
  {#if d}
    <svg
      class="shape"
      aria-hidden="true"
      width={w + 2 * pad}
      height={h + 2 * pad}
      viewBox="{-pad} {-pad} {w + 2 * pad} {h + 2 * pad}"
      style="left:{-pad}px;top:{-pad}px"
    >
      <defs>
        <pattern id="paper-{uid}" width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill={BRAND.paper} />
          <circle cx="3" cy="3" r="1" fill="rgba(0,0,0,.06)" />
        </pattern>
      </defs>
      <path {d} fill="url(#paper-{uid})" />
      {#if fill}
        <path class="fill" {d} fill={fill} transform="translate(-5 -4)" />
      {/if}
      <path {d} fill="none" stroke={BRAND.ink} stroke-width="1.5" />
    </svg>
  {/if}
  <div class="body"><slot /></div>
</section>

<style>
  .piece {
    position: relative;
    color: #1b1b1b;
  }
  .piece.grow {
    flex: 1 0 auto;
  }
  .shape {
    position: absolute;
    overflow: visible;
    pointer-events: none;
  }
  .shape .fill {
    mix-blend-mode: multiply;
    opacity: 0;
    transition: opacity 0.25s;
  }
  .piece.active .shape .fill {
    opacity: 1;
  }
  .body {
    position: relative;
    padding: 20px calc(var(--k) + 18px) 22px 28px;
  }
  .piece.hole-top .body {
    padding-top: calc(var(--k) + 8px);
  }
  .piece.hole-left .body {
    padding-left: calc(var(--k) + 12px);
  }
  .piece.dark {
    color: #fff;
  }
</style>
