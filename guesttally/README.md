# GuestTally

An offline Android app for planning a wedding or any other event: one guest list with a separate reply for each function, headcounts, seating, budget and tasks. English and Bangla.

- Kotlin, Jetpack Compose, Material 3, Room, DataStore, Navigation Compose
- Android 8.0 (API 26) and newer, targets Android 16 (API 36)
- No internet permission, no ads, no accounts

## Build

Needs JDK 21 and the Android SDK. Open this folder (`guesttally`) in Android Studio, or run:

```
./gradlew :app:testDebugUnitTest   # all tests
./gradlew :app:assembleTrial       # app/build/outputs/apk/trial/app-trial.apk
```

A Play Store build needs a private signing key in `keystore.properties`. That file is never committed.

## Where things are

| Folder | What it holds |
|---|---|
| `app/src/main/java/com/guesttally/app/domain` | Rules and calculations, with no Android code |
| `app/src/main/java/com/guesttally/app/data` | Database, settings, backup files |
| `app/src/main/java/com/guesttally/app/ui` | Screens and their view models |
| `app/src/test` | Unit, data and screen tests |
| `tools/strings.txt` | Every text in both languages. Run `python3 tools/make_strings.py` after editing it |
| `docs` | Requirements and reports for each phase |
| `trial` | The Trial APK, example data and screenshots |

The font is Anek Bangla, under the SIL Open Font License.
