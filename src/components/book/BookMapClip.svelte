<!-- The basemap (GeoBasisKarten grau-blau, WMS GetMap) clipped to a district's shape, the given
     neighbours as dashed lines. Same look as the map clip on the card's back. -->
<script>
  import { geoMercator, geoPath } from "d3-geo";
  import { mainlandGeometry } from "$lib/districts.js";

  export let d;
  /** districts drawn as dashed outlines (clipped to the box) */
  export let others = [];
  export let width = 352;
  export let height = 250;
  /** on paper: 300 dpi instead of 2 px per unit (the 352 units are 124 mm wide on A5) */
  export let print = false;

  const R = 6378137;
  const merc = ([lng, lat]) => [(R * lng * Math.PI) / 180, R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))];
  /** GeoJSON → d3-geo winding (clockwise exterior rings), mainland only */
  const rewound = (g) => ({
    type: "Feature",
    properties: {},
    geometry: { type: "MultiPolygon", coordinates: mainlandGeometry(g).coordinates.map((p) => p.map((r) => [...r].reverse())) },
  });
  const uid = "clip-" + Math.random().toString(36).slice(2, 9);

  $: shape = rewound(d.geometry);
  $: projection = geoMercator().fitExtent([[6, 6], [width - 6, height - 6]], shape);
  $: path = geoPath().projection(projection);
  // Web Mercator box of the whole SVG, for the WMS request
  $: tl = merc(projection.invert([0, 0]));
  $: br = merc(projection.invert([width, height]));
  $: pxPerUnit = print ? 4.25 : 2;
  $: img =
    "https://geodienste.hamburg.de/HH_WMS_Geobasiskarten_GB?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap" +
    `&LAYERS=geobasiskarten_graublau&STYLES=&CRS=EPSG:3857&BBOX=${[tl[0], br[1], br[0], tl[1]].map((v) => v.toFixed(0)).join(",")}` +
    `&WIDTH=${width * pxPerUnit}&HEIGHT=${height * pxPerUnit}&FORMAT=image/png`;
</script>

<svg viewBox="0 0 {width} {height}" class="clip" role="img" aria-label={d.name}>
  <defs>
    <clipPath id={uid}><path d={path(shape)} /></clipPath>
    <clipPath id="{uid}-box"><rect {width} {height} /></clipPath>
  </defs>
  <image href={img} x="0" y="0" {width} {height} preserveAspectRatio="none" clip-path="url(#{uid})" />
  <g clip-path="url(#{uid}-box)">
    {#each others as o (o.key)}
      <path d={path(rewound(o.geometry))} fill="none" stroke="#069" stroke-width="0.8" stroke-dasharray="2 2" opacity="0.8" />
    {/each}
  </g>
  <path d={path(shape)} fill="none" stroke="#1b1b1b" stroke-width="1.4" stroke-dasharray="4 3" stroke-linejoin="round" />
</svg>

<style>
  .clip {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
