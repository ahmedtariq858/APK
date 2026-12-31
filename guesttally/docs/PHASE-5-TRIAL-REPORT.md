# Phase 5: Trial APK Report

**App:** GuestTally 0.1.0-trial
**Date:** 31 December 2026
**File:** `trial/GuestTally-0.1.0-trial.apk` (2.5 MB)
**SHA-256:** `224ec1454fa443be73aa1a472a35ee1c75318b4c68c4ed3225f35eaa767dcc36`
**Runs on:** Android 8.0 (API 26) and newer. Targets Android 16 (API 36).
**Signed with:** Android's test key. This file cannot be published on Google Play.

## Install it

1. Copy the APK to your phone, or download it on the phone.
2. Open it. If Android asks, allow your browser or file app to **install unknown apps**.
3. Google Play Protect may warn that it does not know the developer. That is expected for an app outside the Play Store.
4. Open **GuestTally**.

**To try it with ready-made data:** copy `trial/example-event-english.zip` or `trial/example-event-bangla.zip` to the phone. In the app choose **Settings → Back up and restore → Choose a backup file**. This replaces everything in the app. The people in it are invented.

The package ID `com.guesttally.app` is temporary and changes when the company details arrive. **Before installing a later trial build, save a backup.** It may have a different ID or test key, so your data would not carry over by itself.

## Results

### Automated tests: 51 runs, 0 failures

| Area | Runs | Covers |
|---|---|---|
| Rules | 8 | Headcounts, seats, money, Bangla digits, input checks |
| Data | 17 | On Android 8 and 16: replies, seating, costs, tasks, deletes, backup, damaged backups. Also 1,000 households with 10 functions |
| Forms | 3 | Full storage loses nothing, typed text survives Android closing the app |
| Journeys and navigation | 14 | Every feature from first launch to deleting the last event, backup and restore, both languages |
| Screens | 7 | 11 screens each in light, dark, English, Bangla, 200% text on a small phone, landscape and tablet. Every button is checked for size and a screen reader name |
| App | 2 | No permissions, and every text exists in both languages |

These use Robolectric, which imitates Android on a computer. Android Lint: 0 errors, 5 minor warnings, 1 hint.

### On Android emulators

| Check | Android 8.0 | Android 14 |
|---|---|---|
| Installs and opens | Pass | Pass |
| Works in aeroplane mode | Pass | Pass |
| Create an event | Pass* | Pass |
| Add guests and record a reply | Pass* | Not run |
| Data still there after closing the app | Pass* | Pass |
| Save a backup file | Pass* | Not run |
| Restore a backup file | Pass* | Pass |
| All five tabs, and changing to Bangla | Pass* | Pass |
| Rotation | Pass* | Not run |
| Dark theme | Not run | Pass |
| Installing over an older build keeps data and language | Pass | Not run |

\* Run on the build just before this one. The only change since was the width of the text on the countdown card.

No GuestTally crash was recorded in any of these runs.

### Permissions inside the APK

None that reach your phone's data, and **no internet permission**. Android lists one internal permission that only the app itself can use.

### Problems found and fixed during testing

| Problem | Fix |
|---|---|
| Circles in five icons were drawn as halves | Icons redrawn |
| Screen readers got no name for the main Add buttons | Names added, covered by a test |
| The app could show "New event" again right after creating one | It now waits for the new event |
| Tab names were cut off at the largest text size | Tab names stop growing before that |
| Artwork made the countdown text hard to read at large sizes | Artwork fades and the text keeps clear |

### Seen once and not explained

On the first Android 8 run, "Rahim and Sara" was saved as "Rahim and S". The emulator was overloaded. It did not happen again in 11 further tries, or in a test that types faster than the screen redraws. Please watch for it.

## Please check on your phone

- [ ] Type names quickly with your own keyboard, in English and Bangla. Are any letters lost?
- [ ] Scroll the guest list and switch tabs. Does it feel quick?
- [ ] Ask someone who reads Bangla daily to check the wording.
- [ ] Tap **Call** on a family with a phone number. Your dialler should open with the number.
- [ ] Save a backup, delete a family, then restore.
- [ ] Try your usual font size and dark mode.
- [ ] If you use TalkBack, add a family with it on.

## Differences from the approved plan

- Tasks can be edited and deleted, and an event can be renamed. Both were needed to fix typing mistakes.
- The first screen also offers **Restore from a backup file**, for people changing phones.
- Tapping **Invited** again takes it back.
- Costs have no vendor or function field, and tasks have no notes or function field.

## Known limitations

- Not yet run on a physical phone. Speed could not be judged on the slow emulators.
- Function names you type, such as "Gaye holud", are not translated when you change language.
- The gift list and the Pro purchase are planned for v1.0. The trial unlocks everything it contains.
- Backup files are not encrypted, and include names and phone numbers.
- No reminders or notifications. The app never sends anything to guests.
- Help shows no support address yet, and the privacy text is a draft.
