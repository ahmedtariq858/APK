# CoverDate

An Android app that keeps warranties, insurance, documents and other expiry dates in one place and reminds you before they end. It is free, works offline, and has no accounts or ads.

**Status:** version 1.0.1 is ready to upload. Not yet on Google Play.

## Try it

Install [`release/CoverDate-1.0.1.apk`](release/CoverDate-1.0.1.apk) on Android 8.0 or newer. The [release report](docs/PHASE-8-RELEASE-REPORT.md) has the test results and known limits.

## Publish it

Follow the [publishing checklist](docs/PLAY-CONSOLE-CHECKLIST.md). It uses `release/CoverDate-1.0.1.aab` and the pictures and text in `store`. The privacy page is `docs/privacy/index.html`.

## Build it

1. Install the latest stable Android Studio.
2. Choose **Open** and select this folder. Let it download what it asks for, including the Android 37.1 SDK.
3. Pick the **debug** build variant and press **Run**.

From a terminal:

| Command | Result |
|---|---|
| `./gradlew :app:testDebugUnitTest` | Runs all automated tests (needs Java 21) |
| `./gradlew :app:lintTrial` | Runs Android's code checks |
| `./gradlew :app:assembleTrial` | Builds the test APK in `app/build/outputs/apk/trial/` |
| `python3 tools/make_privacy_page.py` | Rebuilds the privacy web page after its text or the support email changes |
| `./gradlew :app:bundleRelease` | Builds the AAB for Google Play in `app/build/outputs/bundle/release/` |
| `./gradlew :app:assembleRelease` | Builds the public version as an APK |
| `node tools/make_store_images.js` | Redraws the store icon and feature graphic (needs Playwright) |

## Where things are

| Folder in `app/src/main/java/.../coverdate` | Contents |
|---|---|
| `domain` | Rules with no Android code: status, dates, prices, search, reminders |
| `data` | Database, photos, settings, backup files and claim pack PDFs |
| `reminders` | The daily check and notifications |
| `ui` | Screens and their view models |
| `di` | Creates the shared objects |

`docs` holds the project documents and `design/prototype` the approved design.

`youtube-tv` is a separate app: YouTube for old Android 4.4 TVs. See [its README](youtube-tv/README.md).

`tv-store` is an app store for Android 4.4 TVs. See [its README](tv-store/README.md).

## Signing

Put `coverdate-upload.jks` and `keystore.properties` in this folder, next to `gradlew`. The build finds them by itself; without them the public version is unsigned. `.gitignore` blocks both. Never share or commit them.
