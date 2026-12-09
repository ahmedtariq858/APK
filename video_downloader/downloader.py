"""Download logic for the video downloader, kept apart from the GUI.

Works on top of yt-dlp, which supports YouTube, Facebook, public Telegram
posts (t.me/<channel>/<id>), Instagram, X/Twitter, TikTok, Vimeo and
over a thousand other sites.
"""

from __future__ import annotations

import os
import shutil
import sys
from dataclasses import dataclass, field
from typing import Callable, Optional

import yt_dlp

# Choices shown in the "Quality" dropdown -> (format with ffmpeg, format without ffmpeg)
QUALITY_FORMATS: dict[str, tuple[str, str]] = {
    "Best quality (video + audio)": ("bv*+ba/b", "b"),
    "1080p": ("bv*[height<=1080]+ba/b[height<=1080]/b", "b[height<=1080]/b"),
    "720p": ("bv*[height<=720]+ba/b[height<=720]/b", "b[height<=720]/b"),
    "480p": ("bv*[height<=480]+ba/b[height<=480]/b", "b[height<=480]/b"),
    "360p (small file)": ("bv*[height<=360]+ba/b[height<=360]/b", "b[height<=360]/b"),
    "Audio only (MP3)": ("ba/b", "ba[ext=m4a]/ba/b"),
}
AUDIO_ONLY = "Audio only (MP3)"

BROWSERS = ["None", "firefox", "chrome", "edge", "brave", "opera", "vivaldi", "chromium"]


class Cancelled(Exception):
    """Raised from a progress hook to stop a running download."""


def app_dir() -> str:
    """Folder the program runs from (next to the .exe when frozen)."""
    if getattr(sys, "frozen", False):
        return os.path.dirname(sys.executable)
    return os.path.dirname(os.path.abspath(__file__))


def _find_tool(name: str) -> Optional[str]:
    """Return the full path of a helper program (ffmpeg, deno) or None."""
    exe = name + ".exe" if os.name == "nt" else name
    candidates = [app_dir(), os.path.join(app_dir(), "tools")]
    bundle = getattr(sys, "_MEIPASS", None)  # PyInstaller temp folder
    if bundle:
        candidates.insert(0, bundle)
    for folder in candidates:
        path = os.path.join(folder, exe)
        if os.path.isfile(path):
            return path
    return shutil.which(name)


def find_ffmpeg() -> Optional[str]:
    """Return the folder holding ffmpeg, or None if it can't be found."""
    path = _find_tool("ffmpeg")
    return os.path.dirname(path) if path else None


def find_deno() -> Optional[str]:
    """Deno runs YouTube's JavaScript challenges; without it some formats are missing."""
    return _find_tool("deno")


def default_download_dir() -> str:
    home = os.path.expanduser("~")
    for name in ("Downloads", "Videos"):
        path = os.path.join(home, name)
        if os.path.isdir(path):
            return path
    return home


@dataclass
class DownloadOptions:
    output_dir: str
    quality: str = "Best quality (video + audio)"
    allow_playlist: bool = False
    subtitles: bool = False
    browser_cookies: str = "None"
    cookies_file: str = ""
    ffmpeg_dir: Optional[str] = field(default_factory=find_ffmpeg)


class _Logger:
    def __init__(self, emit: Callable[[str], None]):
        self.emit = emit

    def debug(self, msg: str) -> None:
        # yt-dlp sends normal info messages through debug() too.
        if msg.startswith("[debug]") or msg.startswith("[download]"):
            return
        self.emit(msg)

    def info(self, msg: str) -> None:
        self.emit(msg)

    def warning(self, msg: str) -> None:
        self.emit("WARNING: " + msg)

    def error(self, msg: str) -> None:
        # Errors that end a download are reported once by download() as "FAILED: ...".
        if not msg.startswith("ERROR:"):
            self.emit(msg)


