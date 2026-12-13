# PDF to Image

A small desktop app that converts PDF pages to images, lets you crop and adjust
them, and saves the result.

## Features

- **Convert** every page of a PDF to an image at 72–600 DPI (password-protected PDFs supported)
- **Crop**: drag a box on the page, with optional fixed aspect (1:1, 4:3, 16:9, A4…)
- **Transform**: rotate left/right, flip horizontal/vertical, resize
- **Adjust**: brightness, contrast, saturation, sharpness, black & white (double-click a slider to reset it)
- **Undo / redo / reset** per page
- **Save** the current page, or all pages at once, as PNG, JPEG, WebP, TIFF or BMP

## Install on Windows

Download `PDFtoImage-Setup-<version>.exe` and run it. It installs without admin
rights (you can choose "all users" instead), adds a Start-menu shortcut, an
optional desktop icon, an optional **Convert with PDF to Image** entry when you
right-click a PDF, and an uninstaller under *Settings → Apps*.

Where to download it:
- **Releases**: push a tag such as `v1.0.0` and the build attaches the installer
  to a GitHub release.
- **Every push**: open the repository's **Actions** tab → *Windows installer* →
  the latest run → **Artifacts** (requires signing in to GitHub).

A portable zip (no install, just unzip and run `PDFtoImage.exe`) is built too.

Windows SmartScreen may warn the first time, because the installer isn't
code-signed: click **More info → Run anyway**.

## Run

Requires Python 3.9+ with Tkinter (included with the python.org installers on
Windows and macOS; on Debian/Ubuntu: `sudo apt install python3-tk`).

```bash
pip install -r requirements.txt
```

```bash
python -m pdf2image
```

You can also pass a PDF to open straight away: `python -m pdf2image file.pdf`.

## Shortcuts

| Key | Action |
| --- | --- |
| Ctrl+O | Open PDF |
| Ctrl+S | Save current image |
| Ctrl+Shift+S | Save all pages |
| Ctrl+Z / Ctrl+Y | Undo / Redo |
| Enter | Apply crop |
| Esc | Clear selection |
| Page Up / Page Down | Previous / next page |

## Build the Windows installer yourself

`.github/workflows/windows-build.yml` does this on every push. By hand, on Windows
with [Inno Setup 6](https://jrsoftware.org/isinfo.php) installed:

```bash
pip install -r requirements.txt pyinstaller
```

```bash
pyinstaller --noconfirm --windowed --name PDFtoImage --icon installer/icon.ico --add-data "pdf2image/assets:pdf2image/assets" --hidden-import PIL._tkinter_finder pdf2image/__main__.py
```

```bash
iscc installer\PDFtoImage.iss
```

The installer is written to `dist\`. `PDFtoImage.exe --selftest` checks a build
works without opening a window (exit code 0 = OK).
