# Phase 2: Requirements and Architecture

**Product:** GuestTally, an offline planner for weddings and family events (approved as idea 32, "GuestPlan"; renamed in 1.4)
**Status:** Waiting for approval. No app code has been written.
**Date:** 31 December 2026

Words used here:

- **Plan** = the whole occasion, such as "Rahim and Sara's wedding".
- **Function** = one gathering inside a plan, such as holud, wedding or reception.
- **Household** = one invited family or person, usually one invitation card.
- **MVP** = the trial version built in Phases 4 and 5. **v1.0** = the public release built in Phase 6.

---

## 1. Software Requirements Specification

### 1.1 Purpose

A family wedding often has several functions, each with a different guest list. Families invite by household and need a headcount for the caterer. Paper lists and spreadsheets make this slow and easy to get wrong. GuestTally keeps guests, replies, seating, budget and tasks together on one phone, without an account.

### 1.2 Users

| User | Need |
|---|---|
| Couple or parents | Know who is invited to which function, and who is coming |
| Relative who is organising | Give the caterer a reliable headcount |
| Party host | Plan a birthday or anniversary with one short list |
| Small event planner | Keep several customers' events apart |

### 1.3 Competition

This is a crowded category. Being offline or free is not enough to stand out.

| App on Google Play | Installs | Relevant strengths | Limits seen in its listing |
|---|---|---|---|
| MyWed | 1M+ | Guests, seating, budget, replies for each wedding event, sync | Ads; account; users complain about account deletion |
| WeddingWire | 1M+ | Vendors, websites, guests, budget | Ads; built around vendors |
| Wedsly | 100K+ | Free, no ads, sharing with a partner | Separate lists per function not mentioned |
| WedGuest | 50K+ | Simple guest list and seating, no ads | No budget or tasks mentioned |
| Wedding Plan (HTMedia) | 10K+ | A guest list for each event, online replies | Ads |
| Vernans (formerly GuestList) | 1K+ | Guests, seating, budget, tasks; works offline without signing in | Closest overall; also has online features |
| GuestListX | 10+ | Household sizes, bride and groom sides, spreadsheet export; listing shown in Bangla | Ads; reads contacts; no seating or budget mentioned |

Checked on 31 December 2026 from store listings only. The apps were not installed.

**What this means:** no single GuestTally feature is new. Rivals already offer separate lists per event, offline use or household sizes. I did not find one app that combines them all with a Bangla interface.

GuestTally will compete on the combination of:

1. **A guest list for every function.** Tick which functions each household is invited to, and record a separate reply for each.
2. **Household headcounts.** "Karim family: 4 adults, 2 children" is one entry, not six.
3. **Two numbers for the caterer:** confirmed guests, and the most that could come.
4. **Bangla and English**, with functions such as gaye holud, biye and bou bhat ready to use.
5. **Privacy.** Guest details stay on the phone. No account, ads, contacts access or vendor messages.

**Main commercial risk:** two rivals have over a million installs each, and online replies are popular. GuestTally cannot offer those without a server. It should aim at a focused audience, not at every wedding.

### 1.4 Name

"GuestPlan" cannot be used. An app called **Guestplan** is already on Google Play. It manages restaurant bookings, tables and guests, which is close enough to cause confusion or a complaint.

| Candidate | Google Play search | Note |
|---|---|---|
| **GuestTally** (recommended) | No results | Says what the app does: counts guests |
| HostLedger | No app of this name found | Sounds like accounting |
| FestFolk | No app of this name found | Sounds like a music festival |
| DawatBook | Taken ("Dawat Book Planner") | |

A web search found no company or trademark called GuestTally, though other "Guest..." marks exist. That is not a trademark clearance. Check the registers of your main markets before release.

**Store title idea:** "GuestTally: Wedding Planner" (27 characters; the limit is 30).

### 1.5 Assumptions

- Worldwide release, with Bangladeshi and other South Asian family events as the first focus.
- Bangla and English from the trial onward. All text goes in resource files, so more languages can be added.
- Currency and date formats come from the phone and can be changed.

