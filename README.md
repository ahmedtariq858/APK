# CoverDate

An Android app that keeps warranties, insurance, documents and other expiry dates in one place and reminds you before they end. It is free, works offline, and has no accounts or ads.

**Status:** trial version 0.1.0. Not yet on Google Play.

## Try it

Install [`trial/CoverDate-0.1.0-trial.apk`](trial/CoverDate-0.1.0-trial.apk) on Android 8.0 or newer. See the [trial report](docs/PHASE-5-TRIAL-REPORT.md) for steps, test results and known limits.

## Build it

1. Install the latest stable Android Studio.
2. Choose **Open** and select this folder. Let it download what it asks for, including the Android 37.1 SDK.
3. Pick the **debug** build variant and press **Run**.

From a terminal:

| Command | Result |
|---|---|
| `./gradlew :app:testDebugUnitTest` | Runs all automated tests (needs Java 21) |
| `./gradlew :app:lintTrial` | Runs Android's code checks |
| `./gradlew :app:assembleTrial` | Builds the trial APK in `app/build/outputs/apk/trial/` |

## Where things are

| Folder in `app/src/main/java/.../coverdate` | Contents |
|---|---|
| `domain` | Rules with no Android code: status, dates, prices, search, reminders |
| `data` | Database, photos, settings and backup files |
| `reminders` | The daily check and notifications |
| `ui` | Screens and their view models |
| `di` | Creates the shared objects |

`docs` holds the project documents and `design/prototype` the approved design.

## Signing

The trial APK uses Android's test key. The release key will be created in Phase 8. Never commit a keystore or password; `.gitignore` already blocks the usual file names.
