# KerfWise: how to publish it on Google Play

KerfWise plans how to cut sheets (plywood, MDF, glass, metal) and bars (timber, pipe) with less waste. It works offline, has no ads and asks for no permissions.

Follow the steps in order. Menu names in Play Console change from time to time. If one does not match, use the search box at the top of Play Console.

## What is in the ZIP

| Folder or file | What it is for |
|---|---|
| `upload-this/KerfWise-1.0.0.aab` | The signed app file you upload to Play Console |
| `test-on-phone/KerfWise-1.0.0.apk` | The same app, to install and try on your own phone |
| `store-listing/` | Icon, banner, screenshots and store text |
| `privacy-policy/privacy-policy.html` | The privacy policy you must put online |
| `KEEP-PRIVATE-signing-key/` | Your signing key and its password |
| `source-code/` | The full Android Studio project |

## Before you start

**1. Keep the signing key safe.** Copy the `KEEP-PRIVATE-signing-key` folder to two safe places. Every update must be signed with this key. Never share it, email it or put it on GitHub. Remove that folder before you give this ZIP to anyone.

**2. Choose free or paid now.** Google does not let you change a free app to paid later. You can change paid to free. If you might ever charge for this app, choose **Paid**. The app has no payment screens inside, so the Play Store price is the only way it earns money.

**3. Check the name and package.** The package name is `com.kerfwise.cutplanner`. It can never be changed after the first upload. A web search found no other app called KerfWise, but that is not a trademark check. Do one in your country. If you want a different package name, change it first (see "Changing the app").

**4. Try the app.** Copy the APK to an Android phone (Android 7 or newer), open it and allow the installation. Tap **Open an example**, then **Plan the cuts**. Try **Share PDF** and **Save PDF** as well.

## Step 1: Put the privacy policy online

1. Open `privacy-policy/privacy-policy.html` in Notepad.
2. Replace `[DATE]`, `[YOUR ORGANISATION NAME]` (it appears twice) and `[YOUR SUPPORT EMAIL]`. Use the organisation name shown in Play Console. Save the file.
3. Publish it on a public web page:
   - **Your own website:** upload the file, for example as `yourwebsite.com/kerfwise-privacy`.
   - **No website:** open the file in a browser, copy all the text, create a page at sites.google.com, paste the text and click **Publish**. Allow anyone to view it.
4. Open the link in a private browser window. It must open without signing in. Keep the link for Step 4.

## Step 2: Create the app

1. Go to [play.google.com/console](https://play.google.com/console) and open your organisation account.
2. Click **Create app**.
3. App name: `KerfWise: Cut List Planner`
4. Default language: English
5. App or game: **App**
6. Free or paid: your choice from "Before you start"
7. Read and accept the declarations, then click **Create app**.

If you chose **Paid**, set up a payments profile when asked, then set the price under **Monetize with Play > Products > App pricing**.

## Step 3: Fill in the store listing

Open **Grow users > Store presence > Main store listing**. Copy the text from `store-listing/listing-text.md` and upload:

| Play Console field | File |
|---|---|
| App icon | `store-listing/icon-512.png` |
| Feature graphic | `store-listing/feature-graphic-1024x500.png` |
| Phone screenshots | all files in `store-listing/phone-screenshots/` |
| 7-inch and 10-inch tablet screenshots | all files in `store-listing/tablet-screenshots/` |

Click **Save**. Then open **Store settings**, choose the category **Tools** and enter your support email.

## Step 4: Complete the App content section

Open **Policy and programs > App content** and answer each item. These answers are correct for this version of the app. The declarations are made in your organisation's name, so read each one before you submit it.

| Item | Answer |
|---|---|
| Privacy policy | Paste your link from Step 1 |
| Ads | No, my app does not contain ads |
| App access | All functionality is available without special access |
| Content rating | Enter your email, choose the utility or "all other app types" category, answer **No** to the content questions |
| Target audience | **18 and over** only. It is a tool for people using saws |
| Data safety | Does your app collect or share any of the required user data types? **No** |
| Advertising ID | No |
| Government app | No |
| Financial features | My app doesn't provide any financial features |
| Health apps | My app does not have any health features |
| News app (if asked) | No |

Why "No" for Data safety is correct: the app cannot use the internet. Projects stay on the phone, and a PDF is shared only when the user chooses to.

## Step 5: Test with Google Play first

1. Open **Test and release > Testing > Internal testing** and click **Create new release**.
2. If asked about app signing, accept **Play App Signing**, where Google manages the final signing key.
3. Upload `upload-this/KerfWise-1.0.0.aab`.
4. Paste the release notes from `listing-text.md`.
5. Click **Next**, fix any errors, then save and publish the release.
6. On the **Testers** tab, add your own Gmail address and open the test link on your phone.
7. Install from Google Play and try the app again.

The rule about 12 testers for 14 days applies to personal accounts created after 13 November 2023, so an organisation account should not see it. If your Dashboard does ask for it, follow the Dashboard.

## Step 6: Publish

1. Open **Test and release > Production**.
2. On **Countries/regions**, add the countries where you want the app.
3. Click **Create new release**, then **Add from library** and choose the bundle from Step 5.
4. Paste the release notes and click **Next**.
5. Fix any errors. A warning does not always stop publishing, but read it.
6. Save, then open **Publishing overview** and click **Send for review**.

Google then reviews the app. It can take several days or longer. The result comes by email and appears in Play Console.

## If Google rejects the app

Read the exact reason in the email. Fix only that point, then send it again. Common causes:

- **Privacy policy:** the link needs a login, or the `[ ]` placeholders were not replaced.
- **Data safety:** the answers do not match the app. This happens if someone adds ads or analytics without updating the form.
- **Metadata:** words such as "best" or "No. 1" were added to the title, icon or text.

Do not create a second account or upload the same app under another name.

## Changing the app

You need Android Studio. Open the `source-code` folder in it.

- **Set up signing:** copy `keystore.properties` and the `keystore` folder from `KEEP-PRIVATE-signing-key` into `source-code`.
- **Release an update:** in `app/build.gradle.kts`, increase `versionCode` by 1 (1, 2, 3...) and change `versionName`.
- **Change the package name, before the first upload only:** edit `applicationId` in the same file, and the package name in the privacy policy.
- **Build the upload file:** run `./gradlew bundleRelease` (on Windows, `gradlew.bat bundleRelease`). The result is `app/build/outputs/bundle/release/app-release.aab`.
- **Run the tests:** run `./gradlew testDebugUnitTest`.

If you add ads, analytics, accounts or internet access, you must update the privacy policy, the Privacy section inside the app, the store text, and the Ads, Data safety and Advertising ID answers **before** you publish that version.

## Technical facts

- Android 7.0 or newer (API 24), targeting Android 16 (API 36), which Google Play has required for new apps since 31 August 2026
- Kotlin and Jetpack Compose, with no advertising, analytics or payment libraries
- The built file lists one internal entry, `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`. A standard Android library adds it to protect the app. Users never see it and it gives no access to data
- Plans come from a fast search over many layouts. They are very good, but not proven to be the best possible
