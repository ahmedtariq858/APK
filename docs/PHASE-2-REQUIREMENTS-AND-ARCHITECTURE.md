# Phase 2: Requirements and Architecture

**Product:** Warranty and renewal tracker (chosen as "DueKeeper"; proposed name **CoverDate**, see 1.2)
**Status:** Draft, awaiting approval. No app code has been written.
**Date:** 27 December 2026

Words used here: **MVP** = the trial version built in Phases 4 and 5. **v1.0** = the public release built in Phase 6.

---

## 1. Software Requirements Specification

### 1.1 Purpose

People lose money because they cannot find a receipt, or notice too late that a warranty, insurance policy or passport has expired. This app keeps the date, the proof and the reminder together, on the phone, without an account.

### 1.2 Name

A web search on 27 December 2026 found an existing app called **"DueKeeper: Budget Tracker"**, which also offers payment reminders. Using the same name risks confusion, a trademark complaint or store rejection.

| Candidate | Search result | Note |
|---|---|---|
| **CoverDate** (recommended) | No app of this name found | "Cover" suggests warranty and insurance |
| LapseLess | No app of this name found | Several apps called "Lapse" |

A web search is not a trademark clearance. Check the trademark register of your main markets before release.

### 1.3 Users

| User | Need |
|---|---|
| Household manager | Find the washing machine receipt when it breaks |
| Car owner | Remember insurance, tax and inspection dates |
| Traveller | Renew a passport or visa in time |

### 1.4 Competition and positioning

Google Play already has around ten similar warranty trackers. Some are offline, and at least one has a free limit of 10 items with a one-time Pro purchase. Being offline is therefore **not** enough to stand out. The app will compete on:

1. **Broader scope:** warranties, documents, insurance and vehicle dates in one place.
2. **Claim pack (v1.0):** one tap creates a PDF with the item details, dates and receipt, ready to send to a shop.
3. **Trust:** no internet permission in the MVP, and free backup so nobody's data is held behind a payment.

### 1.5 Assumptions

You have not named a target country, so the design assumes worldwide release, English first, and currency and date formats taken from the phone. All text is kept in resource files so languages can be added.

### 1.6 Out of scope

Accounts, cloud sync, ads, analytics, receipt text recognition (OCR), sharing between users, tablet-specific layouts, and legal advice about warranty rights.

---

## 2. Functional and non-functional requirements

### 2.1 Functional

| ID | Requirement | Release |
|---|---|---|
| F1 | Add, view, edit and delete an item | MVP |
| F2 | Enter an expiry date directly, or a start date plus a duration in months or years | MVP |
| F3 | Attach up to 5 photos per item from the camera or photo picker | MVP |
| F4 | Dashboard grouped into Expired, Expiring soon and Active | MVP |
| F5 | Search by name, brand, shop, serial number and notes; filter by category; sort | MVP |
| F6 | Reminders 30, 7 and 1 days before and on the day, selectable per item | MVP |
| F7 | Back up everything to one file, and restore it | MVP |
| F8 | Settings: theme, reminder time, default reminders, currency | MVP |
| F9 | Onboarding, About, Privacy policy, and Help screens | MVP |
| F10 | "Renew" an item with a new expiry date, keeping its history | v1.0 |
| F11 | Claim pack PDF | v1.0 |
| F12 | Optional app lock using the phone's fingerprint, face or PIN | v1.0 |
| F13 | One-time Pro purchase | v1.0 |

**Business rules**

- **Status:** Expired if the expiry date is before today. Expiring soon if it is today or within 30 days. Otherwise Active. An item is still valid *on* its expiry date.
- **Duration:** expiry = start date + duration, then minus one day. Example: 12 months from 10 March 2026 ends on 9 March 2027. The user can override the result, because shops count differently.
- **Month ends:** 31 January + 1 month is treated as 28 or 29 February before the day is subtracted.
- **Validation:** name is required (1 to 100 characters); expiry is required and cannot be before the start date; price is optional and cannot be negative.
- **Already expired items** can be saved, with a visible note, and create no reminders.
- **Delete** asks for confirmation and also removes the photos.
- **Restore** replaces all current data after a clear warning. If the file is invalid, current data is untouched.

### 2.2 Non-functional

| ID | Requirement | How it is checked |
|---|---|---|
| N1 | Works fully in aeroplane mode | MVP manifest has no `INTERNET` permission |
| N2 | Home opens in under 2 seconds on a mid-range phone | Measured on your device |
| N3 | List stays smooth with 500 items | Generated test data |
| N4 | Trial APK under 15 MB, release download under 10 MB | File size |
| N5 | No data loss on rotation, app kill or app update | Automated tests; database migrations |
| N6 | Accessible: 48 dp touch targets, TalkBack labels, 200% text, colour never the only signal | Tests and manual check |
| N7 | Photos are private to the app and location data is removed | Unit test and file inspection |
| N8 | No personal data in logs | Code review |

