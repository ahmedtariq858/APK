# CoverDate

An Android app that keeps warranties, insurance, documents and other expiry dates in one place and reminds you before they end. It is free, works offline, and has no accounts or ads.

**Status:** version 1.0.0, all planned features built, waiting for approval. Not yet on Google Play.

## Try it

Install [`trial/CoverDate-1.0.0-test.apk`](trial/CoverDate-1.0.0-test.apk) on Android 8.0 or newer. The [trial report](docs/PHASE-5-TRIAL-REPORT.md) has the install steps, and the [production report](docs/PHASE-6-PRODUCTION-REPORT.md) has the latest test results and known limits.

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
| `./gradlew :app:assembleRelease` | Builds the public version, unsigned until Phase 8 |

## Where things are

| Folder in `app/src/main/java/.../coverdate` | Contents |
|---|---|
| `domain` | Rules with no Android code: status, dates, prices, search, reminders |
| `data` | Database, photos, settings, backup files and claim pack PDFs |
| `reminders` | The daily check and notifications |
| `ui` | Screens and their view models |
| `di` | Creates the shared objects |

`docs` holds the project documents and `design/prototype` the approved design.

## Signing

The test APK uses Android's test key. The release key will be created in Phase 8. Never commit a keystore or password; `.gitignore` already blocks the usual file names.
