# Phase 6: Production Report

**App:** GuestTally 1.0.0
**Date:** 31 December 2026
**Test file:** `trial/GuestTally-1.0.0-test.apk` (2.7 MB)
**SHA-256:** `e91c79c8bf5b829dfdad8d4cf1904b1a888e8d5f7446861af286f21dff61ec5a`

The test file uses the same code and optimisation as the public version, except for the shop. Google Play does not know the test file, so **its "Buy" button is free** and turns Pro on at once. The public version uses Google Play and contains none of that test code. The test file installs as an update over the 0.1.0 trial and keeps your data. It cannot be published.

> **Changed on 2 January 2027, after this report:** the app is now completely free. Pro, Google's payment library and the internet permission were removed, and all features are open to everyone. The package name is now `com.halfmoonsociety.guesttally`. The parts below about Pro and internet access describe the earlier build.

## New features

| Feature | How it works | Free or Pro |
|---|---|---|
| Gifts | A row on Home. Note who gave what, and tick when you have thanked them | Free |
| Reminders | Off until you turn them on. One message a day, only when a task or payment is due today or tomorrow | Free |
| PDF lists | Guest, seating and budget lists to share, save or print. Phone numbers and notes are left out | Pro |
| Spreadsheets | Export guests as CSV, or add families from one. Existing families are not changed | Pro |
| More than one event | The free app keeps one event, with no limit on guests | Pro |

Pro is one payment, not a subscription. It keeps working offline. Events you already have always stay open, even without Pro.

## Problems found and fixed

| Found | Fix |
|---|---|
| A name such as `-2+3` could run as a formula when a spreadsheet program opened the exported file | Such names are now marked as plain text |
| The title on the Pro screen ran over the artwork | Narrower title |
| The licence list missed the new libraries | Added |
| Two tests sometimes failed on a busy computer | They looked at the wrong part of the screen. They now check the right one. The app was correct |

## Security review

| Area | Result |
|---|---|
| Internet | **Changed since the trial.** Google's payment library adds internet access. The app's own code sends nothing. If you never open the Pro screen, the app never contacts Google Play |
| What Google receives | Google Play handles payments. Its library can also send Google technical usage data. This must be declared in Data Safety in Phase 7, so **the app must not claim "no data collected"** without that check |
| Permissions | Notifications (asked only when you turn on reminders), internet and network state, Google Play payment, start after reboot, keep awake. None reach contacts, photos or location |
| Open to other apps | Only the main screen. Library parts are private or limited to Android itself |
| Shared files | Another app can read only the file you choose to share. It is deleted at a later start |
| Imported files | Size and content are checked. A bad file changes nothing |
| Automatic cloud backup | Off for all app data |
| Logs | The app's own code writes none. No guest names appeared in Android's log during the public build's run |
| Debug code | The public build is not debuggable, and the test shop is not in it |

**Known and accepted:** backups, PDFs and spreadsheets are not encrypted. Someone with a modified phone could unlock Pro without paying, because there is no server to check it.

There is no crash reporting service. Google Play shows crash reports from users who share them with developers.

## Libraries

New: WorkManager (reminders) and Google Play Billing (Pro), both on their latest version. There are no advertising or tracking libraries. Google's payment library brings its own technical reporting part, as described above.

**Known vulnerabilities: none found** for the libraries in the public build, checked at osv.dev on 31 December 2026. Two old libraries with known problems were included to test the lookup, and both were flagged. Repeat this before each release.

## Tests

### Automated: 80 runs, 0 failures, twice in a row

| Area | Runs |
|---|---|
| Rules and forms | 11 |
| Data, including the upgrade from the trial and 1,000 households with 10 functions | 23 |
| PDF and spreadsheet files | 8 |
| Reminders | 3 |
| Pro purchase, with an imitation of Google Play: paid, pending, cancelled, refunded, offline | 7 |
| Journeys and navigation | 19 |
| Screens in light, dark, Bangla, 200% text, landscape and tablet | 7 |
| Permissions and texts | 2 |

Android Lint: 0 errors, 2 known warnings. One says a newer Android version exists to target. The other says older phones ignore one language setting.

### On emulators

| Check | Android 8 | Android 14 |
|---|---|---|
| Installs over the 0.1.0 trial and keeps data and language | Yes* | Yes |
| Free limit appears, and the test purchase turns Pro on | Yes* | Yes |
| PDF saved, opened and read back correctly | All three* | Guest list |
| PDF offered to other apps | No app there to receive it | Yes, Bluetooth and Print |
| Export and import a spreadsheet | Yes* | Not run |
| Add a gift and mark it thanked | Yes* | Only opened the form |
| Reminder permission question | Not used by Android 8 | Yes |
| Reminder shows the right message | Yes*, English | Yes, Bangla |
| Public version opens, restores a backup, and explains that Google Play cannot be reached | Yes* | Not run |

\* Run on the build just before the final one. The only change since was the licence list.

For the reminder, Android had scheduled the right time, and I then told it to run that job early. **A reminder arriving by itself after a night is not tested.**

No GuestTally crash was recorded. The slow Android 14 emulator's own system screens froze a few times.

**Speed:** the app opened in about 5 seconds on the Android 8 emulator, which is many times slower than a phone. The goal of under 2 seconds can only be checked on a real phone.

## Please check on your phone

- [ ] Save a backup, then install over the trial. Your data should still be there.
- [ ] Add a gift, and tick it as thanked.
- [ ] Turn on reminders with a task due tomorrow, and leave the phone overnight.
- [ ] Get Pro (free in this file), then send a PDF to yourself by WhatsApp or email.
- [ ] Judge the speed, and read the Bangla texts.

## Still open

- **Company details:** company or developer name, package name and support email. The package name can never change after publication.
- **Pro price:** you set it in Play Console, with the product ID `guesttally_pro`. It needs a payments profile.
- **A real Google Play purchase is not tested.** It can only be tested after the app and product exist in Play Console.
- **Privacy policy:** the text in the app is a draft until Phase 7.
- Not yet run on a physical phone, or on a full Android 16 system.
