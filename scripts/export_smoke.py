# /// script
# dependencies = ["playwright", "pillow"]
# ///
"""Smoke test for the postcard downloads (M2): drives the running app in headless
Chromium, clicks through format × sides × print options and checks the files.

    node_modules/.bin/vite preview --port 5199 --strictPort &   # after npm run build
    uv run scripts/export_smoke.py [--url http://localhost:5199/] [--out export-check]

Checks: PNG pixel size + dpi, PDF page sizes + embedded fonts (pdfinfo/pdffonts),
SVG size attributes and no <foreignObject>. Renders PDFs to PNG (pdftoppm) for a look.
Needs a Playwright Chromium (uses $PW_CHROMIUM or the newest one in ~/.cache/ms-playwright).
The MapLibre canvas rarely settles headless, so the back may use the pie fallback.
"""
import argparse
import glob
import os
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

MM_PER_PT = 25.4 / 72


def chromium_path():
    if os.environ.get("PW_CHROMIUM"):
        return os.environ["PW_CHROMIUM"]
    found = sorted(glob.glob(os.path.expanduser("~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome")))
    return found[-1] if found else None


def pdf_pages_mm(path):
    out = subprocess.run(["pdfinfo", "-f", "1", "-l", "9", str(path)], capture_output=True, text=True).stdout
    return [
        (round(float(w) * MM_PER_PT, 2), round(float(h) * MM_PER_PT, 2))
        for w, h in re.findall(r"Page\s+\d+ size:\s+([\d.]+) x ([\d.]+) pts", out)
    ]


def pdf_fonts(path):
    out = subprocess.run(["pdffonts", str(path)], capture_output=True, text=True).stdout
    # name column: "ABCDEF+FiraMono-Regular" for embedded subsets; skip the 14 unused base fonts
    rows = [line for line in out.splitlines()[2:] if line.strip()]
    return sorted({r[:37].strip().split("+")[-1] for r in rows if " yes " in r})


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://localhost:5199/")
    ap.add_argument("--hash", default="#16/53.5511/9.9937")
    ap.add_argument("--out", default="export-check")
    args = ap.parse_args()
    out = Path(args.out)
    out.mkdir(exist_ok=True)

    cases = [
        ("pdf", "both", False, False),
        ("pdf", "both", True, True),
        ("png", "front", False, False),
        ("png", "back", True, False),
        ("svg", "both", False, True),
    ]
    failures = []
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=chromium_path(),
            args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist"],
        )
        page = browser.new_page(viewport={"width": 1600, "height": 1000}, accept_downloads=True)
        logs = []
        page.on("console", lambda m: logs.append(f"[{m.type}] {m.text}"))
        page.on("pageerror", lambda e: logs.append(f"[pageerror] {e}"))
        page.goto(args.url + args.hash)
        page.wait_for_selector("svg.postcard g.cell rect", timeout=60_000)
        page.wait_for_timeout(4000)
        panel = page  # get_by_role skips the hidden (mobile) copy of the controls

        try:
            run_cases(page, panel, cases, out, failures)
            check_kiosk_print(browser, args.url + "?kiosk" + args.hash, out, failures)
        finally:
            for line in logs:
                low = line.lower()
                if any(k in low for k in ("error", "warn", "postcard", "fail")):
                    print("console:", line[:400])
        browser.close()

    if failures:
        print("FAILURES:", *failures, sep="\n  ")
        sys.exit(1)
    print(f"ok — files in {out}/")


CAPTURE_PRINT_IFRAME = """
() => {
  const obs = new MutationObserver((records) => {
    for (const r of records) for (const n of r.addedNodes) {
      if (n.tagName === "IFRAME") {
        obs.disconnect();
        // doc.write() runs synchronously right after the iframe is attached
        window.__printHtml = n.contentDocument.documentElement.outerHTML;
      }
    }
  });
  obs.observe(document.body, { childList: true });
}
"""


