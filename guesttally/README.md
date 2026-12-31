# GuestTally

An Android app for planning a wedding or any other event: one guest list with a separate reply for each function, headcounts, seating, budget, tasks, gifts and reminders. It works offline, in English and Bangla. A one-time Pro purchase adds more events, PDF reports and spreadsheets.

- Kotlin, Jetpack Compose, Material 3, Room, DataStore, Navigation Compose
- Android 8.0 (API 26) and newer, targets Android 16 (API 36)
- No ads, accounts or tracking code. Internet access is there only for Google Play Billing, which handles the Pro purchase

## Build

Needs JDK 21 and the Android SDK. Open this folder (`guesttally`) in Android Studio, or run:

```
./gradlew :app:testDebugUnitTest   # all tests
./gradlew :app:assembleTrial       # test APK, in app/build/outputs/apk/trial
./gradlew :app:bundleRelease       # the file for Google Play, unsigned without a key
```

A Play Store build needs a private signing key in `keystore.properties`. That file is never committed.

Pro needs a one-time product with the ID `guesttally_pro` in Play Console. The test APK has a stand-in that turns Pro on for free, kept in `app/src/trial` so it cannot reach the public build.

## Where things are

| Folder | What it holds |
|---|---|
| `app/src/main/java/com/guesttally/app/domain` | Rules and calculations, with no Android code |
| `app/src/main/java/com/guesttally/app/data` | Database, settings, backup files |
| `app/src/main/java/com/guesttally/app/ui` | Screens and their view models |
| `app/src/main/java/com/guesttally/app/files` | PDF reports and spreadsheet words |
| `app/src/main/java/com/guesttally/app/reminders` | The daily reminder |
| `app/src/play` | The Google Play purchase |
| `app/src/test`, `app/src/testDebug` | Unit, data and screen tests |
| `tools/strings.txt` | Every text in both languages. Run `python3 tools/make_strings.py` after editing it |
| `docs` | Requirements and reports for each phase |
| `trial` | The test APKs, example data and screenshots |

The font is Anek Bangla, under the SIL Open Font License.
