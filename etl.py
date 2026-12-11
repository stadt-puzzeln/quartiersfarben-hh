# /// script
# requires-python = ">=3.11"
# dependencies = [
#     "requests==2.32.5",
# ]
# ///
"""
Quartiersfarben Hamburg — land-use ETL.

Fetches ALKIS "tatsächliche Nutzung" (actual land use per parcel) from the
Urban Data Platform Hamburg (OGC API - Features) and writes a single GeoJSON
FeatureCollection with one property, `nutzung`, ready for tiling.

Dataset:  alkis_vereinfacht / collection NutzungFlurstueck  (~330k MultiPolygons)
Field:    `nutzart` (25 ALKIS classes) -> written verbatim as `nutzung`
CRS:      WGS84 (lon/lat) — served natively by the API, no reprojection needed.

The `nutzung` value is mapped to one of the 9 diagram categories in the app via
`src/lib/colors.json` -> `landuseMapping`. Keep those keys in sync with the
`nutzart` values printed by this script.

Run:      uv run etl.py            (writes ./landuse.geojson)
Then:     scripts/build_tiles.sh   (turns it into static/tiles/)
"""

import json
import sys
import time

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

BASE = "https://api.hamburg.de/datasets/v1/alkis_vereinfacht"
COLLECTION = "NutzungFlurstueck"
ITEMS_URL = f"{BASE}/collections/{COLLECTION}/items"
PAGE_SIZE = 10000
OUTPUT = "landuse.geojson"

# ALKIS "Sport-, Freizeit- und Erholungsfläche" is one nutzart covering BOTH green
# parks and hard sport/leisure facilities. We split it via the `bez` sub-field:
# park-like values become their own class "Gruenanlage" (mapped to greenspace in
# colors.json), everything else keeps the leisure class. Keep these `bez` strings
# in sync with the API (they use real umlauts).
SPORT_FREIZEIT = "Sport Freizeit Und Erholungsflaeche"
GREEN_BEZ = {
    "Grünanlage",
    "Siedlungsgrünfläche",
    "Park",
    "Kleingarten",
    "Erholungsfläche",
    "Botanischer Garten",
}

# ALKIS "Industrie- und Gewerbefläche" lumps retail/offices in with heavy industry,
# so Hamburg's whole inner city reads as "Industrie". We split it via the `bez`
# sub-field: genuinely commercial functions become the class "HandelDienstleistung"
# (mapped to the `commerce` / "Handel & Gewerbe" category in colors.json); production,
# logistics, utilities and the port keep the industry class. Keep these `bez` strings
# in sync with the API (they use real umlauts). See README "Adapting to your city".
INDUSTRIE_GEWERBE = "Industrie Und Gewerbeflaeche"
COMMERCE_BEZ = {
    "Handel und Dienstleistung",
    "Handel",
}


def classify(nutzart: str, bez: str | None) -> str:
    """Return the `nutzung` value written to the tiles (see colors.json)."""
    if nutzart == SPORT_FREIZEIT and bez in GREEN_BEZ:
        return "Gruenanlage"
    if nutzart == INDUSTRIE_GEWERBE and bez in COMMERCE_BEZ:
        return "HandelDienstleistung"
    return nutzart


def make_session() -> requests.Session:
    s = requests.Session()
    retry = Retry(
        total=6,
        backoff_factor=1.5,
        status_forcelist=(429, 500, 502, 503, 504),
        allowed_methods=("GET",),
    )
    s.mount("https://", HTTPAdapter(max_retries=retry))
    s.headers.update({"User-Agent": "quartiersfarben-hamburg-etl"})
    return s


def fetch_all(session: requests.Session, out) -> tuple[int, dict]:
    """Stream every feature into `out` as a GeoJSON FeatureCollection."""
    out.write('{"type":"FeatureCollection","features":[\n')
    offset = 0
    written = 0
    histogram: dict[str, int] = {}
    first = True
    while True:
        # NOTE: do NOT send `properties=` — this server drops the geometry when
        # a property subset is requested. We fetch full features and slim below.
        params = {
            "f": "json",
            "limit": PAGE_SIZE,
            "offset": offset,
        }
        resp = session.get(ITEMS_URL, params=params, timeout=120)
        resp.raise_for_status()
        data = resp.json()
        features = data.get("features", [])
        if not features:
            break
        for feat in features:
            props = feat.get("properties") or {}
            nutzart = props.get("nutzart")
            geom = feat.get("geometry")
            if geom is None or nutzart is None:
                continue
            nutzung = classify(nutzart, props.get("bez"))
            histogram[nutzung] = histogram.get(nutzung, 0) + 1
            slim = {"type": "Feature", "properties": {"nutzung": nutzung}, "geometry": geom}
            out.write(("" if first else ",\n") + json.dumps(slim, separators=(",", ":")))
            first = False
            written += 1
        offset += len(features)
        print(f"  fetched {offset:>7d} features…", file=sys.stderr)
        if len(features) < PAGE_SIZE:
            break
        time.sleep(0.2)  # be polite
    out.write("\n]}\n")
    return written, histogram


def main() -> None:
    session = make_session()
    print(f"Fetching {COLLECTION} from {BASE} …", file=sys.stderr)
    with open(OUTPUT, "w", encoding="utf-8") as out:
        written, histogram = fetch_all(session, out)
    print(f"\nWrote {written} features to {OUTPUT}", file=sys.stderr)
    print("\nnutzart histogram (keep colors.json landuseMapping in sync):", file=sys.stderr)
    for name, count in sorted(histogram.items(), key=lambda kv: -kv[1]):
        print(f"  {count:>8d}  {name}", file=sys.stderr)


if __name__ == "__main__":
    main()
