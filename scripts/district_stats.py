# /// script
# requires-python = ">=3.11"
# dependencies = [
#     "geopandas>=1.0",
#     "pyogrio>=0.9",
#     "requests>=2.32",
# ]
# ///
"""
Land-use shares per Stadtteil (104), Bezirk (7) and for all of Hamburg (M5 "districts").

The live analysis in the browser only sees what is rendered on screen, so it can't handle
large areas. This script does the same sum offline, once per data update (CI, after the
tiles): ALKIS parcels (landuse.geojson from etl.py) intersected with the district polygons
from the Urban Data Platform (verwaltungsgrenzen), area per category.

Same rules as src/assets/scripts/getLanduseSizes.js: `nutzung` → category via
src/lib/colors.json `landuseMapping`, unmapped classes are left out, p = share of the
mapped area in %. Areas are computed in ETRS89 / UTM 32N (EPSG:25832).

Street space (M4 theme "street"): if street.geojson (scripts/etl_street.py) is there, the same
sum is done for it (categories from src/lib/themes/street.json) and stored as `street`
({m2, sizes}, m2 = mapped street area) next to `sizes`. Without it, the `street` values of
the existing districts.json are kept, so the daily land-use run doesn't drop them.

Output: static/districts.json
  {
    "updated": "YYYY-MM-DD",
    "source": "...",
    "hamburg": { "m2": ..., "sizes": { "<category>": { "m": ..., "p": ... } } },
    "bezirke":    FeatureCollection, properties: id, name, m2, sizes, street
    "stadtteile": FeatureCollection, properties: id, name, bezirk, bezirkName, m2, sizes, street
  }
Geometries are simplified (~5 m) for outlines, selection and the postcard; WGS84, 5 decimals.

Run:  uv run etl.py && uv run scripts/district_stats.py
"""

import datetime as dt
import json
import pathlib
import sys
import time

import geopandas as gpd
import pandas as pd
import requests
from shapely.geometry import mapping

ROOT = pathlib.Path(__file__).resolve().parent.parent
LANDUSE = ROOT / "landuse.geojson"
COLORS = ROOT / "src/lib/colors.json"
STREET = ROOT / "street.geojson"
STREET_THEME = ROOT / "src/lib/themes/street.json"
OUT = ROOT / "static/districts.json"

API = "https://api.hamburg.de/datasets/v1/verwaltungsgrenzen/collections/{}/items"
METRIC = "EPSG:25832"
SIMPLIFY_M = 5


def fetch(collection: str) -> gpd.GeoDataFrame:
    r = requests.get(API.format(collection), params={"f": "json", "limit": 500}, timeout=120,
                     headers={"User-Agent": "viddelfarven-hamburg-etl"})
    r.raise_for_status()
    return gpd.GeoDataFrame.from_features(r.json()["features"], crs="EPSG:4326")


def round_coords(geom: dict, nd: int = 5) -> dict:
    def r(c):
        if isinstance(c[0], (int, float)):
            return [round(c[0], nd), round(c[1], nd)]
        return [r(x) for x in c]
    return {"type": geom["type"], "coordinates": r(geom["coordinates"])}


def sizes_dict(row: pd.Series, cats: list[str]) -> dict:
    total = float(sum(row.get(c, 0.0) for c in cats))
    out = {}
    for c in cats:
        m = float(row.get(c, 0.0))
        if m > 0:
            out[c] = {"m": round(m), "p": round(m / total * 100, 3) if total else 0}
    return out


def areas_per_stadtteil(parts: gpd.GeoDataFrame, st: gpd.GeoDataFrame, t0: float) -> pd.DataFrame:
    """Area per (Stadtteil, category): `parts` has a `category` column, both in METRIC."""
    # Most parts lie inside one Stadtteil: assign those directly, intersect only the rest.
    within = gpd.sjoin(parts, st[["stadtteil_schluessel", "geometry"]], predicate="within", how="inner")
    inside = within[["category", "stadtteil_schluessel"]].assign(area=within.geometry.area)
    rest = parts.loc[~parts.index.isin(within.index)]
    cut = gpd.overlay(rest, st[["stadtteil_schluessel", "geometry"]], how="intersection", keep_geom_type=True)
    cut_areas = cut[["category", "stadtteil_schluessel"]].assign(area=cut.geometry.area)
    print(f"  {len(inside)} inside one Stadtteil, {len(rest)} cut into {len(cut)} pieces "
          f"({time.time() - t0:.0f} s)", file=sys.stderr)
    areas = pd.concat([inside, cut_areas])
    return areas.pivot_table(index="stadtteil_schluessel", columns="category", values="area",
                             aggfunc="sum", fill_value=0.0)


def street_dict(row: pd.Series, cats: list[str]) -> dict:
    return {"m2": round(float(sum(row.get(c, 0.0) for c in cats))), "sizes": sizes_dict(row, cats)}


def feature(geom, props: dict) -> dict:
    return {"type": "Feature", "properties": props, "geometry": round_coords(mapping(geom))}


