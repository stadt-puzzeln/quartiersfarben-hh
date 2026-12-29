# /// script
# dependencies = ["playwright", "pypdf"]
# ///
"""The book (/buch) as PDF files: `innenteil.pdf` and `umschlag.pdf` for the print shop
(softcover, with bleed and TrimBox/BleedBox) and `buch.pdf` (single A5 pages to read).

    node_modules/.bin/vite preview --port 5199 --strictPort &   # after npm run build
    uv run scripts/book_pdf.py [--hash '#s=bz:2&l=info'] [--spine 8.4] [--out book-print]

--hash: the options of a book, copied from its link ("Link zu diesem Buch kopieren").
Uses the print function of the page itself, so the files match what the browser prints.
Checks page sizes, page count (multiple of 4), embedded fonts, image resolution and that the
page numbers in the contents are right. Needs poppler and a Playwright Chromium.
"""
import argparse
import glob
import os
import re
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright
from pypdf import PdfReader, PdfWriter
from pypdf.generic import RectangleObject

PT_PER_MM = 72 / 25.4
BLEED_MM = 3  # printExport.bleedMm in src/lib/settings.js
PAGE_MM = (148, 210)  # bookPrint
MIN_PPI = 250
PARTS = {"inside": ("Innenteil", "innenteil.pdf"), "cover": ("Umschlag", "umschlag.pdf"), "all": ("Ganzes Buch", "buch.pdf")}


def chromium_path():
    if os.environ.get("PW_CHROMIUM"):
        return os.environ["PW_CHROMIUM"]
    found = glob.glob(os.path.expanduser("~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome"))
    return max(found, key=lambda p: int(re.search(r"chromium-(\d+)", p)[1])) if found else None


def set_boxes(path, bleed_mm):
    """Tells the print shop where to cut: TrimBox inside the bleed (browsers can't write it)."""
    writer = PdfWriter(clone_from=path)
    for page in writer.pages:
        w, h = float(page.mediabox.width), float(page.mediabox.height)
        b = bleed_mm * PT_PER_MM
        # the browser rounds the sheet by up to 0.2 mm; the pages are laid out from the top left
        right = w - b if w > 2 * PAGE_MM[0] * PT_PER_MM else b + PAGE_MM[0] * PT_PER_MM
        page.bleedbox = RectangleObject((0, 0, w, h))
        page.trimbox = RectangleObject((b, max(0, h - b - PAGE_MM[1] * PT_PER_MM), min(w, right), h - b))
    writer.write(path)


def run(*cmd):
    return subprocess.run(cmd, capture_output=True, text=True, check=True).stdout


def check(part, path, contents, failures):
    reader = PdfReader(path)
    sizes = {(round(float(p.mediabox.width) / PT_PER_MM, 1), round(float(p.mediabox.height) / PT_PER_MM, 1)) for p in reader.pages}
    n = len(reader.pages)
    fonts = run("pdffonts", str(path)).splitlines()[2:]
    not_embedded = [f for f in fonts if " yes " not in f]
    rows = [r.split() for r in run("pdfimages", "-list", str(path)).splitlines()[2:]]
    ppi = [int(r[12]) for r in rows if r[2] == "image"]
    print(f"{path}: {n} page(s), {sorted(sizes)} mm, {len(fonts)} fonts, {len(ppi)} images"
          f"{f' (min. {min(ppi)} ppi)' if ppi else ''}, {path.stat().st_size / 1e6:.1f} MB")
    bleed = 0 if part == "all" else 2 * BLEED_MM
    if len(sizes) != 1:
        failures.append(f"{path.name}: mixed page sizes {sizes}")
    w, h = next(iter(sizes))
    if abs(h - PAGE_MM[1] - bleed) > 0.3 or (part != "cover" and abs(w - PAGE_MM[0] - bleed) > 0.3):
        failures.append(f"{path.name}: unexpected page size {w} × {h} mm")
    if part == "cover" and (n != 1 or w <= 2 * PAGE_MM[0] + bleed):
        failures.append(f"{path.name}: expected one sheet with a spine")
    if part == "all" and n % 2:
        failures.append(f"{path.name}: odd number of pages ({n})")
    if part == "inside" and n % 4:
        failures.append(f"{path.name}: {n} pages is not a multiple of 4")
    if not_embedded:
        failures.append(f"{path.name}: fonts not embedded: {not_embedded}")
    if ppi and min(ppi) < MIN_PPI:
        failures.append(f"{path.name}: image with only {min(ppi)} ppi")
    if part != "cover":
        squash = lambda s: re.sub(r"\s+", "", s)
        texts = [squash(t) for t in run("pdftotext", "-layout", str(path), "-").split("\f")]
        wrong = [f"{name} → {no}" for name, no in contents if squash(name) not in texts[no - 1]]
        print(f"  contents: {len(contents) - len(wrong)} of {len(contents)} page numbers right")
        if wrong or not contents:
            failures.append(f"{path.name}: contents point to the wrong page: {wrong[:5]}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://localhost:5199/buch")
    ap.add_argument("--hash", default="")
    ap.add_argument("--spine", type=float, help="spine width in mm (default: the page's estimate)")
    ap.add_argument("--out", default="book-print")
    args = ap.parse_args()
    out = Path(args.out)
    out.mkdir(exist_ok=True)
    failures = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=chromium_path())
        page = browser.new_page(viewport={"width": 1600, "height": 1000})
        page.on("pageerror", lambda e: failures.append(f"page error: {e}"))
        page.add_init_script("window.print = () => { window.__printed = true; }")
        page.goto(args.url + ("#" + args.hash.lstrip("#") if args.hash else ""))
        page.get_by_role("button", name=re.compile("Anpassen|Customise")).click()
        for part, (label, filename) in PARTS.items():
            page.evaluate("window.__printed = false")
            pills = page.locator(".panel .print [role=radio]")
            pills.nth(["all", "inside", "cover"].index(part)).click()
            if part == "cover" and args.spine:
                page.locator(".panel .print input[type=number]").fill(str(args.spine))
            page.locator(".panel .print + button").click()
            page.wait_for_function("window.__printed || document.querySelector('.panel .err')", timeout=600_000)
            if not page.evaluate("window.__printed"):
                sys.exit(f"{label}: " + page.locator(".panel .err").inner_text())
            contents = page.evaluate(
                """[...document.querySelectorAll('.book-print .toc button:not(.bz)')].map((b) =>
                     [b.children[0].textContent, Number(b.children[1].textContent)])""")
            target = out / filename
            page.pdf(path=str(target), prefer_css_page_size=True, print_background=True)
            set_boxes(target, 0 if part == "all" else BLEED_MM)
            check(part, target, contents, failures)
        browser.close()
    if failures:
        print("FAILURES:", *failures, sep="\n  ")
        sys.exit(1)
    print(f"ok — files in {out}/")


if __name__ == "__main__":
    main()