### 1.6 Out of scope

Accounts, cloud sync, sharing between phones, online replies from guests, invitation card design, vendor listings, taking payments, reading the phone's contacts, ads, analytics, and tablet-specific layouts.

**Main drawback of this design:** two people cannot edit the same plan at once. They can only pass a backup file from one phone to another. Live sharing would need a server, accounts and running costs.

---

## 2. Functional and non-functional requirements

### 2.1 Functional

| ID | Requirement | Release |
|---|---|---|
| F1 | Create, edit and delete a plan, starting from a wedding, birthday or blank template | MVP |
| F2 | Add functions with date, time and venue | MVP |
| F3 | Add households with name, group, adults, children, and optional phone and notes | MVP |
| F4 | Choose which functions each household is invited to | MVP |
| F5 | Record per function: not invited yet, invited, coming or not coming, with the number coming | MVP |
| F6 | Show headcounts per function | MVP |
| F7 | Search guests; filter by function, group and reply | MVP |
| F8 | Seating: add tables, place households, split a household across tables | MVP |
| F9 | Budget: costs by category, payments made, amount still owed | MVP |
| F10 | Tasks with due dates; overdue tasks stand out | MVP |
| F11 | Back up everything to one file, and restore it | MVP |
| F12 | Onboarding, Settings, Help, Privacy policy and About screens | MVP |
| F13 | Bangla and English, following the phone or chosen in Settings | MVP |
| F14 | Gift register linked to households, with "thanked" marks | v1.0 |
| F15 | PDF guest list, seating list and budget; CSV guest export and import | v1.0 |
| F16 | Optional reminders for tasks and payments due | v1.0 |
| F17 | One-time Pro purchase, if approved (see section 3) | v1.0 |

### 2.2 Business rules

- **Confirmed** = the number coming from households that said yes.
- **Most possible** = confirmed, plus everyone invited who has not replied, plus everyone not yet sent an invitation.
- **Saying yes** fills in the number invited. It can be changed, even above the invited number, because extra relatives do come.
- **Changing a household's size** does not silently change replies. The app asks whether to update its unanswered invitations.
- **Seating** cannot place more people than are coming, or than were invited if they have not replied. A table over its limit shows a warning but is allowed.
- **Changing a reply to "not coming"** frees that household's seats for that function only.
- **Children** are stored as a number only. The app never asks for their names or ages.
- **Still owed** = actual cost (or estimated cost if no actual cost is entered) minus payments, never below zero. Paying more than the cost shows a warning.
- **Validation:** names are required (1 to 100 characters). A household needs at least 1 person and at most 999. Money cannot be negative. A plan needs at least one function.
- **Deleting** asks for confirmation and says what else will go. Deleting a function keeps its costs and tasks, moved to "Whole event".
- **Restore** replaces all current data after a clear warning. If the file is invalid, current data is untouched.

### 2.3 Non-functional

| ID | Requirement | How it is checked |
|---|---|---|
| N1 | Works fully in aeroplane mode | MVP manifest has no `INTERNET` permission |
| N2 | Opens in under 2 seconds on a mid-range phone | Measured on your phone |
| N3 | Stays smooth with 1,000 households and 10 functions | Generated test data |
| N4 | Trial APK under 15 MB | File size |
| N5 | No data loss on rotation, app kill or update | Automated tests and database migrations |
| N6 | Accessible: 48 dp touch targets, TalkBack labels, 200% text, colour never the only signal | Tests and manual check |
| N7 | Bangla text fits every screen, and Bangla digits can be typed | UI tests and your review of the wording |
| N8 | No guest details in logs or automatic cloud backup | Code review and manifest check |

---

## 3. Feature breakdown

| Module | MVP | v1.0 addition |
|---|---|---|
| Plans and functions | Create, templates, switch plan | none |
| Guests | Households, invitations, replies, headcounts, search | CSV import and export |
| Seating | Tables, placing, splitting, unseated list | Seating PDF |
| Budget | Costs, payments, totals | Budget PDF |
| Tasks | List, due dates, starter checklist | Reminders |
| Gifts | none | Gift register |
| Data and settings | Backup, restore, theme, language, currency, help, privacy, about | Pro purchase |

