# Phase 8: Release and Testing Report

**App:** CoverDate 1.0.2, version code 4 (`com.advisorsllc.coverdate`)
**Date:** 30 December 2026

## Files

| File | Use | SHA-256 |
|---|---|---|
| `release/CoverDate-1.0.2.aab` | Upload to Google Play | `52fdd4b8240f050e294edb601494e4b46ac57fb34310eee20a27c5319c500136` |
| `release/CoverDate-1.0.2.apk` | Install directly for testing | `8a7a751d1e8e132920224b45eba456dbbeaf81bbccb57448036ecedc20167be8` |

Both are signed with the CoverDate upload key. Its SHA-256 certificate fingerprint is:
`67:4D:62:B3:BE:BD:DF:60:60:02:35:E0:46:DD:8C:CC:CB:38:30:3F:2B:09:8D:A0:85:85:7A:20:88:F8:E8:4B`

The key and its password are not in this repository.

## Tests on the release version

| Check | Result |
|---|---|
| Automated tests | 67 runs, 0 failures |
| Android Lint | 0 errors, 3 minor warnings |
| Signatures of the AAB and APK | Verified |
| Google's bundletool check of the AAB | Accepted |
| Debugging | Off |
| Permissions | Notifications, app lock, keep awake, start after reboot. No internet |

**Version 1.0.2** changes the app ID to `com.advisorsllc.coverdate` and names 04 ADVISORS LLC in the privacy policy. It was installed fresh on the Android 8 emulator, and a backup from the old app restored correctly.

**Version 1.0.1** only adds the support email to Help and the privacy policy. It was installed over 1.0.0 on the Android 8 emulator, kept all items, and showed the email in Help.

For 1.0.0, an app was built from the AAB with Google's bundletool, installed fresh on an Android 8 emulator and used: welcome screens, restore from a file, item details, renew screen, claim pack, adding an item and settings. There were no crashes. The store screenshots come from that run.

Earlier phases also tested app lock, reminders and upgrades, on Android 8 and 14. See the [Phase 6](PHASE-6-PRODUCTION-REPORT.md) and [Phase 7](PHASE-7-COMPLIANCE-REPORT.md) reports.

## Not tested

- Any physical phone, including speed, battery limits set by phone makers, and the real camera
- Fingerprint and face unlock (the PIN was tested)
- Sending a claim pack to another app, because the emulator had none
- A full Android 16 system
- Google Play's own checks, which run after upload

## Known limits

- English only.
- The privacy page must be switched on in GitHub before the store listing is complete.

## Notes for the test APKs

`CoverDate-1.0.2.apk` installs beside every earlier CoverDate app, because the app ID changed. To move your items, save a backup in the old app and restore it in the new one. A copy later installed from Google Play has Google's signature, so save a backup and remove this one first.
