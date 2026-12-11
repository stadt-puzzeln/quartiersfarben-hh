# /// script
# requires-python = ">=3.10"
# dependencies = ["segno>=1.6"]
# ///
"""Generate the QR code printed on the postcard back (static/qr.svg).

Usage: uv run scripts/make_qr.py [URL]

Vector SVG without a quiet zone: the postcard leaves enough white space around
the code. Error correction M (15 %) is plenty for a clean print.
"""
import pathlib
import sys

import segno

URL = sys.argv[1] if len(sys.argv) > 1 else "https://quartiersfarben.stadtpuzzeln.de"
OUT = pathlib.Path(__file__).resolve().parent.parent / "static" / "qr.svg"

qr = segno.make(URL, error="m", micro=False)
qr.save(OUT, kind="svg", border=0, dark="#000", xmldecl=False, omitsize=True)
print(f"{OUT.name}: {URL} (version {qr.version}, {qr.symbol_size(border=0)[0]} modules)")
