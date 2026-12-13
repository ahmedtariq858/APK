"""Non-GUI logic: PDF rendering and image editing operations.

Kept separate from the Tk interface so it can be tested on its own.
"""
from __future__ import annotations

from dataclasses import dataclass, field

from PIL import Image, ImageEnhance, ImageOps

try:  # PyMuPDF >= 1.24 exposes the `pymupdf` name
    import pymupdf as fitz
except ImportError:  # older versions only have `fitz`
    import fitz  # type: ignore


def render_pdf(path: str, dpi: int = 150, password: str | None = None) -> list[Image.Image]:
    """Render every page of a PDF to a PIL RGB image."""
    images: list[Image.Image] = []
    with fitz.open(path) as doc:
        if doc.needs_pass:
            if not password or not doc.authenticate(password):
                raise PermissionError("This PDF is password protected.")
        zoom = dpi / 72.0
        matrix = fitz.Matrix(zoom, zoom)
        for page in doc:
            pix = page.get_pixmap(matrix=matrix, alpha=False)
            img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
            images.append(img)
    return images


def pdf_page_count(path: str) -> int:
    with fitz.open(path) as doc:
        return doc.page_count


@dataclass
class Adjustments:
    """Tone adjustments applied on top of the geometric edits (1.0 = unchanged)."""
    brightness: float = 1.0
    contrast: float = 1.0
    saturation: float = 1.0
    sharpness: float = 1.0
    grayscale: bool = False

    def is_identity(self) -> bool:
        return (self.brightness == self.contrast == self.saturation == self.sharpness == 1.0
                and not self.grayscale)


def apply_adjustments(img: Image.Image, adj: Adjustments) -> Image.Image:
    if adj.is_identity():
        return img
    out = img.convert("RGB")
    if adj.brightness != 1.0:
        out = ImageEnhance.Brightness(out).enhance(adj.brightness)
    if adj.contrast != 1.0:
        out = ImageEnhance.Contrast(out).enhance(adj.contrast)
    if adj.saturation != 1.0:
        out = ImageEnhance.Color(out).enhance(adj.saturation)
    if adj.sharpness != 1.0:
        out = ImageEnhance.Sharpness(out).enhance(adj.sharpness)
    if adj.grayscale:
        out = ImageOps.grayscale(out).convert("RGB")
    return out


def crop(img: Image.Image, box: tuple[int, int, int, int]) -> Image.Image:
    """Crop to (left, top, right, bottom), clamped to the image bounds."""
    left, top, right, bottom = box
    left, right = sorted((left, right))
    top, bottom = sorted((top, bottom))
    left = max(0, min(img.width, left))
    right = max(0, min(img.width, right))
    top = max(0, min(img.height, top))
    bottom = max(0, min(img.height, bottom))
    if right - left < 2 or bottom - top < 2:
        raise ValueError("Crop area is too small.")
    return img.crop((left, top, right, bottom))


def rotate(img: Image.Image, degrees: int) -> Image.Image:
    """Rotate counter-clockwise by a multiple of 90 degrees."""
    return img.rotate(degrees, expand=True)


def flip_horizontal(img: Image.Image) -> Image.Image:
    return ImageOps.mirror(img)


def flip_vertical(img: Image.Image) -> Image.Image:
    return ImageOps.flip(img)


def resize(img: Image.Image, width: int, height: int) -> Image.Image:
    if width < 1 or height < 1:
        raise ValueError("Width and height must be positive.")
    return img.resize((width, height), Image.LANCZOS)


@dataclass
class PageDoc:
    """One converted page: the original render, a history of geometric edits,
    and the current tone adjustments."""
    original: Image.Image
    history: list[Image.Image] = field(default_factory=list)
    redo_stack: list[Image.Image] = field(default_factory=list)
    adjustments: Adjustments = field(default_factory=Adjustments)

    def __post_init__(self) -> None:
        if not self.history:
            self.history.append(self.original)

    @property
    def base(self) -> Image.Image:
        """Image after geometric edits, before tone adjustments."""
        return self.history[-1]

    def result(self) -> Image.Image:
        """Final image with every edit applied — what gets saved."""
        return apply_adjustments(self.base, self.adjustments)

    def push(self, img: Image.Image) -> None:
        self.history.append(img)
        self.redo_stack.clear()
        # Keep memory bounded on large renders.
        if len(self.history) > 30:
            del self.history[1]

    def undo(self) -> bool:
        if len(self.history) > 1:
            self.redo_stack.append(self.history.pop())
            return True
        return False

    def redo(self) -> bool:
        if self.redo_stack:
            self.history.append(self.redo_stack.pop())
            return True
        return False

    def reset(self) -> None:
        self.history = [self.original]
        self.redo_stack.clear()
        self.adjustments = Adjustments()


def save_image(img: Image.Image, path: str, quality: int = 92) -> None:
    ext = path.lower().rsplit(".", 1)[-1] if "." in path else "png"
    if ext in ("jpg", "jpeg"):
        img.convert("RGB").save(path, "JPEG", quality=quality, optimize=True)
    elif ext == "webp":
        img.save(path, "WEBP", quality=quality)
    elif ext in ("tif", "tiff"):
        img.save(path, "TIFF", compression="tiff_deflate")
    elif ext == "bmp":
        img.convert("RGB").save(path, "BMP")
    else:
        img.save(path, "PNG", optimize=True)