**Fixed lists**

- **Groups:** Family, Friends, Neighbours, Work, Other, plus a side for weddings: Bride, Groom or Both.
- **Cost categories:** Venue, Food, Clothing and jewellery, Decoration, Photography, Transport, Gifts, Other.

**Recommended price model**

| Free | Pro, paid once |
|---|---|
| One plan, unlimited guests and functions, seating, budget, tasks, gifts, backup | Unlimited plans, PDF reports, CSV import and export |

- Guests are never limited, because running into a limit halfway through a wedding is a fair reason for a bad review.
- The trial has no purchase and unlocks everything built so far.
- **Pro has a privacy cost.** Google's billing library works through the Play Store and can add network permissions to the app. The "no internet permission" claim would then have to be checked again and possibly dropped. Keeping everything free avoids this.

---

## 4. Navigation flow

```
Launch -> Splash -> first run? -- yes --> Onboarding (2 pages, can skip)
                        |                        |
                        no                       v
                        |                  CREATE PLAN (template)
                        v                        |
        +-------------- PLAN <-------------------+
        |  Bottom bar:
        |   HOME      function cards, headcounts, next tasks, money left
        |   GUESTS -> Household -> Edit
        |   SEATING-> choose function -> Table -> place households
        |   BUDGET -> Cost -> add payment
        |   TASKS  -> Task
        |
        +-- plan name (top) --> switch, add or edit plans and functions
        +-- gear icon ---------> SETTINGS --> Backup and restore
                                         --> Help and support
                                         --> Privacy policy
                                         --> About
```

- Five main areas are used all the time, so a bottom bar suits this app. Five is the most Material Design recommends.
- Back always returns to the previous screen, and from any tab to Home.
- Leaving a form with unsaved changes asks "Discard changes?".
- v1.0 adds Gifts as a card on Home, not a sixth tab.

---

## 5. Database schema

Room stores everything in a private SQLite file. "Cascade" means the row is deleted with its parent.

| Table | Columns |
|---|---|
| **plans** | id, name, type, currency, budget_minor?, created_at, updated_at |
| **functions** | id, plan_id (cascade), name, date?, start_minute?, venue?, position |
| **households** | id, plan_id (cascade), name, group_code, side?, adults, children, phone?, notes? |
| **invitations** | function_id + household_id (primary key, both cascade), invited_adults, invited_children, reply, coming_adults?, coming_children? |
| **seating_tables** | id, function_id (cascade), name, seats, position |
| **seatings** | table_id + household_id (primary key), function_id, people |
| **costs** | id, plan_id (cascade), function_id? (cleared if the function is deleted), name, category, vendor?, estimated_minor, actual_minor?, due_date? |
| **payments** | id, cost_id (cascade), amount_minor, paid_on |
| **tasks** | id, plan_id (cascade), function_id? (cleared if the function is deleted), title, due_date?, done_at?, notes? |
| **gifts** (v1.0) | id, plan_id (cascade), household_id? (cleared if deleted), giver_name, function_id?, amount_minor?, description?, thanked_at? |

`?` means the value may be empty.

- **Reply** is a stable code: `NOT_SENT`, `INVITED`, `COMING` or `DECLINED`. No row means the household is not invited to that function.
- **Seating safety:** each seating row links to the invitation *and* to a table of the same function. The database itself blocks seating someone at a function they are not invited to.
- **Money** is a whole number in the smallest unit (1999 = 19.99), which avoids rounding errors.
- **Dates** are whole days, so changing time zone never moves a wedding date.
- **Indexes** go on every linking column. Headcounts are calculated by queries, never stored, so they cannot go out of date.
- The gifts table is added in v1.0 by a tested migration.

**DataStore (simple settings):** theme, language, default currency, selected plan, onboarding completed.

**Backup file:** a ZIP with `manifest.json` (format version) and `data.json`. It is not encrypted and contains names and phone numbers, so the app will say so before saving.

