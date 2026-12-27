# Phase 5: Trial APK Report

**App:** CoverDate 0.1.0-trial
**Date:** 27 December 2026
**File:** `trial/CoverDate-0.1.0-trial.apk` (2.4 MB)
**SHA-256:** `614c7b7bc9525f7281b36d57fb6817c12bd609e245d97f4d43de405db01c0438`
**Runs on:** Android 8.0 (API 26) and newer. Targets Android 16 (API 36).
**Signed with:** Android's test key. This file cannot be published on Google Play.

## Install it

1. Copy the APK to your phone, or download it on the phone.
2. Open it. If Android asks, allow your browser or file app to **install unknown apps**.
3. Google Play Protect may warn that it does not know the developer. That is expected for an app outside the Play Store. Choose the option to install anyway only if the file came from this project.
4. Open **CoverDate**.

The trial has its own ID (`io.github.ahmedtariq858.coverdate.trial`), so it can stay installed beside the future Play Store version. Items move between them with a backup file.

**Before installing a later trial build:** save a backup first. It may be signed with a different test key, in which case Android will ask you to uninstall this one, which erases its data.

## Results

### Automated tests: 45 runs, 0 failures

| Area | Runs | Covers |
|---|---|---|
| Rules | 13 | Status limits, leap years, month ends, prices, search, sorting, reminder days, daylight saving |
| Data | 22 | 11 tests on both Android 8 and 16: save, edit, delete, photos, settings, backup, damaged and unsafe backup files, 500 items |
| Reminders | 3 | Correct item, never twice, waits for permission, one daily job |
| Screens | 7 | Onboarding, add, validation, edit, discard, screen recreated, delete, search, every settings screen, reminder link, 200% text |

These use Robolectric, which imitates Android on a computer. Android Lint: 0 errors, 3 minor warnings (two large illustrations, and a newer target version exists).

### This APK on Android emulators

| Check | Android 8.0 | Android 14 |
|---|---|---|
| Installs and opens | Pass | Pass |
| Add or edit an item and save | Pass | Pass, in aeroplane mode |
| Items still there after closing or updating the app | Pass | Pass |
| Notification permission question | Not needed on this version | Pass |
| Photo from gallery | Not run | Pass* |
| Photo from camera | Pass (emulated camera) | Not run, no camera app on emulator |
| Unsaved edit survives Android closing the app, and rotation | Not run | Pass* |
| Search, photo viewer, light and dark | Pass | Dark theme only* |
| Save a backup to a file | Pass, contents checked | Not run, no file picker on emulator |
| Restore from a file | Pass, 6 items and 2 photos | Not run, no file picker on emulator |
| Reminder notification appears for the right item | Pass, and tapping it opens the item | Pass |
| Daily check still scheduled after a restart | Pass | Not run |

\* Run on the build just before this one. The only change since was the "months left" wording fix below.

For the reminder checks I moved the emulator clock and started the daily check by hand. **A check that starts by itself at the chosen hour has not been observed yet**, so please test that on your phone.

No CoverDate crash was recorded in any of these runs.

### Screenshots

Taken from this APK on the Android 8.0 emulator, with sample data: [`trial/screenshots`](../trial/screenshots).

### Permissions inside the APK

Notifications, start after reboot, and keep awake briefly. There is **no internet permission**. Android also lists one internal permission that only the app itself can use.

### Problems found and fixed during testing

| Problem | Fix |
|---|---|
| Screen readers got no name for the main "Add item" button | Name added, and covered by a test |
| A 12 month warranty bought today said "11 months left" | Now counts the last day and says 12 |

## Please check on your phone

These need a real device:

- [ ] Take a photo of a receipt with your camera, and check it is readable.
- [ ] Add an item that ends in **8 days** with the "7 days before" reminder. It should arrive tomorrow around the chosen time.
- [ ] Leave the phone unused overnight, as some brands stop background apps.
- [ ] Try your usual font size, dark mode and language.
- [ ] Scroll and open screens. Do they feel quick?
- [ ] Save a backup, delete an item, then restore.
- [ ] If you use TalkBack, add an item with it on.

## Known limitations

- Not yet run on a physical phone, or on an Android 16 device. Speed could not be judged on the slow emulator.
- Reminders come on the right day near the chosen hour, not at an exact minute.
- If you add an item after the daily check, and its reminder is due that same day, the reminder comes the next day.
- Renewal history, claim pack PDF and app lock are planned for v1.0.
- English only. Backup files are not encrypted.
- Help shows no support address yet, and the privacy text is a draft.
