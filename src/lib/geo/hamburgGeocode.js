/**
 * Address search against Hamburg's official gazetteer
 * ("Zentraler AdressService Hamburg", dataset `gages_vereinfacht`),
 * served as OGC API - Features by the Urban Data Platform Hamburg.
 *
 * Why this instead of Nominatim: it is the authoritative Hamburg address
 * register (~302k Hauskoordinaten), updated daily, free to use, needs no API
 * key, returns GeoJSON in WGS84 (lon/lat) directly, and is not subject to the
 * OSM Nominatim usage policy / rate limits. It also supports case-insensitive
 * prefix search via CQL2, which powers the sidebar autocomplete.
 *
 * @see https://api.hamburg.de/datasets/v1/gages_vereinfacht
 */

const GAGES_ITEMS =
  "https://api.hamburg.de/datasets/v1/gages_vereinfacht/collections/hauskoordinaten/items";

/** Escape a value for use inside a CQL2 single-quoted string literal. */
function cql2Literal(value) {
  return String(value).replace(/'/g, "''");
}

/**
 * Split a raw query into a street part and an optional house-number part.
 * "Mönckebergstraße 7a" -> { street: "Mönckebergstraße", houseNumber: "7a" }
 * "Mönckeberg"          -> { street: "Mönckeberg", houseNumber: "" }
 *
 * @param {string} term
 * @returns {{ street: string, houseNumber: string }}
 */
function parseQuery(term) {
  const q = term.trim().replace(/\s+/g, " ");
  // A trailing token that starts with a digit is treated as the house number.
  const m = q.match(/^(.*?)[\s,]+(\d+\s?[a-zA-Z]?)\s*$/);
  if (m) {
    return { street: m[1].trim(), houseNumber: m[2].replace(/\s+/g, "") };
  }
  return { street: q, houseNumber: "" };
}

/**
 * Numeric-aware comparison of house numbers ("2" < "10" < "10a" < "10b").
 * @param {string} a
 * @param {string} b
 */
function compareHausnummer(a = "", b = "") {
  const na = parseInt(a, 10);
  const nb = parseInt(b, 10);
  if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
  return String(a).localeCompare(String(b), "de");
}

/**
 * Search Hamburg addresses.
 *
 * @param {string} term
 * @param {{ limit?: number, signal?: AbortSignal }} [opts]
 * @returns {Promise<Array<{ display_name: string, lon: number, lat: number }>>}
 */
export async function searchHamburgAddresses(term, opts = {}) {
  const limit = opts.limit ?? 15;
  const q = term?.trim();
  // Two chars is enough to start; shorter prefixes match half the city.
  if (!q || q.length < 2) return [];

  const { street, houseNumber } = parseQuery(q);
  if (!street) return [];

  const conditions = [
    `CASEI(strassenname) LIKE CASEI('${cql2Literal(street)}%')`,
  ];
  if (houseNumber) {
    conditions.push(`CASEI(hausnummer) LIKE CASEI('${cql2Literal(houseNumber)}%')`);
  }

  const url = new URL(GAGES_ITEMS);
  url.searchParams.set("filter", conditions.join(" AND "));
  url.searchParams.set("filter-lang", "cql2-text");
  // Fetch a few extra so client-side sorting yields the most relevant first.
  url.searchParams.set("limit", String(Math.min(Math.max(limit * 3, 15), 100)));
  url.searchParams.set("f", "json");

  let data;
  try {
    const res = await fetch(url.toString(), { signal: opts.signal });
    if (!res.ok) return [];
    data = await res.json();
  } catch {
    return [];
  }

  const features = Array.isArray(data?.features) ? data.features : [];
  const results = [];
  for (const f of features) {
    const coords = f?.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;
    const [lon, lat] = coords;
    if (typeof lon !== "number" || typeof lat !== "number") continue;
    const p = f.properties || {};
    const display_name =
      (p.geographicIdentifier && String(p.geographicIdentifier).trim()) ||
      `${p.strassenname ?? ""} ${p.hausnummer ?? ""}`.trim();
    if (!display_name) continue;
    results.push({
      display_name,
      lon,
      lat,
      _street: p.strassenname ?? "",
      _hnr: p.hausnummer ?? "",
    });
  }

  results.sort(
    (a, b) =>
      a._street.localeCompare(b._street, "de") ||
      compareHausnummer(a._hnr, b._hnr),
  );

  return results.slice(0, limit).map(({ display_name, lon, lat }) => ({
    display_name,
    lon,
    lat,
  }));
}
