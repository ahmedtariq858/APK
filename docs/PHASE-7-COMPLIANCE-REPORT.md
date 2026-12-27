# Phase 7: Google Play Compliance Report

**App:** CoverDate 1.0.0 (`io.github.ahmedtariq858.coverdate`)
**Policies read:** 27 December 2026, on Google's own help pages
**Result:** no conflict found in the app. The steps under "What you must do" are still open.

Google makes the final decision, so approval cannot be guaranteed.

## Policy check

| Policy | What Google asks | CoverDate | Status |
|---|---|---|---|
| [Target API](https://developer.android.com/google/play/requirements/target-sdk) | New apps must target Android 16 (API 36) since 31 August 2026 | Targets API 36 | Met |
| [User data](https://support.google.com/googleplay/android-developer/answer/10144311) | A privacy policy in the app and on a public web page, even with no data collected | In the app. Web page is ready but **not online yet** | Open |
| [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469) | Every app completes the form | Answers below | Phase 8 |
| [Permissions](https://support.google.com/googleplay/android-developer/answer/9888170) | Only what the app needs | Four ordinary permissions, none on the restricted list. Photos come from Android's own picker | Met |
| [Account deletion](https://support.google.com/googleplay/android-developer/answer/13327111) | Applies when users can create an account | No accounts | Does not apply |
| [Content rating](https://support.google.com/googleplay/android-developer/answer/9898843) | Complete a questionnaire | Answers below | Phase 8 |
| [Target audience](https://support.google.com/googleplay/android-developer/answer/9867159) | Declare the age groups | 18 and over only. No design aimed at children | Phase 8 |
| [Ads](https://support.google.com/googleplay/android-developer/answer/9859455) | Declare whether there are ads | None | Phase 8 |
| [Libraries (SDKs)](https://support.google.com/googleplay/android-developer/answer/13323374) | You are responsible for what they do | None collect data. No known vulnerabilities on 27 December | Met |
| [Intellectual property](https://support.google.com/googleplay/android-developer/answer/9888072) | Own or licensed content only | Original icon. Font and libraries have open licences, shown in the app | Met, see name note |
| [Functionality](https://support.google.com/googleplay/android-developer/answer/9898783) | Stable and useful | A working tool, no crashes in testing | Met so far, phone test needed |
| [Store listing text](https://support.google.com/googleplay/android-developer/answer/9898842) | Title up to 30 characters, no price, ranking, emoji or unneeded capitals | "CoverDate" fits. The word "free" stays out of the title and icon | Phase 8 |
| 16 KB memory pages | Native files must support them | All eight files are aligned, and the 64-bit ones use 16 KB segments | Met |

### Recent and coming changes

| Change | Date | Effect |
|---|---|---|
| [October 2026 policy update](https://support.google.com/googleplay/android-developer/answer/18100766) | Various | None. It covers contacts, local network, location, SMS, subscriptions and AI functions, and CoverDate uses none of them |
| Trader status declaration | Since November 2026 | **You must answer it**, see below |
| [Memory limits](https://support.google.com/googleplay/android-developer/table/12921780) | 15 February 2027 | Google measures this on real users' phones. CoverDate used 37 MB with 500 items on Android 8, so no problem is expected. Check Android vitals after release |
| Code optimisation | 15 February 2027 | Applies above 10 MB of code. CoverDate has 3.5 MB |

## Data audit

The finished public build was inspected, not only the source code.

| Question | Finding |
|---|---|
| Can the app use the internet? | No. The permission is absent, and a test now fails if a library adds it |
| Does it contain ad, analytics or crash services? | No |
| Does it read phone or advertising IDs, location or contacts? | No |
| What leaves the app? | Only files the user saves or sends, and direct phone-to-phone transfer by Android |
| Google Drive backup? | Switched off for all app data |
| Contact with Google Play services? | A standard Google library may ask it for an emoji font. The request contains nothing the user entered |

### Data safety form answers

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **No** |
| Privacy policy | The web address, once online |

**Why "No" is accurate:** Google defines collecting as sending data off the phone from the app. Data handled only on the phone is out of scope. Sending a file because the user chose to is listed as an exception to sharing.

Change this answer before adding any online feature, ad, or analytics or crash library.

## Privacy policy

The web page is `docs/privacy/index.html`. It is built from the app's own text by `tools/make_privacy_page.py`, and a test fails if the two differ.

| Google's requirement | Where it is covered |
|---|---|
| Developer or app named | "Who we are" |
| Contact route | "Contact" |
| Data used and shared | "What the app handles", "What we collect and share", "Files you choose to send" |
| Secure handling | "How your data is protected" |
| Keeping and deleting data | "How long data is kept, and deleting it" |
| Labelled "privacy policy" | Page title |
| Public web page, open worldwide, not a PDF | Met once it is online |

This is an accurate description of the app, not legal advice. Some countries have extra rules.

## Other declarations

| Play Console section | Answer |
|---|---|
| Ads | No |
| Sign-in details | No restricted areas. App lock is optional, starts off, and uses the phone's own lock |
| Target age | 18 and over only |
| Government, financial, health, news (if shown) | No to each. The app stores reminders and gives no such services or advice |
| Content rating | Choose the utility or productivity type. Answer No to violence, sexual content, bad language, drugs, gambling, contact between users, location sharing and purchases |

Google may change the wording, so read each question before answering.

## What you must do

1. **Put the privacy page online.** Steps are below.
2. **Provide a support email.** Google Play requires a verified developer email and shows it publicly. The app and page offer GitHub questions until then.
3. **Know what becomes public.** For a personal account, Google shows your **legal name, country and developer email**. If you earn money through Play, it shows your full address.
4. **Declare your trader status.** This is a legal question about whether you act as a business. I cannot decide it for you. Traders have more contact details shown in some countries.
5. **Plan the closed test.** Personal accounts created after 13 November 2023 need [at least 12 testers for 14 days in a row](https://support.google.com/googleplay/android-developer/answer/14151465) before public release.
6. **Check the name.** A web search found no app or trademark called CoverDate, but that is not a legal check. Search Google Play and your country's trademark register.

### Putting the page online with GitHub Pages

After the project is on the `main` branch:

1. Open the repository on GitHub, then **Settings**, then **Pages**.
2. Under **Source**, choose **Deploy from a branch**.
3. Choose the branch `main` and the folder `/docs`, then **Save**.
4. After a few minutes, open `https://ahmedtariq858.github.io/APK/privacy/`. Capital letters matter.

The repository is already public, so this does not reveal anything new.

## Changes to the app and tests

The privacy text is final instead of a draft, Help and Privacy have a contact link, and nothing else in the app changed.

- **Automated:** 67 runs, 0 failures. Two are new: the web page matches the app, and the permission list matches the policy.
- **Android Lint:** 0 errors, 3 minor warnings, as before.
- **Android 8 emulator:** updated over the previous test version and kept the items. Both changed screens work. The contact link opened the browser, but the emulator's own test browser then crashed, so check that link on your phone.

**Test file:** `trial/CoverDate-1.0.0-test2.apk`
**SHA-256:** `ee760a4949f8d04f748b2d7bc27abbd796ffed00c2c142eb0d09bc53cbb07e5d`
