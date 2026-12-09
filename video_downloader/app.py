"""Video Downloader - a simple Windows app to save videos from YouTube,
Facebook, Telegram (public posts), Instagram, TikTok, X and many more sites.
"""

from __future__ import annotations

import os
import queue
import subprocess
import sys
import threading
import tkinter as tk
from tkinter import filedialog, messagebox, ttk

import yt_dlp

import downloader as dl

APP_NAME = "Video Downloader"


class App(tk.Tk):
    def __init__(self) -> None:
        super().__init__()
        self.title(APP_NAME)
        self.geometry("760x600")
        self.minsize(620, 480)

        self.events: "queue.Queue[tuple[str, object]]" = queue.Queue()
        self.cancel_event = threading.Event()
        self.worker: threading.Thread | None = None

        self.out_dir = tk.StringVar(value=dl.default_download_dir())
        self.quality = tk.StringVar(value=list(dl.QUALITY_FORMATS)[0])
        self.browser = tk.StringVar(value="None")
        self.cookies_file = tk.StringVar(value="")
        self.playlist = tk.BooleanVar(value=False)
        self.subs = tk.BooleanVar(value=False)
        self.status = tk.StringVar(value="Paste one or more video links, then press Download.")

        self._build()
        self.after(100, self._poll_events)

    # ---------- layout ----------
    def _build(self) -> None:
        style = ttk.Style(self)
        if "vista" in style.theme_names():
            style.theme_use("vista")
        style.configure("Big.TButton", font=("Segoe UI", 11, "bold"), padding=8)

        root = ttk.Frame(self, padding=12)
        root.pack(fill="both", expand=True)

        # Links
        top = ttk.Frame(root)
        top.pack(fill="x")
        ttk.Label(top, text="Video links (one per line):", font=("Segoe UI", 10, "bold")).pack(side="left")
        ttk.Button(top, text="Clear", command=lambda: self.urls.delete("1.0", "end")).pack(side="right")
        ttk.Button(top, text="Paste", command=self._paste).pack(side="right", padx=4)

        self.urls = tk.Text(root, height=6, wrap="none", font=("Consolas", 10), undo=True)
        self.urls.pack(fill="x", pady=(4, 10))

        # Options
        opts = ttk.LabelFrame(root, text="Options", padding=10)
        opts.pack(fill="x")
        opts.columnconfigure(1, weight=1)

        ttk.Label(opts, text="Save to:").grid(row=0, column=0, sticky="w")
        ttk.Entry(opts, textvariable=self.out_dir).grid(row=0, column=1, sticky="ew", padx=6)
        ttk.Button(opts, text="Browse...", command=self._choose_dir).grid(row=0, column=2)
        ttk.Button(opts, text="Open folder", command=self._open_dir).grid(row=0, column=3, padx=(4, 0))

        ttk.Label(opts, text="Quality:").grid(row=1, column=0, sticky="w", pady=(8, 0))
        ttk.Combobox(opts, textvariable=self.quality, values=list(dl.QUALITY_FORMATS),
                     state="readonly", width=30).grid(row=1, column=1, sticky="w", padx=6, pady=(8, 0))

        ttk.Label(opts, text="Use login from browser:").grid(row=2, column=0, sticky="w", pady=(8, 0))
        row2 = ttk.Frame(opts)
        row2.grid(row=2, column=1, columnspan=3, sticky="ew", padx=6, pady=(8, 0))
        ttk.Combobox(row2, textvariable=self.browser, values=dl.BROWSERS, state="readonly",
                     width=12).pack(side="left")
        ttk.Label(row2, text="  or cookies.txt:").pack(side="left")
        ttk.Entry(row2, textvariable=self.cookies_file).pack(side="left", fill="x", expand=True, padx=4)
        ttk.Button(row2, text="...", width=3, command=self._choose_cookies).pack(side="left")

        checks = ttk.Frame(opts)
        checks.grid(row=3, column=0, columnspan=4, sticky="w", pady=(8, 0))
        ttk.Checkbutton(checks, text="Download whole playlist / channel", variable=self.playlist).pack(side="left")
        ttk.Checkbutton(checks, text="Subtitles", variable=self.subs).pack(side="left", padx=16)

        # Buttons + progress
        actions = ttk.Frame(root)
        actions.pack(fill="x", pady=10)
        self.dl_btn = ttk.Button(actions, text="Download", style="Big.TButton", command=self._start)
        self.dl_btn.pack(side="left")
        self.cancel_btn = ttk.Button(actions, text="Cancel", command=self._cancel, state="disabled")
        self.cancel_btn.pack(side="left", padx=8)
        ff = "ffmpeg: found" if dl.find_ffmpeg() else "ffmpeg: NOT found (limited quality)"
        ttk.Label(actions, text=f"yt-dlp {yt_dlp.version.__version__}   |   {ff}",
                  foreground="gray").pack(side="right")

        self.bar = ttk.Progressbar(root, maximum=100)
        self.bar.pack(fill="x")
        ttk.Label(root, textvariable=self.status).pack(fill="x", pady=(4, 6))

        # Log
        log_frame = ttk.Frame(root)
        log_frame.pack(fill="both", expand=True)
        self.log = tk.Text(log_frame, height=10, state="disabled", wrap="word",
                           font=("Consolas", 9), background="#f6f6f6")
        sb = ttk.Scrollbar(log_frame, command=self.log.yview)
        self.log.configure(yscrollcommand=sb.set)
        self.log.pack(side="left", fill="both", expand=True)
        sb.pack(side="right", fill="y")

        self.bind("<Control-Return>", lambda _e: self._start())

    # ---------- small helpers ----------
    def _paste(self) -> None:
        try:
            text = self.clipboard_get().strip()
        except tk.TclError:
            return
        if text:
            current = self.urls.get("1.0", "end").strip()
            self.urls.insert("end", ("\n" if current else "") + text)

    def _choose_dir(self) -> None:
        d = filedialog.askdirectory(initialdir=self.out_dir.get() or None)
        if d:
            self.out_dir.set(d)

    def _open_dir(self) -> None:
        path = self.out_dir.get()
        if not os.path.isdir(path):
            return
        if os.name == "nt":
            os.startfile(path)  # type: ignore[attr-defined]
        else:
            subprocess.Popen(["xdg-open" if sys.platform != "darwin" else "open", path])

    def _choose_cookies(self) -> None:
        f = filedialog.askopenfilename(filetypes=[("Cookies file", "*.txt"), ("All files", "*.*")])
        if f:
            self.cookies_file.set(f)

    def _write_log(self, msg: str) -> None:
        self.log.configure(state="normal")
        self.log.insert("end", msg + "\n")
        self.log.see("end")
        self.log.configure(state="disabled")

    # ---------- download control ----------
    def _start(self) -> None:
        if self.worker and self.worker.is_alive():
            return
        urls = [u.strip() for u in self.urls.get("1.0", "end").splitlines() if u.strip()]
        if not urls:
            messagebox.showinfo(APP_NAME, "Please paste at least one video link.")
            return
        out = self.out_dir.get().strip()
        if not out:
            messagebox.showinfo(APP_NAME, "Please choose a folder to save to.")
            return

        options = dl.DownloadOptions(
            output_dir=out,
            quality=self.quality.get(),
            allow_playlist=self.playlist.get(),
            subtitles=self.subs.get(),
            browser_cookies=self.browser.get(),
            cookies_file=self.cookies_file.get().strip(),
        )
        self.cancel_event.clear()
        self.dl_btn.configure(state="disabled")
        self.cancel_btn.configure(state="normal")
        self.bar.configure(value=0)
        self.status.set("Starting...")

        self.worker = threading.Thread(target=self._run, args=(urls, options), daemon=True)
        self.worker.start()

    def _cancel(self) -> None:
        self.cancel_event.set()
        self.status.set("Cancelling...")

    def _run(self, urls: list[str], options: dl.DownloadOptions) -> None:
        put = self.events.put
        try:
            ok, failed = dl.download(
                urls, options,
                log=lambda m: put(("log", m)),
                progress=lambda d: put(("progress", d)),
                cancel_flag=self.cancel_event.is_set,
            )
            put(("done", (ok, failed)))
        except Exception as e:  # noqa: BLE001
            put(("log", f"Unexpected error: {e}"))
            put(("done", (0, len(urls))))

    def _poll_events(self) -> None:
        try:
            while True:
                kind, data = self.events.get_nowait()
                if kind == "log":
                    self._write_log(str(data))
                elif kind == "progress":
                    self._show_progress(data)  # type: ignore[arg-type]
                elif kind == "done":
                    ok, failed = data  # type: ignore[misc]
                    self.dl_btn.configure(state="normal")
                    self.cancel_btn.configure(state="disabled")
                    if self.cancel_event.is_set():
                        self.status.set("Cancelled.")
                    else:
                        self.status.set(f"Finished: {ok} downloaded, {failed} failed.")
                        if ok and not failed:
                            self.bar.configure(value=100)
        except queue.Empty:
            pass
        self.after(100, self._poll_events)

    def _show_progress(self, d: dict) -> None:
        name = os.path.basename(d.get("filename") or "")
        if d.get("status") == "downloading":
            total = d.get("total_bytes") or d.get("total_bytes_estimate")
            done = d.get("downloaded_bytes") or 0
            pct = (done / total * 100) if total else 0
            self.bar.configure(value=pct)
            speed = d.get("speed")
            eta = d.get("eta")
            parts = [f"{pct:5.1f}%" if total else _size(done)]
            if total:
                parts.append(f"of {_size(total)}")
            if speed:
                parts.append(f"at {_size(speed)}/s")
            if eta is not None:
                parts.append(f"ETA {int(eta) // 60}:{int(eta) % 60:02d}")
            self.status.set("Downloading  " + "  ".join(parts) + f"  -  {name[:60]}")
        elif d.get("status") == "finished":
            self.bar.configure(value=100)
            self.status.set(f"Downloaded {name[:70]}, finishing...")
            self._write_log(f"Saved: {name}")


def _size(n: float) -> str:
    for unit in ("B", "KB", "MB", "GB"):
        if n < 1024:
            return f"{n:.1f} {unit}"
        n /= 1024
    return f"{n:.1f} TB"


if __name__ == "__main__":
    App().mainloop()
