# Video Downloader for Android

An Android app that saves videos from **YouTube, Facebook, public Telegram channels, Instagram, TikTok, X** and many other sites. Like the Windows app, it uses [yt-dlp](https://github.com/yt-dlp/yt-dlp), which runs inside the app through [youtubedl-android](https://github.com/JunkFood02/youtubedl-android). ffmpeg is included too.

## Install on your phone
1. On the phone, open **https://github.com/ahmedtariq858/APK/releases/tag/android-latest**
2. Download **VideoDownloader-arm64.apk**. That fits almost every phone from the last 6–7 years. For a very old phone, use `arm32`. If you're not sure, use `universal` (bigger, but works everywhere).
3. Open the file. If Android asks, allow **Install unknown apps** for your browser, then tap **Install**.

### ফোনে ইনস্টল করার নিয়ম
1. ফোনে এই লিংকটি খুলুন: **https://github.com/ahmedtariq858/APK/releases/tag/android-latest**
2. **VideoDownloader-arm64.apk** ডাউনলোড করুন। বেশিরভাগ ফোনে এটাই চলবে। খুব পুরনো ফোন হলে `arm32` নিন, আর নিশ্চিত না হলে `universal` নিন।
3. ফাইলটি খুলুন। ফোন অনুমতি চাইলে **Install unknown apps** চালু করুন, তারপর **Install** চাপুন।

## How to use
- **Easiest way:** in YouTube, Facebook or Telegram tap **Share**, then **Video Downloader**. The link is filled in for you. Choose the quality and tap **Download**.
- Or copy the link, open the app, tap **Paste**, then **Download**.
- Downloads keep going in the background, and a notification shows the progress.
- Files are saved in **Download/VideoDownloader**, and they show up in your Gallery or file manager.
- The app updates its download engine (yt-dlp) by itself once a day. You can also tap **⋮ → Update download engine**.
- The app follows your phone's language (English or Bengali).

## What can't be downloaded
- Private or login-only videos, such as private Facebook groups or members-only videos.
- Videos in Telegram **private** chats and groups. Save those inside the Telegram app instead.

## Signing (optional, for smooth updates)
Without signing secrets, each GitHub build is signed with a new temporary key. To install a newer build, **uninstall the old app first**. To make new versions install over old ones, add these repository secrets (Settings → Secrets and variables → Actions):

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_B64` | your keystore file, base64-encoded |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | key alias |

Create a keystore once with `keytool -genkeypair -keystore release.jks -alias videodownloader -keyalg RSA -keysize 4096 -validity 36500`, then run `base64 -w0 release.jks`. Keep the file safe and never commit it.

## Build it yourself
Needs JDK 17 and the Android SDK. In this folder, run `./gradlew assembleRelease`. The APKs end up in `app/build/outputs/apk/release/`.
