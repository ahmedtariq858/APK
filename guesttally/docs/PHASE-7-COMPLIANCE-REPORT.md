# Phase 7: Google Play Compliance Report

**App:** GuestTally 1.0.0 (`com.halfmoonsociety.guesttally`), by HALF MOON SOCIETY LLC
**Checked:** 2 January 2027, against Google's help pages

This is a careful check, not a promise. Google makes the final decision.

| Policy | How GuestTally meets it |
|---|---|
| User data | Everything stays on the phone. The app has no internet permission, so its own code and libraries cannot send data |
| Privacy policy | In the app under Settings, and ready as a web page. **It still has to be put online** |
| Data safety | See the answers below |
| Permissions | Notifications (asked only when reminders are turned on), start after reboot, keep awake, see the network state. No contacts, photos, location, calls or messages |
| Target Android version | Targets Android 16 (API 36), which Google has required since 31 August 2026 |
| 16 KB memory pages | All 64-bit library files are built for it |
| Content rating | No violence, sexual content, gambling, drugs, bad language, chat or purchases |
| Target audience | Adults, 18 and over. Not directed to children |
| Advertising | No ads and no advertising ID |
| Libraries (SDKs) | 147 parts, all from Google, JetBrains, Square or the JSpecify project. None for ads, tracking or payments. None has a known vulnerability at osv.dev |
| Copyright | The icon and artwork were drawn for this app. The font is Anek Bangla, under the SIL Open Font License, and the licences are shown in the app. The example people are invented |
| Account deletion | The app has no accounts |
| Quality | See the [release report](PHASE-8-RELEASE-REPORT.md) |

The name "GuestTally" has not been checked against registered trademarks. Search for it before publishing.

## Data safety answers

| Question | Answer | Why |
|---|---|---|
| Does your app collect or share any of the required user data types? | **No** | Google does not count data that is used only on the phone. Files leave only when the user chooses to save or share them, which Google treats as the user's own action |

Change this answer before adding ads, payments, accounts, analytics or anything that uses the internet.

## Content rating and audience answers

- **Category:** utility, productivity, communication or other. Not a game.
- **Every question about violence, fear, sexual content, bad language, drugs, gambling, user chat, location sharing and digital purchases:** No.
- **Target age:** 18 and over only.

Google's pages used: [User data](https://support.google.com/googleplay/android-developer/answer/10144311), [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469), [Target API level](https://support.google.com/googleplay/android-developer/answer/11926878), [Content ratings](https://support.google.com/googleplay/android-developer/answer/188189), [Account requirements](https://support.google.com/googleplay/android-developer/answer/13628312).
