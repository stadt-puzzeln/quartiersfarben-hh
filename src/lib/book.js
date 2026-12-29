// The book (/buch): all Stadtteil/Bezirk card fronts as a book to leaf through, with
// cover, contents and optional extras. Pure functions: options, URL hash and the page list.
//
// Pages are numbered from 0 (the cover, a right-hand page). Spread k shows pages 2k-1 (left)
// and 2k (right). The page list always ends with the back cover on a left page.

import { bookPrint, categories } from "$lib/settings.js";

/**
 * @typedef {{ title: string, sub: string, dedication: string, scope: string, custom: string[],
 *   order: "bezirk" | "az", bezirkCards: boolean, layout: "karten" | "info", fit: "full" | "taped",
 *   intro: boolean, compare: boolean }} BookOptions
 * scope: "all" | "bz:<id>" | "custom"; custom: Stadtteil ids (without the "st:" prefix)
 *
 * @typedef {{ kind: "cover" | "dedication" | "intro" | "blank" | "toc" | "hamburg" | "opener" |
 *   "card" | "info" | "compare" | "back" | "title", d?: any, part?: number, rows?: any[], runner?: string }} BookPage
 */

/** @returns {BookOptions} */
export const defaultOptions = () => ({
  title: "",
  sub: "",
  dedication: "",
  scope: "all",
  custom: [],
  order: "bezirk",
  bezirkCards: true,
  layout: "karten",
  fit: "full",
  intro: true,
  compare: true,
});

const MAX_TEXT = 160;
const coll = new Intl.Collator("de");
export const byName = (a, b) => coll.compare(a.name, b.name);
/** Bezirke in their official order (Hamburg-Mitte = 1 … Harburg = 7) */
export const bezirkeInOrder = (data) => data.bezirke.slice().sort((a, b) => Number(a.id) - Number(b.id));
export const stadtteileOf = (data, b) => data.stadtteile.filter((s) => s.bezirk === b.id).sort(byName);
export const share = (d, k) => d.sizes?.[k]?.p ?? 0;
/** Share rounded as on the card */
export const pct = (d, k) => Math.round(share(d, k));

// ---- URL hash ------------------------------------------------------------------------------
//   #p=12&k=st:02204&t=Unser%20Hamburg&u=…&w=…&s=bz:2&c=02204,02205&o=az&f=taped&l=info&b=0&i=0&v=0&lang=en
// Only values that differ from the defaults are written.

/** @returns {{ opt: BookOptions, page: number, lang: string | null, key: string | null }}
 *  key: "k=st:02204" opens the book at that card (links from the app; not written back) */
