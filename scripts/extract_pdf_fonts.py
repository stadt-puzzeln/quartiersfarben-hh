# /// script
# dependencies = ["fonttools", "brotli"]
# ///
"""Convert the postcard's embedded web fonts (base64 woff/woff2 in src/assets/*.txt)
into plain TTF files for jsPDF (PDF export needs TTF; it can't read woff/woff2).

Usage: uv run scripts/extract_pdf_fonts.py
Writes src/assets/fonts/*.ttf. Re-run whenever the embedded font CSS changes.
"""
import base64
import io
import re
from pathlib import Path

from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "assets" / "fonts"
SOURCES = [
    ROOT / "src" / "assets" / "postcard-back-font-fira-mono.txt",
    ROOT / "src" / "assets" / "postcard-back-plex-sans-only.css.txt",
]
FACE_RE = re.compile(
    r'@font-face\s*{[^}]*?font-family:\s*"([^"]+)"[^}]*?url\(data:[^;]+;base64,([A-Za-z0-9+/=]+)\)',
    re.S,
)
CHECK = "äöüÄÖÜß–—„“”€%"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for src in SOURCES:
        for family, b64 in FACE_RE.findall(src.read_text()):
            font = TTFont(io.BytesIO(base64.b64decode(b64)))
            font.flavor = None
            name = family.replace(" ", "") + ".ttf"
            font.save(OUT / name)
            cmap = font.getBestCmap()
            missing = [c for c in CHECK if ord(c) not in cmap]
            print(f"{name}: {len(cmap)} glyphs, {(OUT / name).stat().st_size // 1024} KB,"
                  f" missing: {''.join(missing) or 'none'}")


if __name__ == "__main__":
    main()
