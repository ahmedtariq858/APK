# Phase 8: Release and Testing Report

**App:** GuestTally 1.0.0, version code 3 (`com.halfmoonsociety.guesttally`)
**Publisher:** HALF MOON SOCIETY LLC
**Date:** 2 January 2027

## Files

| File | Use | SHA-256 |
|---|---|---|
| `release/GuestTally-1.0.0.aab` | Upload to Google Play | `289a21650269778d2d82a8ee4ecd922c16c8d4980ce691778a565bc976dcdf93` |
| `release/GuestTally-1.0.0.apk` | Install directly to try it | `bfb1e4c08f1d29093325fbb93c81420a096f5ea05d3a2a139c7e30356e55fe51` |

Both are signed with the GuestTally upload key. Its SHA-256 certificate fingerprint is
`8b22d9ecf7cf905dbeafa638c836e48bf364c986902fef899745e9b785e5c335`.
The key and its password are not in this repository.

Store pictures, texts, privacy policy and the [upload checklist](../store/upload-checklist.txt) are in the `store` folder.

## Checks on the release files

| Check | Result |
|---|---|
| Automated tests | 72 runs, 0 failures |
| Android Lint | 0 errors, 2 known warnings |
| Signatures | Verified |
| Google's bundletool check of the AAB | Accepted |
| Download size | About 2.4 MB |
| Debugging | Off |
| Internet permission | None |
| Key or password inside the repository or release files | None found |

## Used on emulators

The app was built from the AAB with Google's own tool, then installed fresh.

| Step | Android 8 | Android 14 |
|---|---|---|
| Welcome screens, restore a backup | Pass | Pass |
| All five tabs | Pass | Home and Guests only |
| Save a PDF | Pass | Pass on the second try* |
| Add a gift and mark it thanked | Earlier build | Pass |
| Import families from a spreadsheet | Earlier build | Pass |
| Turn on reminders, with Android's question | Earlier build | Pass, and the daily job is scheduled |
| Data still there after closing the app | Earlier build | Pass |
| Change to Bangla | Pass | Earlier build |
| Company name and support email shown | Pass | Not run |
| GuestTally crashes | None | None |

\* On the first try Android's own file picker froze on the overloaded emulator and left an empty file. GuestTally was still waiting for its answer. The second try worked.

"Earlier build" means it passed in [Phase 6](PHASE-6-PRODUCTION-REPORT.md), before Pro was removed.

## Not tested

- Any physical phone, including speed and battery limits set by phone makers
- A reminder arriving by itself after a night
- Sending a file through WhatsApp or email
- A full Android 16 system
- Google Play's own checks, which run after upload

## Before you publish

- Put the privacy policy online.
- Keep the key and its password in two private places.
- Check that the name GuestTally is free to use as a trademark.

The APK here and a copy from Google Play have different signatures. Save a backup and remove this one before installing from Google Play.

## Every later update

1. Raise `versionCode` in `app/build.gradle.kts`, and change `versionName`.
2. Run the tests, then `./gradlew :app:bundleRelease` with the same key.
3. If the privacy text changed, run `python3 tools/make_strings.py` and `python3 tools/make_privacy_policy.py`, and put the new page online.