---

## 6. Technical architecture

### 6.1 Layers

```
UI            Compose screens  <--state--  ViewModels  --events-->
                                              |
DOMAIN        Rules: headcounts, seating checks, budget totals, validation
              Repository interfaces (plain Kotlin, no Android code)
                                              |
DATA          Room   |   DataStore   |   Backup file
```

In simple terms: screens only draw, ViewModels hold what is on screen, the domain layer makes the decisions, and the data layer saves things. Each part can be tested separately.

There is one Gradle module with packages `ui`, `domain`, `data` and `di`. Objects are connected by a small hand-written container instead of a library such as Hilt, which means one less tool to learn.

### 6.2 Android versions

| Setting | Value | Reason |
|---|---|---|
| Minimum | API 26 (Android 8.0) | Modern date functions built in, and still covers older phones |
| Target | API 36 (Android 16) | Google Play's current minimum for new apps |
| Compile | API 37.1 | Needed by the current Compose libraries; does not limit which phones can run the app |

### 6.3 Library versions

These versions already build and pass tests together in CoverDate. On 31 December 2026 the entries marked * were confirmed as the latest stable release.

| Tool | Version | | Library | Version |
|---|---|---|---|---|
| Gradle | 9.9.4 | | Compose BOM * | 2026.12.00 |
| Android Gradle Plugin * | 9.5.3 | | Room * | 2.8.5 |
| Kotlin | 2.5.0 | | DataStore * | 1.3.0 |
| KSP | 2.3.16 | | Navigation Compose * | 2.10.2 |
| JUnit | 4.13.2 | | Lifecycle * | 2.11.1 |
| Robolectric | 4.18.1 | | Activity Compose * | 1.13.1 |
| Coroutines | 1.11.0 | | Core * / Splash screen * | 1.20.0 / 1.2.0 |
| Kotlin serialization | 1.13.0 | | | |

**Added only in v1.0:** WorkManager 2.12.0 for reminders, and Play Billing 9.2.1 * if Pro is approved. No advertising, analytics or crash-reporting library is planned.

### 6.4 Key decisions

- **Phone numbers are typed in**, so the contacts permission is never needed. Tapping one opens the dialler with the number filled in; the app does not make the call.
- **Google Drive automatic backup is off**, so guests' details do not leave the phone unnoticed. Direct phone-to-phone transfer stays on where Android supports it.
- **Restore safety:** a file's size, format and links are checked before anything is replaced, and the replacement happens in one step that either fully works or changes nothing.
- **Seating is a list of tables, not a drawing of the room.** It is faster on a small screen and works with TalkBack.

### 6.5 Permissions

| Permission | Release | User sees a prompt? |
|---|---|---|
| None | MVP | No |
| `POST_NOTIFICATIONS` for reminders | v1.0 | Yes on Android 13+, only when a reminder is turned on |
| `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK` (added by WorkManager) | v1.0 | No |
| Billing, and any network permissions it adds | v1.0, only with Pro | No |

AndroidX also adds a private permission that protects the app from other apps. It gives access to nothing. The final merged manifest will be checked before the trial.

---

## 7. Wireframes

Layout only. Colour, typography and motion come in the Phase 3 prototype.

