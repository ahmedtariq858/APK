# Video Downloader for Windows and Android

> **Android (mobile) version:** see [android/README.md](android/README.md). Get the APK from the [android-latest release](https://github.com/ahmedtariq858/APK/releases/tag/android-latest).

A simple Windows program to save videos from **YouTube, Facebook, Telegram (public channels), Instagram, TikTok, X/Twitter, Vimeo** and 1000+ other sites. It's built on [yt-dlp](https://github.com/yt-dlp/yt-dlp).

## Features
- Paste one link or many (one per line) and press **Download**
- Quality: Best, 1080p, 720p, 480p, 360p, or **Audio only (MP3)**
- Download a whole playlist or channel
- Subtitles
- Use your browser login for private or members-only videos (Facebook groups and similar)
- Progress bar, speed and time left, and a Cancel button
- Comes with ffmpeg (joins HD video and audio, converts to MP3) and Deno (needed for full YouTube quality)

## Get the .exe
1. On GitHub, open the **Actions** tab, then **Build Windows app**, then the latest green run.
2. Download **VideoDownloader-windows** under *Artifacts* and unzip it.
3. Run `VideoDownloader.exe`. Keep the `_internal` and `tools` folders next to it.

> Windows SmartScreen may warn the first time because the app isn't signed. Click **More info**, then **Run anyway**.

To publish a release zip, push a tag such as `v1.0.0`.

## Which links work
| Site | What to paste |
|---|---|
| YouTube | `https://www.youtube.com/watch?v=...`, Shorts, playlists |
| Facebook | the video or reel link (`facebook.com/.../videos/...`, `fb.watch/...`) |
| Telegram | a post in a **public** channel: `https://t.me/channelname/123` |
| Instagram / TikTok / X | the post link |

**Private videos** (a private Facebook group, a members-only video and so on): log in to the site in Firefox, choose `firefox` under *Use login from browser*, then download.
Chrome and Edge lock their cookies while they're open. Close the browser completely first, or export a `cookies.txt` file with a browser extension and load that instead.

**Telegram private chats and groups** can't be downloaded this way because they need your Telegram account. In Telegram Desktop, right-click the video and choose **Save As**.

## Run or build it yourself
- Run from source (needs Python 3.10+): double-click `video_downloader/run_from_source.bat`
- Build the exe on your PC: put `ffmpeg.exe` and `deno.exe` in `video_downloader/tools/`, then run `video_downloader/build_windows.bat`

## Keeping it working
Sites change often, and yt-dlp releases fixes almost every week. If downloads start failing, rebuild the app: open **Actions**, choose **Build Windows app**, then **Run workflow**. The new build uses the latest yt-dlp.

## Please note
Only download videos you own or have permission to download, and follow each site's terms of service.
