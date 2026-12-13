"""PDF to Image — a small desktop app.

Open a PDF, convert its pages to images, crop and adjust them, then save.
Run with:  python -m pdf2image   (or)   python pdf2image/app.py
"""
from __future__ import annotations

import os
import sys
import threading
import tkinter as tk
from tkinter import filedialog, messagebox, simpledialog, ttk

from PIL import Image, ImageEnhance, ImageTk

if __package__ in (None, ""):  # allow `python pdf2image/app.py`
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    from pdf2image import core  # type: ignore
else:
    from . import core

APP_TITLE = "PDF to Image"
THUMB_SIZE = 110
ASPECTS = {"Free": None, "1:1": 1.0, "4:3": 4 / 3, "3:4": 3 / 4, "16:9": 16 / 9,
           "9:16": 9 / 16, "A4 portrait": 210 / 297, "A4 landscape": 297 / 210}
FILETYPES = [("PNG image", "*.png"), ("JPEG image", "*.jpg *.jpeg"),
             ("WebP image", "*.webp"), ("TIFF image", "*.tif *.tiff"), ("BMP image", "*.bmp")]


class App(tk.Tk):
    def __init__(self) -> None:
        super().__init__()
        self.title(APP_TITLE)
        self.geometry("1200x780")
        self.minsize(900, 560)
        self._set_icon()

        self.pdf_path: str | None = None
        self.pages: list[core.PageDoc] = []
        self.current: int | None = None

        # Canvas display state
        self._tk_img: ImageTk.PhotoImage | None = None
        self._tk_dim: ImageTk.PhotoImage | None = None
        self._tk_sel: ImageTk.PhotoImage | None = None
        self._preview: Image.Image | None = None
        self._thumb_imgs: list[ImageTk.PhotoImage] = []
        self._scale = 1.0
        self._offset = (0, 0)
        self._disp_size = (0, 0)
        self._sel_start: tuple[float, float] | None = None
        self._sel_rect: int | None = None
        self._selection: tuple[int, int, int, int] | None = None  # image coords
        self._redraw_job: str | None = None

        self.dpi_var = tk.IntVar(value=150)
        self.aspect_var = tk.StringVar(value="Free")
        self.gray_var = tk.BooleanVar(value=False)
        self.status_var = tk.StringVar(value="Open a PDF to begin  (Ctrl+O)")
        self.sliders: dict[str, tk.DoubleVar] = {}
        self.slider_labels: dict[str, ttk.Label] = {}

        self._build_ui()
        self._bind_keys()
        self._set_editing_enabled(False)

    def _set_icon(self) -> None:
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets", "icon.png")
        try:
            self._icon = tk.PhotoImage(file=path)
            self.iconphoto(True, self._icon)
        except (tk.TclError, OSError):
            pass  # icon is cosmetic

    # ------------------------------------------------------------------ UI
    def _build_ui(self) -> None:
        style = ttk.Style(self)
        if "clam" in style.theme_names():
            style.theme_use("clam")
        style.configure("Accent.TButton", font=("TkDefaultFont", 10, "bold"))

        # Toolbar
        bar = ttk.Frame(self, padding=(8, 6))
        bar.pack(side=tk.TOP, fill=tk.X)
        ttk.Button(bar, text="Open PDF…", style="Accent.TButton",
                   command=self.open_pdf).pack(side=tk.LEFT)
        ttk.Label(bar, text="  Quality (DPI):").pack(side=tk.LEFT)
        ttk.Combobox(bar, textvariable=self.dpi_var, width=5, state="readonly",
                     values=(72, 100, 150, 200, 300, 400, 600)).pack(side=tk.LEFT)
        self.reconvert_btn = ttk.Button(bar, text="Re-convert", command=self.reconvert)
        self.reconvert_btn.pack(side=tk.LEFT, padx=(4, 0))
        ttk.Separator(bar, orient=tk.VERTICAL).pack(side=tk.LEFT, fill=tk.Y, padx=10)
        self.undo_btn = ttk.Button(bar, text="↶ Undo", command=self.undo)
        self.undo_btn.pack(side=tk.LEFT)
        self.redo_btn = ttk.Button(bar, text="↷ Redo", command=self.redo)
        self.redo_btn.pack(side=tk.LEFT, padx=(4, 0))
        self.reset_btn = ttk.Button(bar, text="Reset page", command=self.reset_page)
        self.reset_btn.pack(side=tk.LEFT, padx=(4, 0))
        self.save_all_btn = ttk.Button(bar, text="Save all pages…", command=self.save_all)
        self.save_all_btn.pack(side=tk.RIGHT)
        self.save_btn = ttk.Button(bar, text="Save image…", style="Accent.TButton",
                                   command=self.save_current)
        self.save_btn.pack(side=tk.RIGHT, padx=(0, 4))

        body = ttk.Frame(self)
        body.pack(side=tk.TOP, fill=tk.BOTH, expand=True)

        # Left: page thumbnails
        left = ttk.Frame(body, width=THUMB_SIZE + 40)
        left.pack(side=tk.LEFT, fill=tk.Y)
        left.pack_propagate(False)
        ttk.Label(left, text="Pages", padding=(8, 4)).pack(anchor=tk.W)
        self.thumb_canvas = tk.Canvas(left, highlightthickness=0, bg="#2b2b2b")
        tsb = ttk.Scrollbar(left, orient=tk.VERTICAL, command=self.thumb_canvas.yview)
        self.thumb_canvas.configure(yscrollcommand=tsb.set)
        tsb.pack(side=tk.RIGHT, fill=tk.Y)
        self.thumb_canvas.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)
        self.thumb_canvas.bind("<Button-1>", self._on_thumb_click)
        for seq in ("<MouseWheel>", "<Button-4>", "<Button-5>"):
            self.thumb_canvas.bind(seq, self._on_thumb_wheel)

        # Right: tools
        right = ttk.Frame(body, padding=8, width=270)
        right.pack(side=tk.RIGHT, fill=tk.Y)
        right.pack_propagate(False)
        self._build_tools(right)

        # Center: editor canvas
        self.canvas = tk.Canvas(body, bg="#3c3f41", highlightthickness=0, cursor="crosshair")
        self.canvas.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)
        self.canvas.bind("<Configure>", lambda e: self._schedule_redraw())
        self.canvas.bind("<ButtonPress-1>", self._on_press)
        self.canvas.bind("<B1-Motion>", self._on_drag)
        self.canvas.bind("<ButtonRelease-1>", self._on_release)

        # Status bar
        status = ttk.Frame(self, padding=(8, 3))
        status.pack(side=tk.BOTTOM, fill=tk.X)
        ttk.Label(status, textvariable=self.status_var).pack(side=tk.LEFT)
        self.progress = ttk.Progressbar(status, length=180, mode="determinate")
        self.progress.pack(side=tk.RIGHT)
        self.info_label = ttk.Label(status, text="")
        self.info_label.pack(side=tk.RIGHT, padx=12)

    def _build_tools(self, parent: ttk.Frame) -> None:
        crop = ttk.LabelFrame(parent, text="Crop", padding=8)
        crop.pack(fill=tk.X)
        ttk.Label(crop, text="Drag on the image to select an area.",
                  wraplength=210).pack(anchor=tk.W)
        row = ttk.Frame(crop)
        row.pack(fill=tk.X, pady=(6, 0))
        ttk.Label(row, text="Aspect:").pack(side=tk.LEFT)
        ttk.Combobox(row, textvariable=self.aspect_var, values=list(ASPECTS),
                     state="readonly", width=14).pack(side=tk.LEFT, padx=(4, 0))
        row = ttk.Frame(crop)
        row.pack(fill=tk.X, pady=(6, 0))
        self.crop_btn = ttk.Button(row, text="Apply crop", command=self.apply_crop)
        self.crop_btn.pack(side=tk.LEFT, expand=True, fill=tk.X)
        self.clear_sel_btn = ttk.Button(row, text="Clear", command=self.clear_selection)
        self.clear_sel_btn.pack(side=tk.LEFT, padx=(4, 0))
        self.sel_label = ttk.Label(crop, text="No selection", foreground="#666")
        self.sel_label.pack(anchor=tk.W, pady=(4, 0))

        tf = ttk.LabelFrame(parent, text="Transform", padding=8)
        tf.pack(fill=tk.X, pady=(10, 0))
        grid = ttk.Frame(tf)
        grid.pack(fill=tk.X)
        self.transform_btns = []
        for i, (text, cmd) in enumerate([
            ("⟲ Rotate left", lambda: self._geom(core.rotate, 90)),
            ("⟳ Rotate right", lambda: self._geom(core.rotate, -90)),
            ("⇆ Flip H", lambda: self._geom(core.flip_horizontal)),
            ("⇅ Flip V", lambda: self._geom(core.flip_vertical)),
        ]):
            b = ttk.Button(grid, text=text, command=cmd)
            b.grid(row=i // 2, column=i % 2, sticky="ew", padx=2, pady=2)
            self.transform_btns.append(b)
        grid.columnconfigure((0, 1), weight=1)
        b = ttk.Button(tf, text="Resize…", command=self.resize_dialog)
        b.pack(fill=tk.X, pady=(4, 0))
        self.transform_btns.append(b)

        adj = ttk.LabelFrame(parent, text="Adjust", padding=8)
        adj.pack(fill=tk.X, pady=(10, 0))
        self.adjust_widgets = []
        for key, label in (("brightness", "Brightness"), ("contrast", "Contrast"),
                           ("saturation", "Saturation"), ("sharpness", "Sharpness")):
            var = tk.DoubleVar(value=1.0)
            self.sliders[key] = var
            head = ttk.Frame(adj)
            head.pack(fill=tk.X)
            ttk.Label(head, text=label).pack(side=tk.LEFT)
            val = ttk.Label(head, text="100%", width=5, anchor=tk.E)
            val.pack(side=tk.RIGHT)
            self.slider_labels[key] = val
            hi = 3.0 if key == "sharpness" else 2.0
            s = ttk.Scale(adj, from_=0.0, to=hi, variable=var,
                          command=lambda v, k=key, lab=val: self._on_slider(k, v, lab))
            s.pack(fill=tk.X, pady=(0, 6))
            s.bind("<Double-Button-1>", lambda e, k=key, lab=val: self._reset_slider(k, lab))
            self.adjust_widgets.append(s)
        cb = ttk.Checkbutton(adj, text="Black & white", variable=self.gray_var,
                             command=self._on_adjust_changed)
        cb.pack(anchor=tk.W)
        self.adjust_widgets.append(cb)
        b = ttk.Button(adj, text="Reset adjustments", command=self.reset_adjustments)
        b.pack(fill=tk.X, pady=(6, 0))
        self.adjust_widgets.append(b)

    def _bind_keys(self) -> None:
        self.bind_all("<Control-o>", lambda e: self.open_pdf())
        self.bind_all("<Control-s>", lambda e: self.save_current())
        self.bind_all("<Control-Shift-S>", lambda e: self.save_all())
        self.bind_all("<Control-z>", lambda e: self.undo())
        self.bind_all("<Control-y>", lambda e: self.redo())
        self.bind_all("<Control-Shift-Z>", lambda e: self.redo())
        self.bind("<Return>", lambda e: self.apply_crop())
        self.bind("<Escape>", lambda e: self.clear_selection())
        self.bind("<Prior>", lambda e: self._step_page(-1))
        self.bind("<Next>", lambda e: self._step_page(1))

    def _set_editing_enabled(self, on: bool) -> None:
        state = ["!disabled"] if on else ["disabled"]
        for w in [self.undo_btn, self.redo_btn, self.reset_btn, self.save_btn,
                  self.save_all_btn, self.crop_btn, self.clear_sel_btn, self.reconvert_btn,
                  *self.transform_btns, *self.adjust_widgets]:
            w.state(state)

    # ------------------------------------------------------- PDF loading
    def open_pdf(self) -> None:
        path = filedialog.askopenfilename(
            title="Open PDF", filetypes=[("PDF files", "*.pdf"), ("All files", "*.*")])
        if path:
            self._load(path)

    def reconvert(self) -> None:
        if self.pdf_path and messagebox.askyesno(
                APP_TITLE, f"Convert again at {self.dpi_var.get()} DPI?\n"
                           "Edits on all pages will be lost."):
            self._load(self.pdf_path)

    def _load(self, path: str, password: str | None = None) -> None:
        dpi = int(self.dpi_var.get())
        self._set_editing_enabled(False)
        self.status_var.set(f"Converting {os.path.basename(path)} at {dpi} DPI…")
        self.progress.configure(mode="indeterminate")
        self.progress.start(12)

        def work() -> None:
            try:
                imgs = core.render_pdf(path, dpi, password)
                self.after(0, lambda: self._loaded(path, imgs))
            except PermissionError:
                self.after(0, lambda: self._ask_password(path, password is not None))
            except Exception as exc:  # noqa: BLE001 - show any failure to the user
                self.after(0, lambda: self._load_failed(str(exc)))

        threading.Thread(target=work, daemon=True).start()

    def _ask_password(self, path: str, retried: bool) -> None:
        self._stop_progress()
        msg = "Wrong password. Try again:" if retried else "This PDF is protected. Password:"
        pw = simpledialog.askstring(APP_TITLE, msg, show="•", parent=self)
        if pw:
            self._load(path, pw)
        else:
            self._load_failed("Password required.")

    def _load_failed(self, msg: str) -> None:
        self._stop_progress()
        self._set_editing_enabled(bool(self.pages))
        self.status_var.set("Could not open PDF.")
        messagebox.showerror(APP_TITLE, f"Could not convert the PDF:\n{msg}")

    def _stop_progress(self) -> None:
        self.progress.stop()
        self.progress.configure(mode="determinate", value=0)

    def _loaded(self, path: str, imgs: list[Image.Image]) -> None:
        self._stop_progress()
        if not imgs:
            self._load_failed("The PDF has no pages.")
            return
        self.pdf_path = path
        self.pages = [core.PageDoc(img) for img in imgs]
        self.title(f"{APP_TITLE} — {os.path.basename(path)}")
        self._build_thumbnails()
        self._set_editing_enabled(True)
        self.select_page(0)
        w, h = imgs[0].size
        self.status_var.set(f"Converted {len(imgs)} page(s) at {self.dpi_var.get()} DPI "
                            f"({w}×{h}px).")

    # ---------------------------------------------------------- thumbnails
    def _build_thumbnails(self) -> None:
        self.thumb_canvas.delete("all")
        self._thumb_imgs.clear()
        for i in range(len(self.pages)):
            self._thumb_imgs.append(self._make_thumb(i))
        self._draw_thumbnails()

    def _make_thumb(self, i: int) -> ImageTk.PhotoImage:
        img = self.pages[i].result().copy()
        img.thumbnail((THUMB_SIZE, THUMB_SIZE))
        return ImageTk.PhotoImage(img)

    def _draw_thumbnails(self) -> None:
        c = self.thumb_canvas
        c.delete("all")
        y = 8
        x = (THUMB_SIZE + 20) // 2
        for i, ph in enumerate(self._thumb_imgs):
            h = ph.height()
            top = y
            if i == self.current:
                c.create_rectangle(x - THUMB_SIZE // 2 - 5, top - 4, x + THUMB_SIZE // 2 + 5,
                                   top + h + 20, fill="#4a88c7", outline="", tags=(f"p{i}",))
            c.create_image(x, top, image=ph, anchor=tk.N, tags=(f"p{i}",))
            c.create_text(x, top + h + 9, text=str(i + 1), fill="white", tags=(f"p{i}",))
            y += h + 30
        c.configure(scrollregion=(0, 0, THUMB_SIZE + 20, y))

    def _refresh_thumb(self, i: int) -> None:
        if 0 <= i < len(self._thumb_imgs):
            self._thumb_imgs[i] = self._make_thumb(i)
            self._draw_thumbnails()

    def _on_thumb_click(self, event: tk.Event) -> None:
        y = self.thumb_canvas.canvasy(event.y)
        for item in self.thumb_canvas.find_overlapping(0, y, THUMB_SIZE + 40, y):
            for tag in self.thumb_canvas.gettags(item):
                if tag.startswith("p"):
                    self.select_page(int(tag[1:]))
                    return

    def _on_thumb_wheel(self, event: tk.Event) -> None:
        if getattr(event, "num", None) == 4 or getattr(event, "delta", 0) > 0:
            self.thumb_canvas.yview_scroll(-1, "units")
        else:
            self.thumb_canvas.yview_scroll(1, "units")

    def _step_page(self, d: int) -> None:
        if self.current is not None:
            self.select_page(max(0, min(len(self.pages) - 1, self.current + d)))

    def select_page(self, i: int) -> None:
        if self.current is not None and self.current != i:
            self._refresh_thumb(self.current)
        self.current = i
        self.clear_selection()
        self._sync_adjust_controls()
        self._draw_thumbnails()
        self._schedule_redraw()

    @property
    def page(self) -> core.PageDoc | None:
        return self.pages[self.current] if self.current is not None else None

    # ------------------------------------------------------------- canvas
    def _schedule_redraw(self, delay: int = 15) -> None:
        if self._redraw_job:
            self.after_cancel(self._redraw_job)
        self._redraw_job = self.after(delay, self._redraw)

    def _redraw(self) -> None:
        self._redraw_job = None
        self.canvas.delete("all")
        page = self.page
        if page is None:
            self.canvas.create_text(
                self.canvas.winfo_width() // 2, self.canvas.winfo_height() // 2,
                text="Open a PDF to convert its pages to images", fill="#bbbbbb",
                font=("TkDefaultFont", 14))
            return
        base = page.base
        cw = max(self.canvas.winfo_width(), 50) - 20
        ch = max(self.canvas.winfo_height(), 50) - 20
        scale = min(cw / base.width, ch / base.height, 4.0)
        dw, dh = max(1, int(base.width * scale)), max(1, int(base.height * scale))
        # Scale down first, then apply adjustments: keeps slider previews fast.
        preview = base.resize((dw, dh), Image.LANCZOS if scale < 1 else Image.NEAREST)
        preview = core.apply_adjustments(preview, page.adjustments)
        self._preview = preview
        self._tk_img = ImageTk.PhotoImage(preview)
        self._tk_dim = None
        ox = (self.canvas.winfo_width() - dw) // 2
        oy = (self.canvas.winfo_height() - dh) // 2
        self._scale, self._offset, self._disp_size = scale, (ox, oy), (dw, dh)
        self.canvas.create_image(ox, oy, image=self._tk_img, anchor=tk.NW, tags="img")
        self._draw_selection()
        self.info_label.configure(
            text=f"Page {self.current + 1} of {len(self.pages)}   ·   "
                 f"{base.width} × {base.height}px   ·   Zoom {scale * 100:.0f}%")
        self.undo_btn.state(["!disabled"] if len(page.history) > 1 else ["disabled"])
        self.redo_btn.state(["!disabled"] if page.redo_stack else ["disabled"])

    def _canvas_to_image(self, x: float, y: float) -> tuple[float, float]:
        ox, oy = self._offset
        dw, dh = self._disp_size
        x = min(max(x - ox, 0), dw)
        y = min(max(y - oy, 0), dh)
        return x / self._scale, y / self._scale

    def _image_to_canvas(self, x: float, y: float) -> tuple[float, float]:
        ox, oy = self._offset
        return x * self._scale + ox, y * self._scale + oy

    def _on_press(self, event: tk.Event) -> None:
        if self.page is None:
            return
        self._sel_start = self._canvas_to_image(event.x, event.y)
        self._selection = None

    def _on_drag(self, event: tk.Event) -> None:
        if self._sel_start is None or self.page is None:
            return
        x0, y0 = self._sel_start
        x1, y1 = self._canvas_to_image(event.x, event.y)
        ratio = ASPECTS.get(self.aspect_var.get())
        if ratio:
            w, h = abs(x1 - x0), abs(y1 - y0)
            if w / max(h, 1e-6) > ratio:
                w = h * ratio
            else:
                h = w / ratio
            x1 = x0 + w if x1 >= x0 else x0 - w
            y1 = y0 + h if y1 >= y0 else y0 - h
        self._selection = (int(round(min(x0, x1))), int(round(min(y0, y1))),
                           int(round(max(x0, x1))), int(round(max(y0, y1))))
        self._draw_selection()

    def _on_release(self, event: tk.Event) -> None:
        self._sel_start = None
        if self._selection:
            l, t, r, b = self._selection
            if r - l < 3 or b - t < 3:
                self.clear_selection()

    def _draw_selection(self) -> None:
        self.canvas.delete("sel")
        if not self._selection:
            self.sel_label.configure(text="No selection")
            return
        l, t, r, b = self._selection
        x0, y0 = self._image_to_canvas(l, t)
        x1, y1 = self._image_to_canvas(r, b)
        ox, oy = self._offset
        # Dim the whole page, then paste the selected part back at full brightness.
        if self._preview is not None:
            if self._tk_dim is None:
                dim = ImageEnhance.Brightness(self._preview.convert("RGB")).enhance(0.4)
                self._tk_dim = ImageTk.PhotoImage(dim)
            self.canvas.create_image(ox, oy, image=self._tk_dim, anchor=tk.NW, tags="sel")
            box = (int(x0 - ox), int(y0 - oy), int(x1 - ox), int(y1 - oy))
            if box[2] > box[0] and box[3] > box[1]:
                self._tk_sel = ImageTk.PhotoImage(self._preview.crop(box))
                self.canvas.create_image(ox + box[0], oy + box[1], image=self._tk_sel,
                                         anchor=tk.NW, tags="sel")
        self.canvas.create_rectangle(x0, y0, x1, y1, outline="white", width=2, tags="sel")
        self.canvas.create_rectangle(x0, y0, x1, y1, outline="#4a88c7", dash=(4, 4),
                                     width=2, tags="sel")
        self.sel_label.configure(text=f"Selection: {r - l} × {b - t}px")

    def clear_selection(self) -> None:
        self._selection = None
        self._sel_start = None
        self.canvas.delete("sel")
        self.sel_label.configure(text="No selection")

    # ------------------------------------------------------------- editing
    def apply_crop(self) -> None:
        page = self.page
        if page is None:
            return
        if not self._selection:
            messagebox.showinfo(APP_TITLE, "Drag on the image to select the area to keep.")
            return
        try:
            page.push(core.crop(page.base, self._selection))
        except ValueError as exc:
            messagebox.showwarning(APP_TITLE, str(exc))
            return
        self.clear_selection()
        self._after_edit("Cropped.")

    def _geom(self, fn, *args) -> None:
        page = self.page
        if page is None:
            return
        page.push(fn(page.base, *args))
        self.clear_selection()
        self._after_edit()

    def resize_dialog(self) -> None:
        page = self.page
        if page is None:
            return
        dlg = ResizeDialog(self, page.base.width, page.base.height)
        if dlg.result:
            w, h = dlg.result
            page.push(core.resize(page.base, w, h))
            self.clear_selection()
            self._after_edit(f"Resized to {w}×{h}px.")

    def undo(self) -> None:
        if self.page and self.page.undo():
            self.clear_selection()
            self._after_edit("Undone.")

    def redo(self) -> None:
        if self.page and self.page.redo():
            self.clear_selection()
            self._after_edit("Redone.")

    def reset_page(self) -> None:
        if self.page and messagebox.askyesno(APP_TITLE, "Discard all edits on this page?"):
            self.page.reset()
            self.clear_selection()
            self._sync_adjust_controls()
            self._after_edit("Page reset to the original conversion.")

    def _after_edit(self, msg: str | None = None) -> None:
        self._schedule_redraw(0)
        if self.current is not None:
            self._refresh_thumb(self.current)
        if msg:
            self.status_var.set(msg)

    def _on_slider(self, key: str, value: str, label: ttk.Label) -> None:
        v = round(float(value), 2)
        label.configure(text=f"{v * 100:.0f}%")
        self._on_adjust_changed()

    def _reset_slider(self, key: str, label: ttk.Label) -> None:
        self.sliders[key].set(1.0)
        label.configure(text="100%")
        self._on_adjust_changed()

    def _on_adjust_changed(self) -> None:
        page = self.page
        if page is None:
            return
        a = page.adjustments
        a.brightness = round(self.sliders["brightness"].get(), 2)
        a.contrast = round(self.sliders["contrast"].get(), 2)
        a.saturation = round(self.sliders["saturation"].get(), 2)
        a.sharpness = round(self.sliders["sharpness"].get(), 2)
        a.grayscale = bool(self.gray_var.get())
        self._schedule_redraw(30)

    def _sync_adjust_controls(self) -> None:
        page = self.page
        a = page.adjustments if page else core.Adjustments()
        for key, var in self.sliders.items():
            var.set(getattr(a, key))
        self.gray_var.set(a.grayscale)
        for key, lab in self.slider_labels.items():
            lab.configure(text=f"{self.sliders[key].get() * 100:.0f}%")

    def reset_adjustments(self) -> None:
        if self.page:
            self.page.adjustments = core.Adjustments()
            self._sync_adjust_controls()
            self._after_edit("Adjustments reset.")

    # --------------------------------------------------------------- save
    def _default_name(self, i: int, ext: str = ".png") -> str:
        stem = os.path.splitext(os.path.basename(self.pdf_path or "page"))[0]
        return f"{stem}_page_{i + 1:03d}{ext}"

    def save_current(self) -> None:
        page = self.page
        if page is None:
            return
        path = filedialog.asksaveasfilename(
            title="Save image", defaultextension=".png", filetypes=FILETYPES,
            initialdir=os.path.dirname(self.pdf_path or "") or None,
            initialfile=self._default_name(self.current))
        if not path:
            return
        try:
            core.save_image(page.result(), path)
        except Exception as exc:  # noqa: BLE001
            messagebox.showerror(APP_TITLE, f"Could not save:\n{exc}")
            return
        self._after_edit()
        self.status_var.set(f"Saved {path}")

    def save_all(self) -> None:
        if not self.pages:
            return
        folder = filedialog.askdirectory(
            title="Choose a folder for all pages",
            initialdir=os.path.dirname(self.pdf_path or "") or None)
        if not folder:
            return
        fmt = FormatDialog(self).result
        if not fmt:
            return
        self.progress.configure(maximum=len(self.pages), value=0)
        try:
            for i, page in enumerate(self.pages):
                core.save_image(page.result(), os.path.join(folder, self._default_name(i, fmt)))
                self.progress.configure(value=i + 1)
                self.status_var.set(f"Saving page {i + 1} of {len(self.pages)}…")
                self.update_idletasks()
        except Exception as exc:  # noqa: BLE001
            messagebox.showerror(APP_TITLE, f"Could not save:\n{exc}")
            return
        finally:
            self._stop_progress()
        self.status_var.set(f"Saved {len(self.pages)} image(s) to {folder}")


class _Dialog(tk.Toplevel):
    """Small modal dialog base."""

    def __init__(self, parent: tk.Misc, title: str) -> None:
        super().__init__(parent)
        self.title(title)
        self.transient(parent)
        self.resizable(False, False)
        self.result = None
        body = ttk.Frame(self, padding=12)
        body.pack(fill=tk.BOTH, expand=True)
        self.build(body)
        btns = ttk.Frame(body)
        btns.grid(row=99, column=0, columnspan=3, sticky="e", pady=(10, 0))
        ttk.Button(btns, text="Cancel", command=self.destroy).pack(side=tk.RIGHT)
        ttk.Button(btns, text="OK", command=self._ok).pack(side=tk.RIGHT, padx=(0, 6))
        self.bind("<Return>", lambda e: self._ok())
        self.bind("<Escape>", lambda e: self.destroy())
        self.update_idletasks()
        x = parent.winfo_rootx() + (parent.winfo_width() - self.winfo_width()) // 2
        y = parent.winfo_rooty() + (parent.winfo_height() - self.winfo_height()) // 3
        self.geometry(f"+{max(x, 0)}+{max(y, 0)}")
        self.wait_visibility()
        self.grab_set()
        self.wait_window()

    def build(self, body: ttk.Frame) -> None: ...

    def _ok(self) -> None:
        if self.validate():
            self.destroy()

    def validate(self) -> bool:
        return True


class ResizeDialog(_Dialog):
    def __init__(self, parent: tk.Misc, w: int, h: int) -> None:
        self.w0, self.h0 = w, h
        self.w_var = tk.StringVar(value=str(w))
        self.h_var = tk.StringVar(value=str(h))
        self.keep = tk.BooleanVar(value=True)
        self._lock = False
        super().__init__(parent, "Resize image")

    def build(self, body: ttk.Frame) -> None:
        ttk.Label(body, text="Width:").grid(row=0, column=0, sticky="w")
        ttk.Entry(body, textvariable=self.w_var, width=8).grid(row=0, column=1, padx=4)
        ttk.Label(body, text="px").grid(row=0, column=2, sticky="w")
        ttk.Label(body, text="Height:").grid(row=1, column=0, sticky="w", pady=(4, 0))
        ttk.Entry(body, textvariable=self.h_var, width=8).grid(row=1, column=1, padx=4, pady=(4, 0))
        ttk.Label(body, text="px").grid(row=1, column=2, sticky="w", pady=(4, 0))
        ttk.Checkbutton(body, text="Keep proportions", variable=self.keep).grid(
            row=2, column=0, columnspan=3, sticky="w", pady=(6, 0))
        self.w_var.trace_add("write", lambda *a: self._sync("w"))
        self.h_var.trace_add("write", lambda *a: self._sync("h"))

    def _sync(self, changed: str) -> None:
        if self._lock or not self.keep.get():
            return
        try:
            self._lock = True
            if changed == "w":
                self.h_var.set(str(max(1, round(int(self.w_var.get()) * self.h0 / self.w0))))
            else:
                self.w_var.set(str(max(1, round(int(self.h_var.get()) * self.w0 / self.h0))))
        except ValueError:
            pass
        finally:
            self._lock = False

    def validate(self) -> bool:
        try:
            w, h = int(self.w_var.get()), int(self.h_var.get())
            if not (1 <= w <= 20000 and 1 <= h <= 20000):
                raise ValueError
        except ValueError:
            messagebox.showwarning(APP_TITLE, "Enter a size between 1 and 20000 px.", parent=self)
            return False
        self.result = (w, h)
        return True


class FormatDialog(_Dialog):
    def __init__(self, parent: tk.Misc) -> None:
        self.fmt = tk.StringVar(value=".png")
        super().__init__(parent, "Image format")

    def build(self, body: ttk.Frame) -> None:
        ttk.Label(body, text="Save every page as:").grid(row=0, column=0, sticky="w")
        for i, (label, ext) in enumerate([("PNG (lossless)", ".png"), ("JPEG (smaller)", ".jpg"),
                                          ("WebP", ".webp"), ("TIFF", ".tif")]):
            ttk.Radiobutton(body, text=label, value=ext, variable=self.fmt).grid(
                row=i + 1, column=0, sticky="w")

    def validate(self) -> bool:
        self.result = self.fmt.get()
        return True


def _enable_windows_dpi_awareness() -> None:
    """Without this, Windows bitmap-stretches the window and it looks blurry."""
    if sys.platform != "win32":
        return
    try:
        import ctypes
        ctypes.windll.shcore.SetProcessDpiAwareness(1)
    except Exception:  # noqa: BLE001 - older Windows: keep the default
        pass


def selftest() -> int:
    """Convert a generated PDF and show it in a hidden window. Used by the build
    to check the packaged exe works; returns a process exit code."""
    import tempfile
    import traceback
    try:
        with tempfile.TemporaryDirectory() as tmp:
            pdf = os.path.join(tmp, "selftest.pdf")
            doc = core.fitz.open()
            doc.new_page().insert_text((72, 72), "self test")
            doc.save(pdf)
            doc.close()
            app = App()
            app.withdraw()
            app._loaded(pdf, core.render_pdf(pdf, 100))
            app._redraw()
            app.pages[0].push(core.crop(app.pages[0].base, (10, 10, 200, 200)))
            core.save_image(app.pages[0].result(), os.path.join(tmp, "out.png"))
            app.update()
            app.destroy()
        return 0
    except Exception:  # noqa: BLE001
        log = os.path.join(tempfile.gettempdir(), "pdf2image-selftest.log")
        with open(log, "w") as f:
            traceback.print_exc(file=f)
        return 1


def main() -> None:
    _enable_windows_dpi_awareness()
    if "--selftest" in sys.argv[1:]:
        sys.exit(selftest())
    app = App()
    if len(sys.argv) > 1 and os.path.isfile(sys.argv[1]):
        app.after(100, lambda: app._load(sys.argv[1]))
    app.mainloop()


if __name__ == "__main__":
    main()