```
 HOME                          GUESTS
+---------------------------+ +---------------------------+
| Rahim & Sara  v      [⚙]  | | Guests               [⚙]  |
| 42 days to go             | | [ Search households...  ] |
|                           | | [All][Holud][Wedding][Rec]|
| +-----------------------+ | | [Reply v] [Group v]       |
| | HOLUD        10 Feb   | | |                           |
| | 84 confirmed          | | | 312 people, 71 households |
| | up to 120             | | |                           |
| +-----------------------+ | | Karim family              |
| +-----------------------+ | |  4 adults, 2 children     |
| | WEDDING      12 Feb   | | |  Holud: Coming 5          |
| | 210 confirmed         | | |  Wedding: Invited         |
| | up to 312             | | | Nadia Islam               |
| +-----------------------+ | |  1 adult                  |
| NEXT TASKS                | |  Wedding: Coming 1        |
| [ ] Pay caterer    3 Feb  | |                           |
| MONEY  Still owed 145,000 | |                      [+]  |
+---------------------------+ +---------------------------+
|Home Guests Seat Budg Tasks| |Home Guests Seat Budg Tasks|
+---------------------------+ +---------------------------+

 HOUSEHOLD                     ADD HOUSEHOLD
+---------------------------+ +---------------------------+
| [<]            [Edit] [:] | | [X] Add guests     [Save] |
| Karim family              | | Household name *          |
| Family, groom's side      | | [ Karim family          ] |
| 4 adults, 2 children      | | Adults       [-]  4  [+]  |
| 01XXX-XXXXXX       [Dial] | | Children     [-]  2  [+]  |
|                           | | Group  [ Family       v ] |
| HOLUD                     | | Side   (•)Groom ( )Bride  |
| [Invited][Coming][No]     | |        ( )Both            |
| Coming: 4 adults, 1 child | | Invite to                 |
| Table: 3                  | | [x] Holud                 |
|                           | | [x] Wedding               |
| WEDDING                   | | [ ] Reception             |
| [Invited][Coming][No]     | | > More: phone, notes      |
| No reply yet              | |  [ Save and add another ] |
+---------------------------+ +---------------------------+

 SEATING                       BUDGET
+---------------------------+ +---------------------------+
| Seating                   | | Budget                    |
| [Holud][WEDDING][Recept.] | | Budget          800,000   |
| 180 of 210 seated         | | Expected cost   765,000   |
| ! 30 people need a table  | | Paid            620,000   |
|                           | | Still owed      145,000   |
| Table 1           8 of 10 | | [===============-----]    |
|  Karim family 5, Nadia 1  | |                           |
| Table 2          11 of 10 | | FOOD                      |
|  ! 1 over the limit       | |  Caterer         300,000  |
|                           | |  Paid 200,000  due 3 Feb  |
| NOT SEATED                | | VENUE                     |
|  Hasan family 6   [Place] | |  City Hall       150,000  |
|               [+ Table]   | |  Paid in full        [+]  |
+---------------------------+ +---------------------------+

 TASKS                         CREATE PLAN
+---------------------------+ +---------------------------+
| Tasks         12 of 30    | | What are you planning?    |
| OVERDUE                   | | [Wedding][Birthday][Other]|
| [ ] Confirm DJ     28 Dec | | Name *                    |
| THIS WEEK                 | | [ Rahim & Sara's wedding ]|
| [ ] Print cards     4 Jan | | Functions                 |
| LATER                     | | [x] Holud      [ date ]   |
| [ ] Pay caterer     3 Feb | | [x] Wedding    [ date ]   |
| DONE (12)              >  | | [x] Reception  [ date ]   |
|                      [+]  | | [+ Add function]          |
|                           | |      [ Create plan ]      |
+---------------------------+ +---------------------------+
```

**Other states**

- **Empty:** each tab explains itself and has one clear button, such as "Add your first guests".
- **Loading:** a simple placeholder, only if loading takes long enough to notice.
- **Error:** a failed save keeps everything typed and explains the problem. A failed restore says current data is unchanged.

**Simple screens:** Onboarding has 2 pages. Backup shows the last backup date and two buttons. Help has common questions and a contact button. Privacy shows the full policy offline. About shows the version and open-source licences.

---

## 8. Development timeline

| Phase | Result | What controls the time |
|---|---|---|
| 3. Design | Clickable prototype | My work: minutes. Then your review |
| 4 and 5. MVP and trial APK | Tested, installable APK | My work: roughly an hour or two, mostly builds, tests and fixes. Then your phone testing |
| 6. Production | v1.0 features | Similar to the MVP, plus your feedback rounds |
| 7. Compliance | Policy audit, privacy page | My work: minutes. You put the page online |
| 8. Release | Signed bundle and store material | My work: minutes. You keep the signing key |
| Closed test | Required for newer personal accounts | **At least 14 days with 12 testers** |
| Google review | Account and app review | Set by Google |