---

## 3. Feature breakdown

| Module | MVP | v1.0 addition |
|---|---|---|
| Items | Add, edit, delete, categories, duration calculator | Renewal history |
| Photos | Capture, pick, full-screen view, resize, remove location data | none |
| Home | Summary counts, grouped list, search, filter, sort | none |
| Reminders | Daily check, notification, tap to open the item | none |
| Backup | Manual backup and restore | none |
| Claims | none | PDF claim pack |
| Settings and info | Theme, reminders, currency, help, privacy, about | App lock, Pro |

**Categories (fixed list):** Electronics, Appliances, Vehicle, Insurance, ID and travel, Home, Other.

**Proposed Free and Pro split (v1.0 only; the trial has no limits):**

| Free | Pro, one-time purchase |
|---|---|
| Up to 15 items, all reminders, photos, backup and restore | Unlimited items, claim pack PDF, app lock |

If a restored backup holds more than 15 items, all remain visible and editable. Only adding new ones is limited. The price is your decision in Phase 6.

---

## 4. Navigation flow

```
Launch -> Splash -> first run? -- yes --> Onboarding (2 pages, can skip) --+
                        |                                                  |
                        no                                                 |
                        v                                                  v
                      HOME <-----------------------------------------------+
                        |-- tap item --> ITEM DETAIL --> Edit
                        |                      |-------> Photo viewer
                        |                      +-------> Delete (confirm) --> Home
                        |-- + button --> ADD ITEM --> save --> Item detail
                        +-- gear icon --> SETTINGS --> Backup and restore
                                                  --> Help and support
                                                  --> Privacy policy
                                                  --> About
Notification tap --> ITEM DETAIL (Back goes to Home)
```

- Leaving Add or Edit with unsaved changes asks "Discard changes?".
- Notification permission is requested only when the user first saves an item with reminders, never at launch. If refused, the app still works and Settings shows how to enable it.
- There is no bottom navigation bar, because one main screen does not need it.

---

## 5. Database schema

Room stores everything in a private SQLite file.

**items**

| Column | Type | Notes |
|---|---|---|
| id | INTEGER | Primary key, auto-generated |
| name | TEXT | Required |
| category | TEXT | Stable code, such as `ELECTRONICS` |
| brand, shop, serial_number, notes | TEXT, nullable | |
| start_date | INTEGER, nullable | Whole days since 1970 |
| expiry_date | INTEGER | Whole days since 1970; indexed |
| price_minor | INTEGER, nullable | Smallest unit (1999 = 19.99), avoids rounding errors |
| currency | TEXT, nullable | Such as `USD` |
| created_at, updated_at | INTEGER | Milliseconds |

**photos**

| Column | Type | Notes |
|---|---|---|
| id | INTEGER | Primary key |
| item_id | INTEGER | Links to items; deleted with the item; indexed |
| file_name | TEXT | Random name inside private storage |
| position | INTEGER | Display order |

**reminders**

| Column | Type | Notes |
|---|---|---|
| item_id | INTEGER | Part of primary key; deleted with the item |
| days_before | INTEGER | Part of primary key: 30, 7, 1 or 0 |
| notified_for | INTEGER, nullable | The expiry date already notified, which prevents duplicates |

**renewals** (added in v1.0 by a tested migration): id, item_id, previous_expiry, new_expiry, renewed_at.

Dates are stored as whole days, not times, so changing time zone never moves an expiry date.

**DataStore (simple settings):** theme, reminder hour, default reminders, currency, onboarding completed.

**Backup file:** a ZIP holding `manifest.json` (format version), `data.json` and a `photos/` folder. It is not encrypted, and the app will say so before saving.

---

## 6. Technical architecture

### 6.1 Layers

```
UI            Compose screens  <--state--  ViewModels  --events-->
                                              |
DOMAIN        Use cases and rules: status, expiry calculation, validation
              Repository interfaces (plain Kotlin, no Android code)
                                              |
DATA          Room   |   DataStore   |   Photo files   |   Backup ZIP
```

In simple terms: screens only draw, ViewModels hold what is on screen, the domain layer makes the decisions, and the data layer saves things. Each part can be tested and changed separately.

**One Gradle module** with packages `ui`, `domain`, `data`, `reminders` and `di`. Multiple modules would add build complexity without benefit at this size. Objects are connected by a small hand-written container rather than Hilt, which means one less tool to learn.

### 6.2 Android versions

