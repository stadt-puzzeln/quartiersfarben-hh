# Kiosk setup: printing postcards on site

_Status 2026-12: the kiosk hardware (browser, printer, paper) is **not decided yet**. This
page describes what the app does and how to set up the machine so the card comes out at
exactly A6 (105 × 148 mm)._

## What the app does

Open the app with `?kiosk` **before** the `#`:

```
https://quartiersfarben.stadtpuzzeln.de/?kiosk#16/53.5511/9.9937
```

- The sidebar shows a single **Drucken** button instead of the download options.
- It prints **the front only**, as one page. Blank card stock (or cards with a pre-printed back)
  goes into the printer. Printing the back as well (duplex) is an open question; see BACKLOG.md M2.
- The page is printed from a hidden iframe with `@page { size: 105mm 148mm; margin: 0 }`.
  The page size comes from `postcardWidth`/`postcardHeight` in `src/lib/settings.js`.

> **Why millimetres and not `A6`?** CSS has no `A6` page keyword (the list stops at A5).
> Chromium silently ignores `size: A6` and falls back to the default paper (Letter/A4). The
> pre-M2 kiosk code did exactly that.

## Why the paper size still needs setting on the machine

Browsers use the CSS page size for the preview and for "Save as PDF". When printing
**silently** to a real printer (kiosk printing), most browsers use the printer's **default
paper size** and the stored print settings instead. So the reliable fix is on the machine:

1. **Printer default paper = A6** (or the postcard tray's size), **borderless / zero margins** if
   the printer supports it.
   - Windows: *Settings → Printers → (printer) → Printing preferences → Paper size: A6*.
   - Linux (CUPS): `lpoptions -p <printer> -o media=A6` (and `-o fit-to-page=false`).
   - macOS: set the paper size in the print dialog once and save it as a preset.
2. **The kiosk printer is the system default printer.**
3. **Browser: silent printing, no headers/footers, scale 100 %.** See below.
4. **Test** with a known link (above), measure the printed card, then lock the machine.

## Browser settings

### Firefox

- Start: `firefox --kiosk --private-window "https://quartiersfarben.stadtpuzzeln.de/?kiosk"`
- Do **one manual print** first with the dialog: printer = kiosk printer, paper A6, margins
  *None*, headers & footers *off*, scale 100 %. Firefox stores these per printer.
- Then, in `about:config`:
  - `print.always_print_silent` = `true` (no dialog)
  - `print.show_print_progress` = `false`
  - check that the stored per-printer prefs (`print.printer_<Name>.print_paper_*`,
    `…print_margin_*`, `…print_header*`/`…print_footer*`) reflect A6 / 0 / empty.

  Pref names change between Firefox versions. Verify them on the version the kiosk runs.

### Chromium-based (Chrome, Edge, Chromium)

- Start: `chrome --kiosk --kiosk-printing "https://quartiersfarben.stadtpuzzeln.de/?kiosk"`
  (`--kiosk-printing` prints to the default printer without a dialog).
- Do one manual print first in a normal window with the same printer: *More settings →
  Paper size A6, Margins None, Headers and footers off, Scale default*. Chrome reuses the last
  settings for kiosk printing.

## Checklist before opening the kiosk

- [ ] Printer default paper A6, tray loaded, margins zero/borderless
- [ ] Browser starts in kiosk mode on boot with the `?kiosk` URL
- [ ] One test card printed and measured: 105 × 148 mm, nothing cut off, no header/footer
- [ ] The URL hash (`#zoom/lat/lng`) sets the start location; `&lang=en` switches the language
