# /// script
# dependencies = ["shapely"]
# ///
"""Real data for mockup N (M4 themes): street space, gastro, animals, street trees around a
few places. Writes mockups/assets/m4-themes.js. Mockup only; the app will precompute properly.

usage: uv run mockups/tools/m4_data.py <verbreitung_tiere zip>
  (zip from the Transparenzportal: verbreitung_tiere_json_*.zip; the live WFS/OGC API was down)
"""
import warnings; warnings.filterwarnings("ignore", category=DeprecationWarning)
import json, math, sys, time, urllib.parse, urllib.request, zipfile, collections
from shapely.geometry import Point, shape
from shapely.ops import transform

R = 500  # m
PLACES = [
    ("ottensen", "Ottensen", 53.5547, 9.9268),
    ("wilhelmsburg", "Wilhelmsburg", 53.4993, 10.0069),
    ("volksdorf", "Volksdorf", 53.6497, 10.1606),
]
UDP = "https://api.hamburg.de/datasets/v1/"
UA = {"User-Agent": "viddelfarven-mockup/0.1"}


def get(url, data=None):
    for i in range(3):
        try:
            req = urllib.request.Request(url, data=data, headers=UA)
            with urllib.request.urlopen(req, timeout=300) as r:
                return json.load(r)
        except Exception as e:
            print("  retry", i, e, file=sys.stderr)
            time.sleep(5 * (i + 1))
    raise RuntimeError(url)


def local(lat0, lng0):
    kx = 111320 * math.cos(math.radians(lat0))
    return lambda x, y, z=None: ((x - lng0) * kx, (y - lat0) * 110540)


def bbox(lat, lng, r=R * 1.05):
    dy, dx = r / 110540, r / (111320 * math.cos(math.radians(lat)))
    return f"{lng - dx},{lat - dy},{lng + dx},{lat + dy}"


def items(ds, coll, bb):
    url = UDP + f"{ds}/collections/{coll}/items?f=json&limit=10000&bbox={bb}"
    out = []
    while url:
        d = get(url)
        out += d["features"]
        url = next((l["href"] for l in d.get("links", []) if l["rel"] == "next"), None)
    return out


# --- street space ------------------------------------------------------------------------
STREET = {
    "Fahrbahn": "car", "Überfahrt": "car",
    "Parkplätze Kfz": "parking",
    "Gehweg": "walk", "Fußgängerzone": "walk", "Treppe": "walk",
    "Radweg": "bike", "Radfahrstreifen": "bike", "Parkplätze Radverkehr": "bike", "Schutzstreifen": "bike",
    "gemeinsamer Geh- und Radweg": "shared", "Verkehrsberuhigter Bereich": "shared", "Mischverkehrsfläche": "shared",
    "Haltestelle": "transit", "Bussonderstreifen": "transit", "Gleiskörper": "transit", "Busbuchten": "transit",
    "Fahrgastunterstand": "transit", "Wasserfläche": None,
    "Grünfläche": "green",
}


def street(lat, lng):
    proj = local(lat, lng)
    circle = Point(0, 0).buffer(R, 64)
    acc = collections.Counter()
    unknown = collections.Counter()
    for f in items("feinkartierung_strasse", "strassenflaechen", bbox(lat, lng)):
        g = transform(proj, shape(f["geometry"]))
        if not g.is_valid:
            g = g.buffer(0)
        a = g.intersection(circle).area
        if a <= 0:
            continue
        n = f["properties"].get("nutzung") or ""
        k = STREET.get(n, "other")
        if k is None:
            continue
        if k == "other":
            unknown[n] += a
        acc[k] += a
    print("  street other:", [(k, round(v)) for k, v in unknown.most_common(8)], file=sys.stderr)
    return {k: round(v) for k, v in acc.items()}


# --- gastro (OpenStreetMap) ----------------------------------------------------------------
GASTRO = [("cafe", 'amenity="cafe"'), ("restaurant", 'amenity="restaurant"'), ("fastfood", 'amenity="fast_food"'),
          ("bar", 'amenity~"^(bar|pub|biergarten)$"'), ("bakery", 'shop~"^(bakery|pastry)$"'), ("kiosk", 'shop="kiosk"'),
          ("icecream", 'amenity="ice_cream"')]


OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter",
            "https://maps.mail.ru/osm/tools/overpass/api/interpreter"]


def gastro(lat, lng):
    q = "[out:json][timeout:120];" + "".join(f"nwr[{t}](around:{R},{lat},{lng});out count;" for _, t in GASTRO)
    body = urllib.parse.urlencode({"data": q}).encode()
    for ep in OVERPASS:
        try:
            d = get(ep, body)
            break
        except RuntimeError:
            continue
    return {k: int(e["tags"]["total"]) for (k, _), e in zip(GASTRO, d["elements"])}


