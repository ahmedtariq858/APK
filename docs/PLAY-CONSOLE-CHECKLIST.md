# Google Play Publishing Checklist

Screens in Play Console change often, so names may differ slightly. Tick each step as you go.

## 1. Before you start

- [ ] Save `coverdate-upload.jks` and `keystore.properties` in two private places, such as a password manager and a USB stick. Never put them on GitHub.
- [ ] Put the privacy page online: GitHub repository, **Settings**, **Pages**, **Deploy from a branch**, `main`, `/docs`, **Save**.
- [ ] Open `https://ahmedtariq858.github.io/APK/privacy/` in a private browser window and check that it loads.
- [ ] Create a Play Console account, pay the one-time fee and verify your identity, email and phone.

A personal account shows your legal name, country and developer email publicly on Google Play.

## 2. Create the app

- [ ] **Create app**. Name: `CoverDate: Warranty Reminder`. Language: English. Type: **App**. Price: **Free**. A free app cannot be changed to paid later.

## 3. App content

- [ ] **Privacy policy:** `https://ahmedtariq858.github.io/APK/privacy/`
- [ ] **Ads:** No
- [ ] **Sign-in details / app access:** no restricted parts
- [ ] **Content rating:** utility or productivity type. No violence, sexual content, bad language, drugs, gambling, contact between users, location sharing or purchases
- [ ] **Target age:** 18 and over only
- [ ] **Data safety:** "Does your app collect or share any of the required user data types?" **No**
- [ ] **Government, financial, health, news** (if shown): No to each
- [ ] **Trader status:** your own decision, because it depends on whether you act as a business

The reasons for these answers are in [the compliance report](PHASE-7-COMPLIANCE-REPORT.md).

## 4. Store listing

Everything is in the `store` folder.

| Field | File |
|---|---|
| App name | `listing/title.txt` |
| Short description | `listing/short-description.txt` |
| Full description | `listing/full-description.txt` |
| App icon | `icon-512x512.png` |
| Feature graphic | `feature-1024x500.png` |
| Phone screenshots | `screenshots/`, in number order. Descriptions for blind users are in `listing/alt-text.txt` |

- [ ] Fill in the fields and upload the pictures
- [ ] **Category:** Productivity
- [ ] **Contact email:** `llcbdglobal@gmail.com`, the same as in the app and privacy policy

## 5. Upload and test

- [ ] Open **Testing**, **Internal testing**, **Create new release**
- [ ] Accept **Play App Signing**. Google then keeps the key users' phones check, and yours only proves that uploads come from you. If you lose yours, Google can replace it on request
- [ ] Upload `CoverDate-1.0.1.aab` and paste `listing/release-notes.txt`
- [ ] Install from the test link on your own phone. Check a reminder, the camera, fingerprint lock, sharing a claim pack, and backup and restore
- [ ] Read any warnings Play Console shows

**If your personal account was created after 13 November 2023:**

- [ ] Create a **Closed testing** release with the same file
- [ ] Get at least 12 people to join and stay joined for 14 days in a row. A few extra helps in case someone leaves
- [ ] Ask what they liked and what went wrong, and keep notes. Google asks about this
- [ ] On the **Dashboard**, choose **Apply for production**

## 6. Publish

- [ ] **Production**, **Create new release**, add the same file, choose countries and send for review
- [ ] After release, look at **Android vitals** each week for crashes and memory warnings

Google makes the final decision, and approval cannot be guaranteed.

## Every later update

1. Raise `versionCode` by at least 1 in `app/build.gradle.kts`, and change `versionName`.
2. If the privacy text or support email changed, run `python3 tools/make_privacy_page.py`.
3. Run the tests, then `./gradlew :app:bundleRelease` with the same key.
4. Check the target Android version. Google usually raises the minimum each August.

To change the support email, edit `support_email` in `app/src/main/res/values/strings.xml`, then follow the same steps.
