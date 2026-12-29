# /// script
# dependencies = ["fonttools", "brotli"]
# ///
"""Build the Archivo font files from the Google Fonts variable font (OFL).

Usage: uv run scripts/build_archivo_font.py /path/to/Archivo[wdth,wght].ttf
  (download: https://github.com/google/fonts/raw/main/ofl/archivo/Archivo%5Bwdth%2Cwght%5D.ttf)

Writes
  src/assets/fonts/archivo-variable.woff2    UI (variable wght 400–900, wdth 100–125, Latin subset)
  src/assets/postcard-font-archivo.txt      @font-face "Archivo ExtraBold" (base64 woff2) for SVG/PNG exports
  src/assets/fonts/ArchivoExtraBold.ttf     static ExtraBold for the PDF export (jsPDF needs TTF)
  src/assets/fonts/archivo-black.woff2      static Black for the printed book (variable fonts end up as Type 3 in PDFs)
"""
import base64
import io
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
LATIN = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD"


def reload(font):
    buf = io.BytesIO()
    font.save(buf)
    buf.seek(0)
    return TTFont(buf)


def subset_font(font, flavor=None):
    font = reload(font)  # instancer output is lazily loaded; the subsetter needs real tables
    opts = subset.Options()
    opts.flavor = flavor
    opts.layout_features = ["*"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    s = subset.Subsetter(opts)
    s.populate(unicodes=subset.parse_unicodes(LATIN))
    s.subset(font)
    return font


def main(src):
    var = TTFont(src)
    ui = instancer.instantiateVariableFont(TTFont(src), {"wght": (400, 900), "wdth": (100, 125)})
    subset_font(ui, "woff2").save(ROOT / "src" / "assets" / "fonts" / "archivo-variable.woff2")

    static = instancer.instantiateVariableFont(var, {"wght": 800, "wdth": 100})
    static = subset_font(static)
    ttf = ROOT / "src" / "assets" / "fonts" / "ArchivoExtraBold.ttf"
    static.save(ttf)
    static.flavor = "woff2"
    buf = io.BytesIO()
    static.save(buf)
    b64 = base64.b64encode(buf.getvalue()).decode()
    (ROOT / "src" / "assets" / "postcard-font-archivo.txt").write_text(
        '@font-face{font-family:"Archivo ExtraBold";font-style:normal;font-weight:400;'
        f"src:url(data:font/woff2;base64,{b64}) format(\"woff2\");}}\n"
    )
    black = instancer.instantiateVariableFont(TTFont(src), {"wght": 900, "wdth": 100})
    subset_font(black, "woff2").save(ROOT / "src" / "assets" / "fonts" / "archivo-black.woff2")
    for p in [ROOT / "src/assets/fonts/archivo-variable.woff2", ttf, ROOT / "src/assets/postcard-font-archivo.txt"]:
        print(p.relative_to(ROOT), p.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main(sys.argv[1])