# --- animals (Artenkataster, 2 x 2 km grid) ----------------------------------------------------
GROUP = {
    "Vögel": "birds", "Säugetiere": "mammals", "Fledermäuse": "mammals",
    "Tagfalter": "butterflies", "Nachtfalter": "butterflies", "Käfer": "beetles", "Libellen": "dragonflies",
    "Amphibien": "amphibians", "Reptilien": "amphibians", "Fische": "fish", "Rundmäuler": "fish",
    "Weichtiere": "snails", "Heuschrecken": "insects", "Wanzen": "insects", "Hautflügler": "insects",
    "Zweiflügler": "insects", "Köcherfliegen": "insects", "Spinnentiere": "insects",
}
# well-known neighbours, in order of preference for the card
FAMOUS = ["Westigel", "Eichhörnchen", "Rotfuchs", "Feldhase", "Eisvogel", "Seeadler", "Uhu", "Wanderfalke", "Mauersegler",
          "Haussperling", "Laubfrosch", "Kammmolch", "Moorfrosch", "Grasfrosch", "Erdkröte", "Ringelnatter", "Zauneidechse",
          "Großer Abendsegler", "Zwergfledermaus", "Wasserfledermaus", "Biber", "Fischotter", "Seehund", "Schweinswal", "Stint",
          "Lachs", "Tagpfauenauge", "Admiral", "Zitronenfalter", "Hirschkäfer", "Große Königslibelle", "Gebänderte Prachtlibelle"]
RED = {"vom Aussterben bedroht", "stark gefährdet", "gefährdet", "extrem selten", "ausgestorben oder verschollen"}


def animals(zpath):
    z = zipfile.ZipFile(zpath)
    name = next(n for n in z.namelist() if n.endswith("verbreitung_tiere_EPSG_4326.json"))
    fs = json.load(z.open(name))["features"]
    cells = collections.defaultdict(list)
    geoms = {}
    for f in fs:
        k = json.dumps(f["geometry"]["coordinates"])
        cells[k].append(f["properties"])
        geoms[k] = shape(f["geometry"])

    def at(lat, lng):
        p = Point(lng, lat)
        k = next(k for k, g in geoms.items() if g.contains(p))
        sp = {s["deutscher_artname"]: s for s in cells[k]}.values()
        groups = collections.Counter(GROUP.get(s["tierartengruppe"], "insects") for s in sp)
        names = {s["deutscher_artname"] for s in sp}
        hl = [n for n in FAMOUS if n in names][:3]
        red = sorted(s["deutscher_artname"] for s in sp if s.get("rote_liste_hh") in RED)
        recent = sum(1 for s in sp if (s.get("nachweis_zuletzt_im_jahr") or 0) >= 2015)
        b = geoms[k].bounds
        return {"n": len(names), "recent": recent, "groups": dict(groups), "highlights": hl,
                "redlist": len(red), "redlistExamples": red[:4], "cell": [round(v, 4) for v in b]}
    return at


# --- street trees ----------------------------------------------------------------------------
def trees(lat, lng):
    proj = local(lat, lng)
    ts = []
    for f in items("strassenbaumkataster", "strassenbaumkataster_hh", bbox(lat, lng)):
        g = f["geometry"]
        c = g["coordinates"][0] if g["type"] == "MultiPoint" else g["coordinates"]
        x, y = proj(*c)
        if math.hypot(x, y) <= R:
            ts.append(f["properties"])
    gen = collections.Counter((t.get("gattung_deutsch") or "unbekannt") for t in ts)
    yr = lambda t: int(t["pflanzjahr"]) if str(t.get("pflanzjahr") or "").isdigit() and int(t["pflanzjahr"]) > 1700 else 9999
    oldest = min(ts, key=yr)
    big = max(ts, key=lambda t: int(t.get("stammumfang") or 0))
    pick = lambda t: {"art": t.get("art_deutsch"), "jahr": t.get("pflanzjahr"), "umfang": t.get("stammumfang"), "strasse": t.get("strasse")}
    return {"n": len(ts), "genera": dict(gen.most_common()), "oldest": pick(oldest), "biggest": pick(big)}


def main():
    animal_at = animals(sys.argv[1])
    out = []
    for key, name, lat, lng in PLACES:
        print(name, file=sys.stderr)
        out.append({"key": key, "name": name, "lat": lat, "lng": lng, "r": R,
                    "street": street(lat, lng), "gastro": gastro(lat, lng),
                    "animals": animal_at(lat, lng), "trees": trees(lat, lng)})
    js = "// generated by mockups/tools/m4_data.py (mockup only)\nwindow.M4 = " + json.dumps(
        {"generated": time.strftime("%Y-%m-%d"), "places": out}, ensure_ascii=False) + ";\n"
    open("mockups/assets/m4-themes.js", "w").write(js)
    print(json.dumps(out, ensure_ascii=False, indent=1)[:4000], file=sys.stderr)


main()