def check_kiosk_print(browser, url, out, failures):
    """Kiosk mode: capture the print iframe and let Chromium print it with the CSS page size."""
    page = browser.new_page(viewport={"width": 1600, "height": 1000})
    page.goto(url)
    page.wait_for_selector("svg.postcard g.cell rect", timeout=60_000)
    page.wait_for_timeout(3000)
    page.evaluate(CAPTURE_PRINT_IFRAME)
    page.get_by_role("button", name="Drucken").click()
    page.wait_for_function("() => window.__printHtml", timeout=30_000)
    html = page.evaluate("window.__printHtml")
    page.close()
    printed = browser.new_page()
    printed.set_content(html)
    printed.wait_for_timeout(500)
    target = out / "kiosk-print.pdf"
    printed.pdf(path=str(target), prefer_css_page_size=True, print_background=True)
    printed.close()
    pages = pdf_pages_mm(target)
    print(f"kiosk print: pages(mm)={pages}")
    subprocess.run(["pdftoppm", "-r", "100", "-png", str(target), str(target.with_suffix(""))])
    if [tuple(round(v) for v in pg) for pg in pages] != [(105, 148)]:
        failures.append(f"kiosk print: expected one 105×148 mm page, got {pages}")


def run_cases(page, panel, cases, out, failures):
        for fmt, sides, bleed, marks in cases:
            panel.get_by_role("radio", name=re.compile(f"^{fmt}$", re.I)).click()
            side_label = {"both": "Beide", "front": "Vorderseite", "back": "Rückseite"}[sides]
            panel.get_by_role("radio", name=side_label).click()
            # print-shop options sit in a collapsed <details>
            panel.locator("details.shop").first.evaluate("d => d.open = true")
            for label, want in ((r"Beschnitt", bleed), (r"Schnittmarken", marks)):
                box = panel.get_by_role("checkbox", name=re.compile(label))
                if box.is_checked() != want:
                    box.click()
            expected = 2 if (fmt != "pdf" and sides == "both") else 1
            downloads = []
            page.on("download", downloads.append)
            panel.get_by_role("button", name="Postkarte holen").click()
            for _ in range(900):
                if len(downloads) >= expected:
                    break
                page.wait_for_timeout(100)
            page.remove_listener("download", downloads.append)
            if len(downloads) < expected:
                failures.append(f"{fmt}/{sides}: got {len(downloads)} of {expected} downloads")
            files = []
            tag = f"{fmt}-{sides}{'-bleed' if bleed else ''}{'-marks' if marks else ''}"
            for d in downloads:
                target = out / f"{tag}--{d.suggested_filename}"
                d.save_as(target)
                files.append(target)
            for f in files:
                info = f"{f.name}: "
                if fmt == "png":
                    im = Image.open(f)
                    dpi = im.info.get("dpi")
                    info += f"{im.size[0]}×{im.size[1]} px, dpi={dpi and tuple(round(x) for x in dpi)}"
                    if not dpi or round(dpi[0]) != 300:
                        failures.append(f"{f.name}: missing/wrong dpi")
                elif fmt == "pdf":
                    pages = pdf_pages_mm(f)
                    fonts = pdf_fonts(f)
                    info += f"pages(mm)={pages} fonts={fonts}"
                    subprocess.run(["pdftoppm", "-r", "150", "-png", str(f), str(f.with_suffix(""))])
                    if "Fira Mono" not in fonts:
                        failures.append(f"{f.name}: Fira Mono not embedded")
                    if not any("Archivo" in x for x in fonts) and sides != "front":
                        failures.append(f"{f.name}: Archivo not embedded")
                else:
                    text = f.read_text()
                    m = re.search(r'<svg[^>]*\swidth="([^"]+)"[^>]*\sheight="([^"]+)"', text)
                    info += f"size={m and m.groups()} foreignObject={'<foreignObject' in text} bytes={len(text)}"
                    if "<foreignObject" in text:
                        failures.append(f"{f.name}: foreignObject left")
                print(info)


if __name__ == "__main__":
    main()