| Setting | Value | Reason |
|---|---|---|
| Minimum | API 26 (Android 8.0) | Modern date functions and notification channels are built in |
| Target | API 36 (Android 16) | Google Play's current minimum for new apps |
| Compile | API 37 | Required by the current AndroidX libraries |

### 6.3 Library versions

Latest stable versions in the Google, Maven Central and Gradle repositories on 27 December 2026. They have **not yet been compiled together**; if any conflict appears in Phase 4, I will change it and record why.

| Tool | Version | | Library | Version |
|---|---|---|---|---|
| Gradle | 9.9.4 | | Compose BOM | 2026.12.00 |
| Android Gradle Plugin | 9.5.3 | | Room | 2.8.5 |
| Kotlin | 2.5.0 | | DataStore | 1.3.0 |
| KSP | 2.3.16 | | Navigation Compose | 2.10.2 |
| JUnit | 4.13.2 | | Lifecycle | 2.11.1 |
| Robolectric | 4.18.1 | | Activity Compose | 1.13.1 |
| Coroutines | 1.11.0 | | WorkManager | 2.12.0 |
| Kotlin serialization | 1.13.0 | | Core / Splash screen | 1.20.0 / 1.2.0 |
| | | | ExifInterface | 1.4.2 |

Play Billing 9.2.1 is added only in v1.0. No image-loading, analytics or crash-reporting library is planned.

### 6.4 Key decisions

- **Reminders:** WorkManager checks once a day near the chosen hour. Android may delay it, so the app promises the *day*, not the exact minute. This avoids the restricted exact-alarm permission. A missed day is caught up on the next check.
- **Photos:** the phone's camera app and photo picker are used, so no camera or storage permission is needed. Photos are resized to 2048 px on the longest side and re-saved without location data.
- **Cloud backup:** Android's automatic Google Drive backup is switched off, so data does not leave the phone unnoticed. Direct phone-to-phone transfer stays on where Android supports it.
- **Restore safety:** the file is checked for size, format and unsafe file paths in a temporary folder before anything is replaced.

### 6.5 Permissions

| Permission | Why | User sees a prompt? |
|---|---|---|
| `POST_NOTIFICATIONS` | Reminders | Yes, on Android 13+ |
| `RECEIVE_BOOT_COMPLETED` | Keep reminders after a restart | No |
| `WAKE_LOCK` | Lets WorkManager finish its check | No |

WorkManager also declares `ACCESS_NETWORK_STATE` and `FOREGROUND_SERVICE`. This app needs neither, so the plan is to remove them and test that reminders still work. The final merged manifest will be checked before the trial. Billing in v1.0 will add its own permission and may add network ones, so it needs a new audit.

---

## 7. Wireframes

Layout only. Colour, typography and motion come in the Phase 3 prototype.

```
 HOME                          ADD / EDIT ITEM
+---------------------------+ +---------------------------+
| CoverDate            [⚙]  | | [X] Add item       [Save] |
| [ Search items...       ] | | Name *                    |
| +-------+-------+-------+ | | [ Washing machine       ] |
| |   1   |   2   |  14   | | | Category                  |
| |Expired| Soon  |Active | | | [ Appliances          v ] |
| +-------+-------+-------+ | | How long does it last?    |
| [All][Vehicle][Home] ...  | | (•) Duration ( ) End date |
|                           | | Start    [ 10 Mar 2026  ] |
| EXPIRING SOON             | | Duration [ 24 ][ months ] |
| [i] Car insurance         | | Ends     9 Mar 2028  Edit |
|     5 days left           | | Photos                    |
| [i] Passport              | | [+Camera] [+Gallery]      |
|     28 days left          | | Remind me                 |
| ACTIVE                    | | [x]30d [x]7d [ ]1d [ ]Day |
| [i] Washing machine       | | > More details            |
|     1 year 2 months   [+] | |   brand, shop, price...   |
+---------------------------+ +---------------------------+

 ITEM DETAIL                   SETTINGS
+---------------------------+ +---------------------------+
| [<]            [Edit] [:] | | [<] Settings              |
| Washing machine           | | APPEARANCE                |
| Appliances                | |  Theme            System  |
| +-----------------------+ | | REMINDERS                 |
| | ACTIVE                | | |  Time of day        09:00 |
| | 438 days left         | | |  Default       30, 7 days |
| | [=======-------]      | | | DATA                      |
| | 10 Mar 26 -> 9 Mar 28 | | |  Currency             USD |
| +-----------------------+ | |  Back up                > |
| Photos  [img] [img]       | |  Restore                > |
| Shop    City Electric     | | INFORMATION               |
| Price   $499.00           | |  Help and support       > |
| Serial  WM-20931   [Copy] | |  Privacy policy         > |
| Reminders  30 and 7 days  | |  About                  > |
+---------------------------+ +---------------------------+

 ONBOARDING (2 pages)          EMPTY HOME
+---------------------------+ +---------------------------+
|                    [Skip] | | CoverDate            [⚙]  |
|       ( picture )         | |                           |
| Never miss an expiry date | |       ( picture )         |
| Receipts, warranties and  | |     Nothing here yet      |
| renewals in one place.    | | Add something with an     |
|                           | | expiry date.              |
|        o  •               | |   [ Add your first item ] |
|  [        Next         ]  | |                           |
+---------------------------+ +---------------------------+
```

