# Atithi TV — guide for the AI developer

The owner writes in Bengali (বাংলা). Reply in Bengali, in plain words (the owner is not a programmer);
keep code, commands and file names as they are.

## The products

| Product | What it is | Package |
|---|---|---|
| Atithi TV | Hotel TV launcher: guest welcome, room service, housekeeping, bill, check-out wipe | `com.atithitv.launcher` (flavor `atithi`) |
| Rangs Hotel TV | Same launcher for the Rangs brand | `com.rangs.hotelmode` (flavor `rangs`) |
| Atithi Signage | Digital signage / showroom screens (playlists, layouts, power schedule, reports) | `com.atithitv.signage` (flavor `signage`) |

One server runs all of them: https://app.atithitv.com (Render service `hotel-tv`, Starter plan, see `render.yaml`).

## Layout

```
server/            Node 22 + express + ws + node:sqlite (no ORM)
  src/server.js    all HTTP/WebSocket routes, multi-hotel accounts, signage CMS
  src/db.js        schema + migrations (addColumns)
  src/backup.js    nightly encrypted S3/B2/R2 backup, presignV4 for R2 uploads
  src/xlsx.js      tiny Excel writer for reports
  tv-src/          SOURCE of the TV screen (tv.js, tv.css)
  public/tv/       BUILT TV screen — never edit by hand, run `npm run build:tv`
  public/admin/    admin panel (admin.js, admin.css, i18n.js = English layer over Bengali UI)
  public/site/     marketing site; public/demo/ showroom demo products
  vendor/          pdf.js (served at /vendor/…, no CDN)
  test/api.test.js server tests
android/app/src/
  main/            shared Kotlin: Launcher, Bridge (JS bridge), MediaCache, Updater, LocalServer…
  atithi/          Atithi-only code (also used by signage via sourceSets)
  rangs/, signage/ brand resources
  test/            JVM unit tests (MediaCacheTest)
tools/tv-setup/    Windows .bat scripts to install/restore APKs on TVs over ADB (keep CRLF line endings)
tools/promo-video/ Playwright scripts that record promo videos
docs/              manuals, proposals, SOPs
```

## Commands

```bash
cd server && npm install
npm test                 # must pass before any commit
npm run build:tv         # after editing server/tv-src/*  (output targets chrome51 — old TVs)
npm start                # local server

cd android
./gradlew assembleAtithiRelease     # also assembleRangsRelease, assembleSignageRelease
./gradlew testAtithiDebugUnitTest
```

The Android build copies `server/public/tv` and `server/public/admin` into the APK (`copyGuestScreen`),
so rebuild the TV screen before building an APK.

Versions live in `android/app/build.gradle.kts`: atithi `versionCode`/`versionName` in defaultConfig,
signage has its own. Bump the version for every APK given to the owner. APK name: `atithi-tv-<ver>-release.apk` etc.

## Rules (do not break)

1. **No secrets in git.** Never commit `android/keystore.properties`, `*.jks`, `*.keystore`, any key folder,
   `.env`, or values of Render env vars (`ADMIN_PASSWORD`, `BACKUP_*`, `MEDIA_*`). If the owner pastes a
   secret in chat, tell them to rotate it and put it in Render → Environment instead.
2. **Rangs must not look like Atithi.** No Atithi name, logo, colours or wording in the `rangs` flavor or on Rangs screens.
3. **No personal contact details** (owner's phone number, email) anywhere in code, assets, videos or docs.
4. **Old TVs:** TV code must run on Chrome 51 WebViews (esbuild target chrome51; avoid newer browser APIs without a fallback).
5. **Keep security headers.** Don't weaken `X-Frame-Options: DENY` or other server security for convenience.
6. **Data safety:** schema changes go through `db.js` migrations that keep existing data; never delete
   `/var/data` or reset the database.
7. **Tests:** add or update a test in `server/test/api.test.js` for every server change; all must pass.
8. Work on a branch and tell the owner what changed; don't merge or deploy without the owner's OK.
   Render deploys automatically from the branch it is connected to.

## Things only the owner can do

Testing on a real TV, Render/Cloudflare dashboard settings, signing keys, and business decisions
(prices, buyers). Say clearly when a step needs them.