def main() -> None:
    t0 = time.time()
    colors = json.loads(COLORS.read_text())
    mapping_ = colors["landuseMapping"]
    cats = list(colors["categories"].keys())

    print("Reading parcels …", file=sys.stderr)
    parcels = gpd.read_file(LANDUSE, engine="pyogrio", columns=["nutzung"])
    parcels["category"] = parcels["nutzung"].map(mapping_)
    unmapped = parcels["category"].isna()
    if unmapped.any():
        print(f"  {unmapped.sum()} parcels with unmapped classes left out: "
              f"{sorted(parcels.loc[unmapped, 'nutzung'].unique())}", file=sys.stderr)
    parcels = parcels.loc[~unmapped, ["category", "geometry"]].to_crs(METRIC)
    parcels["geometry"] = parcels.geometry.make_valid()
    print(f"  {len(parcels)} parcels ({time.time() - t0:.0f} s)", file=sys.stderr)

    print("Fetching districts …", file=sys.stderr)
    st = fetch("stadtteile").to_crs(METRIC)
    bz = fetch("bezirke").to_crs(METRIC)
    st["geometry"] = st.geometry.make_valid()

    print("Intersecting parcels × Stadtteile …", file=sys.stderr)
    table = areas_per_stadtteil(parcels, st, t0)

    # Street space (M4): own categories, kept under a prefix so they can't clash with land use
    scats = list(json.loads(STREET_THEME.read_text())["categories"].keys())
    old_street = {}
    if STREET.exists():
        print("Intersecting street space × Stadtteile …", file=sys.stderr)
        street = gpd.read_file(STREET, engine="pyogrio", columns=["kat"]).rename(columns={"kat": "category"})
        street = street.loc[street["category"].isin(scats)].to_crs(METRIC)
        street["geometry"] = street.geometry.make_valid()
        stable = areas_per_stadtteil(street, st, t0).add_prefix("s_")
        table = table.join(stable, how="outer")
    elif OUT.exists():
        print(f"No {STREET.name}: keeping the street shares of the existing {OUT.name}", file=sys.stderr)
        prev = json.loads(OUT.read_text())
        for kind in ("stadtteile", "bezirke"):
            for f in prev[kind]["features"]:
                if "street" in f["properties"]:
                    old_street[(kind, f["properties"]["id"])] = f["properties"]["street"]
        if "street" in prev["hamburg"]:
            old_street["hamburg"] = prev["hamburg"]["street"]
    has_street = STREET.exists()
    s_cats = [f"s_{c}" for c in scats]

    def street_of(kind: str, key: str, row: pd.Series) -> dict:
        if has_street:
            r = pd.Series({c: row.get(f"s_{c}", 0.0) for c in scats})
            return {"street": street_dict(r, scats)}
        old = old_street.get((kind, key))
        return {"street": old} if old else {}

    st = st.set_index("stadtteil_schluessel").join(table).fillna(0.0)
    st["m2"] = st.geometry.area
    st_wgs = st.copy()
    st_wgs["geometry"] = st.geometry.simplify(SIMPLIFY_M, preserve_topology=True)
    st_wgs = st_wgs.to_crs("EPSG:4326")

    stadtteile = []
    for key, row in st_wgs.sort_values("stadtteil_name").iterrows():
        mapped = sum(row.get(c, 0.0) for c in cats)
        stadtteile.append(feature(row.geometry, {
            "id": key,
            "name": row["stadtteil_name"],
            "bezirk": str(row["bezirk"]),
            "bezirkName": row["bezirk_name"],
            "m2": round(row["m2"]),
            "coverage": round(mapped / row["m2"], 4) if row["m2"] else 0,
            "sizes": sizes_dict(row, cats),
            **street_of("stadtteile", key, row),
        }))

    # Bezirke = sum of their Stadtteile (they partition the Bezirke).
    by_bz = st.groupby(st["bezirk"].astype(str))[[c for c in cats + s_cats if c in st.columns]].sum()
    bz = bz.assign(bezirk=bz["bezirk"].astype(str)).set_index("bezirk").join(by_bz).fillna(0.0)
    bz["m2"] = bz.geometry.area
    bz_wgs = bz.copy()
    bz_wgs["geometry"] = bz.geometry.simplify(SIMPLIFY_M, preserve_topology=True)
    bz_wgs = bz_wgs.to_crs("EPSG:4326")
    bezirke = [
        feature(row.geometry, {"id": key, "name": row["bezirk_name"], "m2": round(row["m2"]),
                               "sizes": sizes_dict(row, cats), **street_of("bezirke", key, row)})
        for key, row in bz_wgs.sort_index().iterrows()
    ]

    total = st[[c for c in cats + s_cats if c in st.columns]].sum()
    hamburg = {"m2": round(float(st["m2"].sum())), "sizes": sizes_dict(total, cats)}
    if has_street:
        hamburg["street"] = street_dict(pd.Series({c: total.get(f"s_{c}", 0.0) for c in scats}), scats)
    elif "hamburg" in old_street:
        hamburg["street"] = old_street["hamburg"]
    out = {
        "updated": dt.date.today().isoformat(),
        "source": "ALKIS tatsächliche Nutzung (alkis_vereinfacht/NutzungFlurstueck) × "
                  "verwaltungsgrenzen (stadtteile, bezirke); street: Feinkartierung Straße "
                  "(feinkartierung_strasse/strassenflaechen), Urban Data Platform Hamburg, LGV, dl-de/by-2-0",
        "hamburg": hamburg,
        "bezirke": {"type": "FeatureCollection", "features": bezirke},
        "stadtteile": {"type": "FeatureCollection", "features": stadtteile},
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))

    low = [f["properties"] for f in stadtteile if f["properties"]["coverage"] < 0.95]
    print(f"\nWrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1024:.0f} KB, {time.time() - t0:.0f} s)",
          file=sys.stderr)
    for p in low:
        print(f"  note: {p['name']}: parcels cover only {p['coverage']:.0%} of the area", file=sys.stderr)


if __name__ == "__main__":
    main()