export function parseBookHash(hash) {
  const q = new URLSearchParams((hash || "").replace(/^#/, ""));
  const opt = defaultOptions();
  const text = (k) => (q.get(k) ?? "").slice(0, MAX_TEXT);
  if (q.has("t")) opt.title = text("t");
  if (q.has("u")) opt.sub = text("u");
  if (q.has("w")) opt.dedication = text("w");
  const s = q.get("s");
  if (s === "custom" || /^bz:\d+$/.test(s ?? "")) opt.scope = s;
  if (q.has("c")) opt.custom = (q.get("c") ?? "").split(",").filter((x) => /^[\w-]+$/.test(x));
  if (q.get("o") === "az") opt.order = "az";
  if (q.get("f") === "taped") opt.fit = "taped";
  if (q.get("l") === "info") opt.layout = "info";
  if (q.get("b") === "0") opt.bezirkCards = false;
  if (q.get("i") === "0") opt.intro = false;
  if (q.get("v") === "0") opt.compare = false;
  const p = Number(q.get("p"));
  const lang = q.get("lang");
  const key = q.get("k");
  return {
    opt,
    page: Number.isInteger(p) && p > 0 ? p - 1 : 0,
    lang: lang === "en" || lang === "de" ? lang : null,
    key: key && /^(st|bz):[\w-]+$/.test(key) ? key : null,
  };
}

/** @param {BookOptions} opt @param {number} page 0-based @param {string | null} lang */
export function formatBookHash(opt, page, lang = null) {
  const d = defaultOptions();
  const q = [];
  const put = (k, v) => q.push(`${k}=${encodeURIComponent(v).replace(/%2C/g, ",").replace(/%3A/g, ":")}`);
  if (page > 0) put("p", page + 1);
  if (opt.title.trim()) put("t", opt.title.trim());
  if (opt.sub.trim()) put("u", opt.sub.trim());
  if (opt.dedication.trim()) put("w", opt.dedication.trim());
  if (opt.scope !== d.scope) put("s", opt.scope);
  if (opt.scope === "custom" && opt.custom.length) put("c", opt.custom.join(","));
  if (opt.order !== d.order) put("o", opt.order);
  if (opt.fit !== d.fit) put("f", opt.fit);
  if (opt.layout !== d.layout) put("l", opt.layout);
  if (!opt.bezirkCards) put("b", 0);
  if (!opt.intro) put("i", 0);
  if (!opt.compare) put("v", 0);
  if (lang) put("lang", lang);
  return q.length ? "#" + q.join("&") : "";
}

// ---- selection, titles -------------------------------------------------------------------

/** Stadtteile in the book */
export function selected(data, opt) {
  if (opt.scope === "all") return data.stadtteile.slice();
  if (opt.scope === "custom") {
    const ids = new Set(opt.custom);
    return data.stadtteile.filter((s) => ids.has(s.id));
  }
  return data.stadtteile.filter((s) => "bz:" + s.bezirk === opt.scope);
}

/** Bezirke that get their card as a chapter opener */
function chapterBezirke(data, opt, st) {
  if (!opt.bezirkCards || opt.order !== "bezirk") return [];
  return bezirkeInOrder(data).filter((b) => st.some((s) => s.bezirk === b.id));
}

export function cardCount(data, opt) {
  const st = selected(data, opt);
  return st.length + chapterBezirke(data, opt, st).length + (opt.scope === "all" ? 1 : 0);
}

/** Title used when the title field is empty */
export function autoTitle(data, opt, t) {
  const n = String(cardCount(data, opt));
  if (opt.scope.startsWith("bz:")) {
    const b = data.bezirke.find((x) => "bz:" + x.id === opt.scope);
    return t.titleBezirk.replace("{name}", b?.name ?? "").replace("{n}", n);
  }
  return (opt.scope === "custom" ? t.titleCustom : t.titleAll).replace("{n}", n);
}

export function autoSub(data, opt, t) {
  if (opt.scope === "all") return t.subAll.replace("{n}", String(data.stadtteile.length));
  const n = selected(data, opt).length;
  return n === 1 ? t.subOne : t.subMany.replace("{n}", String(n));
}

/** Up to three cover lines of similar length (pink, blue, ink). */
export function splitTitle(title) {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 3) return words;
  const target = title.length / 3;
  const lines = [""];
  for (const w of words) {
    const l = lines[lines.length - 1];
    if (l && l.length + w.length / 2 > target && lines.length < 3) lines.push(w);
    else lines[lines.length - 1] = l ? `${l} ${w}` : w;
  }
  return lines;
}

/** The category with the largest share (cover mosaic) */
export const dominant = (d) => Object.keys(categories).reduce((a, k) => (share(d, k) > share(d, a) ? k : a));

/** The land use where this Stadtteil ranks highest among all (share ≥ 3 %). */
export function bestRank(data, s) {
  let best = null;
  for (const k of Object.keys(categories)) {
    const v = share(s, k);
    if (v < 3) continue;
    const rank = 1 + data.stadtteile.filter((o) => share(o, k) > v).length;
    if (!best || rank < best.rank) best = { k, v: Math.round(v), rank };
  }
  return best;
}

// ---- pages ---------------------------------------------------------------------------------

/** Contents lines per page (2 columns; a Bezirk heading counts double) */
const TOC_CAP_FIRST = 72;
const TOC_CAP = 82;

/**
 * @param {{ stadtteile: any[], bezirke: any[] }} data
 * @param {BookOptions} opt
 * @returns {{ pages: BookPage[], firstPage: Map<string, number> }}
 *   firstPage: "st:<id>" | "bz:<id>" | "toc" | "compare" → page index
 */
export function buildPages(data, opt) {
  const st = selected(data, opt);
  const groups =
    opt.order === "bezirk"
      ? bezirkeInOrder(data)
          .map((b) => ({ b, st: stadtteileOf(data, b).filter((s) => st.includes(s)) }))
          .filter((g) => g.st.length)
      : [{ b: null, st: st.slice().sort(byName) }];
  const chapters = new Set(chapterBezirke(data, opt, st));

  // contents rows, split into pages
  const rows = [];
  for (const g of groups) {
    if (g.b) rows.push({ bz: g.b });
    for (const s of g.st) rows.push({ s });
  }
  if (opt.compare && st.length > 1) rows.push({ compare: true });
  const tocPages = [];
  let cur = [];
  let used = 0;
  for (const r of rows) {
    const cap = tocPages.length === 0 ? TOC_CAP_FIRST : TOC_CAP;
    const h = r.s ? 1 : 2;
    if (used + h > cap && cur.length) {
      tocPages.push(cur);
      cur = [];
      used = 0;
    }
    cur.push(r);
    used += h;
  }
  tocPages.push(cur);

  /** @type {BookPage[]} */
  const pages = [{ kind: "cover" }];
  const firstPage = new Map();
  if (opt.dedication.trim()) pages.push({ kind: "dedication" });
  if (opt.intro) pages.push({ kind: "intro" });
  // a multi-page contents starts on a left page, so it opens as a spread
  if (pages.length % 2 === 0 && tocPages.length > 1) pages.push({ kind: "blank" });
  firstPage.set("toc", pages.length);
  tocPages.forEach((r, part) => pages.push({ kind: "toc", part, rows: r }));
  if (opt.scope === "all") pages.push({ kind: "hamburg" });

  // info layout: a card always on a left page, its partner on the right
  const toLeft = () => {
    if (opt.layout === "info" && pages.length % 2 === 0) pages.push({ kind: "blank" });
  };
  for (const g of groups) {
    const runner = g.b ? g.b.name : "";
    if (g.b && chapters.has(g.b)) {
      toLeft();
      firstPage.set(g.b.key, pages.length);
      if (opt.layout === "info") pages.push({ kind: "opener", d: g.b, runner });
      pages.push({ kind: "card", d: g.b, runner });
    }
    for (const s of g.st) {
      toLeft();
      if (g.b && !firstPage.has(g.b.key)) firstPage.set(g.b.key, pages.length);
      firstPage.set(s.key, pages.length);
      pages.push({ kind: "card", d: s, runner });
      if (opt.layout === "info") pages.push({ kind: "info", d: s, runner });
    }
  }
  if (opt.compare && st.length > 1) {
    if (pages.length % 2 === 0) pages.push({ kind: "blank" });
    firstPage.set("compare", pages.length);
    pages.push({ kind: "compare", part: 0 }, { kind: "compare", part: 1 });
  }
  // the back cover is a left page (odd index), so the book has an even number of pages
  if (pages.length % 2 === 0) pages.push({ kind: "blank" });
  pages.push({ kind: "back" });
  return { pages, firstPage };
}

/** Rows per comparison page: the left page also carries the heading and the sort buttons */
export const compareSplit = (n) => Math.min(44, Math.ceil(n / 2));

// ---- print ---------------------------------------------------------------------------------

/** What to print: the whole book as single A5 pages, or the two files for the print shop
 *  @typedef {"all" | "inside" | "cover"} PrintPart */

/**
 * Inside pages of the softcover. The cover is a separate sheet, so a title page takes the place
 * of page 1: left/right pages and all page numbers stay as on screen. Blank pages at the end
 * fill up to a multiple of `bookPrint.pageMultiple`.
 * @param {BookPage[]} pages from buildPages()
 * @returns {BookPage[]}
 */
export function insidePages(pages) {
  /** @type {BookPage[]} */
  const inside = [{ kind: "title" }, ...pages.slice(1, -1)];
  while (inside[inside.length - 1].kind === "blank") inside.pop();
  while (inside.length % bookPrint.pageMultiple) inside.push({ kind: "blank" });
  return inside;
}

/** Estimated spine width in mm (paper and cover card, see settings), one decimal */
export function estimatedSpineMm(pages) {
  const leaves = insidePages(pages).length / 2;
  return Math.round((leaves * bookPrint.leafMm + 2 * bookPrint.coverMm) * 10) / 10;
}
