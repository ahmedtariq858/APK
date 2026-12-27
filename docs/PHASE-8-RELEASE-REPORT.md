# Phase 8: Release and Testing Report

**App:** CoverDate 1.0.0, version code 2 (`io.github.ahmedtariq858.coverdate`)
**Date:** 27 December 2026

## Files

| File | Use | SHA-256 |
|---|---|---|
| `release/CoverDate-1.0.0.aab` | Upload to Google Play | `7d3df3685469833bcca002775e985ef9e421cb482399a804fedeaf9ea9d36adf` |
| `release/CoverDate-1.0.0.apk` | Install directly for testing | `b569ed7fb9278913c0743b6726966da07c9637bc14cf56b8df13c25c5461e752` |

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

An app was built from the AAB with Google's bundletool, installed fresh on an Android 8 emulator and used: welcome screens, restore from a file, item details, renew screen, claim pack, adding an item and settings. There were no crashes. The store screenshots come from that run.

Earlier phases also tested app lock, reminders and upgrades, on Android 8 and 14. See the [Phase 6](PHASE-6-PRODUCTION-REPORT.md) and [Phase 7](PHASE-7-COMPLIANCE-REPORT.md) reports.

## Not tested

- Any physical phone, including speed, battery limits set by phone makers, and the real camera
- Fingerprint and face unlock (the PIN was tested)
- Sending a claim pack to another app, because the emulator had none
- A full Android 16 system
- Google Play's own checks, which run after upload

## Known limits

- No support email in the app or privacy policy yet. They link to the GitHub questions page.
- English only.
- The privacy page must be switched on in GitHub before the store listing is complete.

## Notes for the test APKs

`CoverDate-1.0.0.apk` installs beside the earlier test app, because the test app has a different ID. To move your items, save a backup in the test app and restore it in the new one. A copy later installed from Google Play has Google's signature, so save a backup and remove this one first.
