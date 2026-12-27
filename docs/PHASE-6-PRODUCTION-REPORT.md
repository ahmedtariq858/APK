# Phase 6: Production Report

**App:** CoverDate 1.0.0
**Date:** 27 December 2026
**Test file:** `trial/CoverDate-1.0.0-test.apk` (2.4 MB)
**SHA-256:** `d263f8e5d9981ba774acfd1cc6c5080f8dbd0a7ee64d8c3ac54a8a387482e720`

The test file has the same code and optimisation as the public version. It differs in its ID (ending in `.trial`), version label and test signature, so it installs as an update over the trial and keeps your items. It cannot be published. The public version is signed in Phase 8.

## New features

| Feature | How it works |
|---|---|
| Renew | Suggests the next yearly date, which you can change. The old end date is kept under "Renewal history", and reminders start again |
| Claim pack | Makes an A4 PDF with the item's details and one photo per page, then opens Android's share menu. Notes are left out |
| App lock | Uses the phone's own fingerprint, face or PIN. Asks when the app starts, or after a minute away. Hides the app in the recent apps list |

App lock depends on the phone's lock. If the phone's lock is removed, app lock stops asking, because otherwise you could be shut out of your own items for good.

## Fixes and improvements

| Found | Fix |
|---|---|
| Restoring a large backup saved items one by one | Items are now saved in whole lists |
| A restore interrupted by closing the app left temporary files behind | Cleared at the next start |
| A full phone could close the app when deleting an item or changing a setting | Delete and renew show a message; a setting stays as it was |
| A failed reminder check waited a full day | Android now tries again sooner |
| The licence list missed three small libraries | Added |

There is no crash reporting service, because that would need internet access. Google Play shows crash reports from users who share them with developers.

## Security review

| Area | Result |
|---|---|
| Internet | No permission, so the app cannot send anything itself |
| Permissions | Notifications, start after reboot, keep awake, and `USE_BIOMETRIC` for app lock (new, no question shown) |
| Open to other apps | Only the main screen. Library parts are private or limited to Android itself |
| Shared files | Another app can read only the one PDF you send, or write one camera photo |
| Backup files | Checked before use. Damaged, oversized or unsafe files change nothing |
| Logs | The app's own code writes none |
| Debug code | The public build is not debuggable and contains no test code |

**Known and accepted:** backup files and PDFs are not encrypted, and the database relies on Android's own app protection and phone encryption. On Android 12 and older, app lock also blocks screenshots.

## Libraries

All libraries are from Google, JetBrains or Square (Okio), plus the small JSpecify labels, and use the Apache 2.0 licence. The ones chosen directly from Google are on their latest stable version. None is for ads, tracking, payments or accounts, and no new library was added in this phase.

**Known vulnerabilities: none found.** All 148 libraries in the public build were checked against the public list at osv.dev on 27 December 2026. Two old libraries with known problems were checked too, and both were flagged, so the lookup works. New problems can be reported later, so repeat this before each release.

## Tests

### Automated: 65 runs, 0 failures

| Area | Runs | New in this phase |
|---|---|---|
| Rules | 15 | App lock timing, renewal suggestions |
| Data, on Android 8 and 16 | 36 | Upgrade from the trial's database, renewal, history in backups, PDF contents, clean-up |
| Reminders | 3 | |
| Screens | 11 | Renew, claim pack, lock hides everything and keeps typed text, no lock-out |

Android Lint: 0 errors, 3 minor warnings, the same as in the trial.

### On emulators

| Check | Android 8 | Android 14 |
|---|---|---|
| Installs over the 0.1.0 trial and keeps the items | Yes | Yes |
| App lock asks for the PIN on every fresh start | Yes | Yes, 7 starts out of 7 |
| Refusing the PIN, or rotating the locked screen, shows no items | Refusing only | Yes |
| Lock returns after a minute away, not after 10 seconds | Yes | Not tested |
| Half-typed form is still there after unlocking | Yes | Not tested |
| Opening an item from a reminder stays behind the lock | Yes, by sending the same request a reminder sends | Not tested |
| Restore through the real file picker | Yes | Yes |
| Renew, and history shown | Yes | Yes |
| Claim pack PDF opens and has the right text and photo | Yes | Not tested |
| Restore a file with 500 items and 5 photos | 26 seconds, was 41 | Not tested |
| Memory with 500 items | 37 MB | Not measured |

One earlier Android 14 start appeared to show Settings without asking. My test script was re-reading an old screen capture. With that corrected, the same steps locked three times in a row.

These emulators run without hardware help, so they are many times slower than a phone. Use the times only to compare before and after. Scrolling smoothness could not be judged on them.

The longer lock checks, renewal on Android 14 and the PDF check ran on a build from earlier in this phase. The final file differs only in the fixes for text boxes, restore and clean-up, and the licence list. The final file itself was checked for upgrade, start lock, restore, renewal and the claim pack screen.

A claim pack with five very detailed photos can reach about 10 MB, which most email services accept.

No CoverDate crash was recorded.

**One question from the trial is answered:** the daily check started by itself at exactly 10:00 with the app in the background, and showed the right reminder.

## Please check on your phone

- [ ] Install over the trial. Your items should still be there. Save a backup first.
- [ ] Turn on app lock and open the app with your **fingerprint or face**. Emulators could only test the PIN.
- [ ] Share a claim pack by email or chat, and open the PDF. The emulator had no app to receive it, so sending is untested.
- [ ] Type quickly in the name and search boxes, and check that no letters go missing. Letters were lost on the slow Android 14 emulator. Android's log showed the overloaded emulator dropping key presses. I also made the text boxes update more directly as a precaution, but only a real phone can settle it.
- [ ] Leave a reminder due overnight. Some phone brands stop background apps.
- [ ] Judge the speed. Emulators here are too slow to tell.

## Still open

- **Support email:** needed for the Help screen and Google Play.
- **Privacy policy:** the in-app text is a draft until Phase 7.
- Not yet run on a physical phone, or on a full Android 16 system.
- English only.
