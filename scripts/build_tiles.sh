#!/usr/bin/env bash
#
# Build the land-use vector tiles for Quartiersfarben Hamburg.
#
# Input : landuse.geojson (produced by `uv run etl.py`)
# Output: static/tiles/{z}/{x}/{y}.pbf  (layer name: landuse-data)
#
# Uses GDAL's MVT driver (ogr2ogr) instead of tippecanoe, so no extra tooling
# is required. GDAL emits gzip-compressed .pbf; since the app serves tiles as
# plain static files (no Content-Encoding), we decompress them to raw MVT.
#
# Usage: scripts/build_tiles.sh [landuse.geojson]
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
IN="${1:-$ROOT/landuse.geojson}"
OUT="$ROOT/static/tiles"
MINZOOM="${MINZOOM:-10}"
MAXZOOM="${MAXZOOM:-14}"

[ -f "$IN" ] || { echo "Input '$IN' not found — run 'uv run etl.py' first." >&2; exit 1; }
command -v ogr2ogr >/dev/null 2>&1 || { echo "ogr2ogr (GDAL) not found on PATH." >&2; exit 1; }

rm -rf "$OUT"
echo "Building vector tiles z${MINZOOM}–z${MAXZOOM} from $IN …"
ogr2ogr -f MVT "$OUT" "$IN" \
  -dsco "MINZOOM=${MINZOOM}" -dsco "MAXZOOM=${MAXZOOM}" \
  -dsco MAX_SIZE=2000000 -dsco MAX_FEATURES=500000 \
  -nln landuse-data

echo "Decompressing tiles to raw MVT …"
python3 - "$OUT" <<'PY'
import gzip, os, sys
root = sys.argv[1]
n = 0
for dirpath, _, files in os.walk(root):
    for fn in files:
        if not fn.endswith(".pbf"):
            continue
        p = os.path.join(dirpath, fn)
        with open(p, "rb") as fh:
            data = fh.read()
        if data[:2] == b"\x1f\x8b":
            with open(p, "wb") as fh:
                fh.write(gzip.decompress(data))
            n += 1
print(f"  decompressed {n} tiles")
PY

echo "Done → $OUT"