My times are estimates. **The Google Play account problem in section 10 could take longer than everything else**, so it should be settled first.

---

## 9. Testing strategy

| Level | What it covers | Where |
|---|---|---|
| Unit | Headcounts, seating limits, budget totals, validation, money input, Bangla digits | Here |
| Database | Save, search, cascades, seating safety, migrations | Here, Robolectric |
| Backup | Full round trip, damaged file, broken links, newer format version | Here |
| UI | Main journeys, navigation, rotation, empty states, large text | Here, Compose with Robolectric |
| Scale | 1,000 households and 10 functions | Here |
| Static | Android Lint, merged permissions, APK signature | Here |
| Emulator | Install, main journeys, offline use, crash check | Here, slow without hardware acceleration |
| Real phone | Speed, TalkBack, dialler, sharing, keyboard | **Your phone, using my checklist** |

**Trial is ready when:** all automated tests pass, Lint has no errors, there are no known crashes, and the APK signature is verified. The trial report will separate "tested here" from "needs checking on your phone".

---

## 10. Google Play compliance checklist

| Area | Plan | Phase |
|---|---|---|
| **Developer account** | **Resolve the terminated ALISTER 201 LLC account first.** Publishing from another account before then risks that account too | Before 8 |
| Target API | API 36 | 4 |
| Permissions | Only those in 6.5; check the merged manifest | 5, 7 |
| Other people's data | Guests did not install the app. Ask only for what is needed, store children as a number, and explain this in the policy | 3, 7 |
| Privacy policy | Public HTTPS page and a copy in the app | 7 |
| Data Safety | Expected "no data collected", because data stays on the phone. **Confirm by auditing the final build**, above all if billing is added | 7 |
| Account deletion | Not applicable, no accounts. Help explains how to delete a plan or all data | 7 |
| Content rating | Complete the questionnaire truthfully | 8 |
| Target audience | Adults (18+); not designed for children | 8 |
| Ads | Declare "No ads" | 8 |
| Payments | If Pro is approved, use Google Play Billing only. The budget and gift screens record money but never move it | 6, 8 |
| Repetitive content | Shares some code structure with CoverDate, but purpose, screens and design must be clearly different | 3, 8 |
| Intellectual property | Original icon and images, name check, no copied templates | 3, 8 |
| Claims | No "best" or "number 1", and no fake reviews | 8 |
| Closed test | 12 testers for 14 days, if your account type requires it | 8 |

Google makes the final decision, so approval cannot be guaranteed. Policies will be checked again in Phase 7.

---

## 11. Decisions for you

| # | Question | My recommendation |
|---|---|---|
| 1 | Name | **GuestTally**, because Guestplan is taken |
| 2 | Price | Free with a one-time **Pro** in v1.0. Choose "all free" if the no-internet promise matters more |
| 3 | Scope | MVP and v1.0 split as in section 2.1 |
| 4 | Language | **Bangla and English** from the trial, because it is the clearest gap I found |

The package name can wait until Phase 4, but it must match the company that will really publish the app. It can never change after the first upload.

## Sources

- [Google Play target API requirement](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en)
- [Google Play testing requirement](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)
- [Guestplan on Google Play](https://play.google.com/store/apps/details?id=com.guestplan.android)
- [MyWed on Google Play](https://play.google.com/store/apps/details?id=app.mywed.android)
- [WeddingWire on Google Play](https://play.google.com/store/apps/details?id=com.weddingwire.user)
- [Wedsly on Google Play](https://play.google.com/store/apps/details?id=com.wedbox.planning)
- [WedGuest on Google Play](https://play.google.com/store/apps/details?id=com.wedding.planner.guest.list)
- [Wedding Plan on Google Play](https://play.google.com/store/apps/details?id=com.htmedia.weddingplan)
- [Vernans on Google Play](https://play.google.com/store/apps/details?id=com.guestlist.event)
- [GuestListX on Google Play](https://play.google.com/store/apps/details?id=io.github.kitvara.guestlistx)
