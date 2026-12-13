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

## Build a standalone executable (optional)

```bash
pip install pyinstaller
```

```bash
pyinstaller --onefile --windowed --name PDFtoImage --hidden-import PIL._tkinter_finder pdf2image/__main__.py
```

The executable is written to `dist/`.
