# /// script
# requires-python = ">=3.11"
# dependencies = [
#     "geopandas>=1.0",
#     "pyogrio>=0.9",
#     "requests>=2.32",
# ]
# ///
"""
Viddelfarven Hamburg: street-space ETL (M4 theme "Wem gehört die Straße?").

Fetches the "Feinkartierung Straße" (LGV) from the Urban Data Platform: every surface in the
street space of Hamburg's public streets with its use (Fahrbahn, Gehweg, Radweg, Parkplätze …).
The ~1.1 million surfaces are mapped to the theme's categories (src/lib/themes/street.json
`mapping`) and merged per category within 200 m grid cells, so the tiles stay small and the
browser analysis (same as land use: area inside the circle) stays fast.

Dataset:  feinkartierung_strasse / collection strassenflaechen
Field:    `nutzung` → category key, written as property `kat`
Output:   street.geojson (WGS84), then scripts/build_tiles.sh street.geojson street

Run:      uv run scripts/etl_street.py
"""

import json
import pathlib
import sys
import time

import geopandas as gpd
import pandas as pd
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

ROOT = pathlib.Path(__file__).resolve().parent.parent
THEME = ROOT / "src/lib/themes/street.json"
OUTPUT = ROOT / "street.geojson"
ITEMS_URL = "https://api.hamburg.de/datasets/v1/feinkartierung_strasse/collections/strassenflaechen/items"
PAGE_SIZE = 10000
# grid for merging, in degrees (≈ 200 m × 200 m at 53.5° N)
CELL_LNG, CELL_LAT = 0.003, 0.0018
METRIC = "EPSG:25832"


def make_session() -> requests.Session:
    s = requests.Session()
    retry = Retry(total=6, backoff_factor=1.5, status_forcelist=(429, 500, 502, 503, 504), allowed_methods=("GET",))
    s.mount("https://", HTTPAdapter(max_retries=retry))
    s.headers.update({"User-Agent": "viddelfarven-hamburg-etl"})
    return s


def main() -> None:
    theme = json.loads(THEME.read_text())
    mapping = theme["mapping"]  # nutzung → category key, or null = leave out (e.g. water)
    session = make_session()
    frames = []
    unmapped: dict[str, int] = {}
    stand_max = ""
    offset = 0
    t0 = time.time()
    while True:
        # NOTE: no `properties=` (the UDP server drops the geometry then)
        r = session.get(ITEMS_URL, params={"f": "json", "limit": PAGE_SIZE, "offset": offset}, timeout=180)
        r.raise_for_status()
        feats = r.json().get("features", [])
        if not feats:
            break
        rows = []
        for f in feats:
            p = f.get("properties") or {}
            n = p.get("nutzung") or ""
            if n not in mapping:
                unmapped[n] = unmapped.get(n, 0) + 1
                continue
            if mapping[n] is None or not f.get("geometry"):
                continue
            rows.append({"type": "Feature", "properties": {"kat": mapping[n]}, "geometry": f["geometry"]})
            stand_max = max(stand_max, str(p.get("stand") or ""))
        if rows:
            frames.append(gpd.GeoDataFrame.from_features(rows, crs="EPSG:4326"))
        offset += len(feats)
        print(f"  {offset:>8d} surfaces ({time.time() - t0:.0f} s)", file=sys.stderr)
        if len(feats) < PAGE_SIZE:
            break
        time.sleep(0.2)

    if unmapped:
        print(f"Unmapped `nutzung` values (left out, add them to {THEME.name}): {unmapped}", file=sys.stderr)

    gdf = pd.concat(frames, ignore_index=True)
    gdf["geometry"] = gdf.geometry.make_valid()
    gdf = gdf[gdf.geometry.geom_type.isin(["Polygon", "MultiPolygon", "GeometryCollection"])]
    c = gdf.geometry.representative_point()
    gdf["cell"] = (c.x // CELL_LNG).astype(int).astype(str) + "_" + (c.y // CELL_LAT).astype(int).astype(str)
    print(f"Merging {len(gdf)} surfaces per category and 200 m cell …", file=sys.stderr)
    merged = gdf.dissolve(by=["cell", "kat"], as_index=False)[["kat", "geometry"]]
    merged = merged.explode(index_parts=False)
    merged = merged[merged.geometry.geom_type == "Polygon"]
    # ~0.2 m simplification: invisible at z16, but drops many redundant vertices
    merged["geometry"] = merged.to_crs(METRIC).geometry.simplify(0.2).to_crs("EPSG:4326")
    merged = merged[~merged.geometry.is_empty]
    print(f"  → {len(merged)} polygons ({time.time() - t0:.0f} s)", file=sys.stderr)

    areas = merged.to_crs(METRIC).geometry.area.groupby(merged["kat"]).sum()
    print("Area per category (km²):", (areas / 1e6).round(2).to_dict(), file=sys.stderr)
    merged.to_file(OUTPUT, driver="GeoJSON", engine="pyogrio", COORDINATE_PRECISION=7)
    print(f"Wrote {OUTPUT.name} (newest object: {stand_max})", file=sys.stderr)


if __name__ == "__main__":
    main()