**Other states:** no search results with a "Clear filters" button; a missing photo shows a placeholder; a failed save keeps everything the user typed and explains the problem.

**Simple screens:** Backup shows the last backup date and two buttons. Help has common questions and an email button. Privacy shows the full policy offline. About shows version and open-source licences.

---

## 8. Development timeline

| Phase | Result | What controls the time |
|---|---|---|
| 3. Design | Clickable prototype | My work: minutes. Then your review |
| 4 and 5. MVP and trial APK | Tested, installable APK | My work: roughly an hour, mostly builds and fixes. Then your phone testing |
| 6. Production | Remaining v1.0 features | Similar to the MVP, plus your feedback rounds |
| 7. Compliance | Policy audit, hosted privacy page | My work: minutes. You host or approve the page |
| 8. Release | Signed bundle and store material | My work: minutes. You keep the signing key |
| Closed test | Required for newer personal accounts | **At least 14 continuous days with 12 testers** |
| Google review | Production access and app review | Set by Google |

My times are estimates. Your reviews and the closed test will take most of the calendar time, so start gathering testers during Phase 4.

---

## 9. Testing strategy

| Level | What it covers | Where |
|---|---|---|
| Unit | Status limits, leap years, month ends, validation, price parsing | Here |
| Database | Save, search, cascade delete, migrations | Here, Robolectric |
| Reminders | Correct day, no duplicates, missed-day catch-up, permission refused | Here, Robolectric |
| Backup | Full round trip, damaged file, unsafe paths, newer format version | Here |
| UI | Add, edit, delete, navigation, rotation, empty states | Here, Compose with Robolectric |
| Static | Android Lint, merged permissions, APK signature | Here |
| Real device | Camera, real notifications, restart, battery saver, TalkBack, speed | **Your phone, using my checklist** |

**Limitation:** this environment has no hardware acceleration for an Android emulator. Robolectric imitates Android on a computer; it does not replace a real device. The trial report will separate "tested here" from "needs checking on your phone".

**Trial is ready when:** all automated tests pass, Lint has no errors, there are no known crashes, and the APK signature is verified.

---

## 10. Google Play compliance checklist

| Area | Plan | Phase |
|---|---|---|
| Target API | API 36 | 4 |
| Permissions | Only those in 6.5; check the merged manifest | 5, 7 |
| Privacy policy | Public HTTPS page and a copy in the app | 7 |
| Data Safety | Expected "no data collected" for the MVP. **Confirm by audit after Billing is added** | 7 |
| Account deletion | Not applicable, no accounts. Delete and restore are explained in Help | 7 |
| Content rating | Complete the questionnaire truthfully | 8 |
| Target audience | Adults (18+); not designed for children | 8 |
| Ads | Declare "No ads" | 8 |
| Payments | Pro uses Google Play Billing only | 6 |
| Intellectual property | Original icon and images, no brand logos, name check | 3, 8 |
| Claims | No promise of legal validity or guaranteed reminders | 8 |
| Closed test | 12 testers for 14 days, if your account requires it | 8 |
| Developer details | Google verifies identity, and may show a seller's contact address publicly | 8 |

Google makes the final decision, so approval cannot be guaranteed. Policies will be re-checked in Phase 7.

---

## Decisions needed

1. **Name:** CoverDate, LapseLess, or your own. Final before Phase 4, because the app's permanent ID is based on it.
2. **Scope:** the MVP and v1.0 split in section 2.1.
3. **Main country:** optional; worldwide English is the default.

## Sources

- [Google Play target API requirement](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en)
- [Google Play testing requirement](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)
- [Warrantly on Google Play](https://play.google.com/store/apps/details?id=com.techbasi.warrantly&hl=en)
- [Warranty Wallet Tracker on Google Play](https://play.google.com/store/apps/details?id=ai.saifullah.warrantywallet&hl=en)
- [Warranty Keeper on Google Play](https://play.google.com/store/apps/details?id=com.rhdev.warrantykeeper&hl=en_US)