def build_ydl_opts(
    opts: DownloadOptions,
    log: Callable[[str], None],
    progress: Callable[[dict], None],
    cancel_flag: Callable[[], bool],
) -> dict:
    has_ffmpeg = bool(opts.ffmpeg_dir)
    with_ff, without_ff = QUALITY_FORMATS.get(opts.quality, QUALITY_FORMATS["Best quality (video + audio)"])

    def hook(d: dict) -> None:
        if cancel_flag():
            raise Cancelled()
        progress(d)

    last_pp = [None]

    def pp_hook(d: dict) -> None:
        if cancel_flag():
            raise Cancelled()
        if d.get("status") == "started" and d.get("postprocessor") != last_pp[0]:
            last_pp[0] = d.get("postprocessor")
            log(f"Processing ({last_pp[0]})...")

    ydl_opts: dict = {
        "format": with_ff if has_ffmpeg else without_ff,
        # Audio gets its own name so converting never deletes a video saved earlier.
        "outtmpl": os.path.join(
            opts.output_dir,
            "%(title).150B [%(id)s]" + (" (audio)" if opts.quality == AUDIO_ONLY else "") + ".%(ext)s",
        ),
        "noplaylist": not opts.allow_playlist,
        "windowsfilenames": True,
        "progress_hooks": [hook],
        "postprocessor_hooks": [pp_hook],
        "logger": _Logger(log),
        "noprogress": True,
        "retries": 5,
        "fragment_retries": 5,
        "concurrent_fragment_downloads": 4,
        "ignoreerrors": "only_download" if opts.allow_playlist else False,
    }

    if has_ffmpeg:
        ydl_opts["ffmpeg_location"] = opts.ffmpeg_dir
        if opts.quality == AUDIO_ONLY:
            ydl_opts["postprocessors"] = [
                {"key": "FFmpegExtractAudio", "preferredcodec": "mp3", "preferredquality": "192"}
            ]
        else:
            ydl_opts["merge_output_format"] = "mp4"

    if opts.subtitles:
        ydl_opts.update(
            {"writesubtitles": True, "subtitleslangs": ["en.*", "ur.*", "ar.*", "hi.*"], "subtitlesformat": "srt/best"}
        )
        if has_ffmpeg:
            ydl_opts.setdefault("postprocessors", []).append(
                {"key": "FFmpegSubtitlesConvertor", "format": "srt"}
            )

    deno = find_deno()
    if deno:
        ydl_opts["js_runtimes"] = {"deno": {"path": deno}}

    if opts.cookies_file:
        ydl_opts["cookiefile"] = opts.cookies_file
    elif opts.browser_cookies and opts.browser_cookies != "None":
        ydl_opts["cookiesfrombrowser"] = (opts.browser_cookies,)

    return ydl_opts


def download(
    urls: list[str],
    opts: DownloadOptions,
    log: Callable[[str], None],
    progress: Callable[[dict], None],
    cancel_flag: Callable[[], bool],
) -> tuple[int, int]:
    """Download every URL. Returns (succeeded, failed)."""
    os.makedirs(opts.output_dir, exist_ok=True)
    if not opts.ffmpeg_dir:
        log("Note: ffmpeg was not found, so quality is limited to files that already "
            "contain both video and audio, and MP3 conversion is off.")

    ok = failed = 0
    for i, url in enumerate(urls, 1):
        if cancel_flag():
            break
        log(f"--- [{i}/{len(urls)}] {url}")
        try:
            with yt_dlp.YoutubeDL(build_ydl_opts(opts, log, progress, cancel_flag)) as ydl:
                code = ydl.download([url])
            if code == 0:
                ok += 1
                log("Done.")
            else:
                failed += 1
                log("Finished with errors.")
        except Cancelled:
            log("Cancelled.")
            break
        except yt_dlp.utils.DownloadError as e:
            failed += 1
            if isinstance(getattr(e, "exc_info", (None, None))[1], Cancelled):
                log("Cancelled.")
                break
            log(f"FAILED: {friendly_error(str(e))}")
        except Exception as e:  # noqa: BLE001 - show anything unexpected to the user
            failed += 1
            log(f"FAILED: {e}")
    return ok, failed


def friendly_error(msg: str) -> str:
    msg = msg.replace("ERROR: ", "").split("; please report this issue")[0]
    low = msg.lower()
    if "login" in low or "private" in low or "cookies" in low or "sign in" in low:
        msg += ("\n   Tip: this video needs you to be logged in. Choose your browser under "
                "'Use login from browser' (log in to the site there first), or load a cookies.txt file.")
    elif "unsupported url" in low:
        msg += "\n   Tip: this link isn't a supported video page. Copy the link of the video post itself."
    elif "could not copy" in low and "cookie" in low:
        msg += "\n   Tip: close the browser completely and try again, or use Firefox / a cookies.txt file."
    return msg
