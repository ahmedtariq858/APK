# খাতা বন্ধু — Play Console-এ পাবলিশ করার সম্পূর্ণ গাইড

> অরগানাইজেশন অ্যাকাউন্টে ১২ জন টেস্টার / ১৪ দিনের Closed Testing লাগে না — সরাসরি Production-এ পাঠাতে পারবেন।

## ০. শুরুর আগে — ৩টি জরুরি কাজ

1. **Upload key সুরক্ষিত রাখুন।** `keystore/khatabondhu-upload.jks` আর `keystore.properties` (পাসওয়ার্ড) — এই দুটি ফাইল Google Drive / পেনড্রাইভে **২টি আলাদা জায়গায়** রাখুন। এগুলো GitHub-এ নেই (ইচ্ছা করেই)। হারালে Play Console-এ "Request upload key reset" করতে হবে।
2. **Package name ঠিক করুন।** এখন আছে `com.khatabondhu.app`। আপনার প্রতিষ্ঠানের ডোমেইন থাকলে (যেমন `com.yourcompany.khata`) পাবলিশের **আগেই** `app/build.gradle.kts`-এ `applicationId` বদলান — পাবলিশের পর আর বদলানো যায় না।
3. **Privacy Policy অনলাইনে রাখুন।** `play-store/privacy-policy.html`-এ প্রতিষ্ঠানের নাম, ইমেইল ও তারিখ বসিয়ে যেকোনো পাবলিক URL-এ রাখুন (প্রতিষ্ঠানের ওয়েবসাইট, Google Sites, বা GitHub Pages)। Play Console এই URL চাইবে।

## ১. অ্যাপ তৈরি
Play Console → **Create app**
- App name: `খাতা বন্ধু - দোকানের হিসাব`
- Default language: **Bengali – bn-BD**
- App or game: **App** · Free or paid: **Free**
- ঘোষণাগুলোতে টিক দিন → Create app

## ২. Store listing (Grow users → Store presence → Main store listing)
`play-store/store-listing.md` থেকে কপি-পেস্ট করুন:
- App name, Short description, Full description
- App icon → `play-store/icon-512.png`
- Feature graphic → `play-store/feature-graphic-1024x500.png`
- Phone screenshots → `play-store/screenshots/phone/` এর ৮টি ছবি (ক্রম অনুযায়ী)
- Category: **Business**, Contact email: প্রতিষ্ঠানের ইমেইল

## ৩. App content (Policy → App content) — যা উত্তর দেবেন
| প্রশ্ন | উত্তর |
|---|---|
| Privacy policy | আপনার হোস্ট করা privacy-policy URL |
| Ads | **No, my app does not contain ads** |
| App access | **All functionality is available without special access** (লগইন নেই) |
| Content rating | প্রশ্নাবলি পূরণ করুন: Category **Utility / Productivity / Other** → সহিংসতা, যৌনতা, ভাষা, মাদক, জুয়া — সব **No**; ইউজাররা নিজেদের মধ্যে যোগাযোগ/কনটেন্ট শেয়ার করে? **No**; লোকেশন শেয়ার **No** → ফল সাধারণত সবার জন্য (Everyone / 3+) |
| Target audience | **18 and over** (ব্যবসায়ীদের জন্য) |
| News app | No |
| Data safety | নিচে দেখুন |
| Government app | No |
| Financial features | অ্যাপটি লোন, পেমেন্ট, ব্যাংকিং বা বিনিয়োগ সেবা দেয় না — শুধু নিজের হিসাব লেখার খাতা। তালিকায় এর সবচেয়ে কাছের অপশন বেছে নিন; লোন/পেমেন্ট সংক্রান্ত কিছু বাছবেন না |
| Health | No |

### Data safety ফর্ম
- *Does your app collect or share any of the required user data types?* → **No**
  (সব ডেটা শুধু ফোনে থাকে; অ্যাপের INTERNET পারমিশনই নেই। Play-র সংজ্ঞায় ডিভাইসের বাইরে না পাঠালে তা "collected" নয়।)
- *Is all of the user data collected by your app encrypted in transit?* → প্রযোজ্য নয় (কিছু পাঠানো হয় না)
- *Do you provide a way for users to request that their data is deleted?* → অ্যাপের ভেতর "সব ডেটা মুছে ফেলুন" আছে

## ৪. Release (Test and release → Production)
1. **Countries/regions:** Bangladesh (চাইলে India ও অন্যান্য দেশ)
2. **Create new release**
3. Play App Signing চালু রাখুন (ডিফল্ট — Google app signing key রাখবে, আপনার কাছেরটা শুধু upload key)
4. **App bundle আপলোড:** `KhataBondhu-v1.0.0.aab`
5. Release notes: `store-listing.md`-এর নিচ থেকে কপি করুন
6. **Next → Save → Send for review**

প্রথম রিভিউতে কয়েক দিন থেকে এক সপ্তাহ বা তার বেশি সময় লাগতে পারে।

> চাইলে প্রথমে **Internal testing**-এ একই AAB দিয়ে নিজের ফোনে Play Store থেকে ইনস্টল করে দেখে নিন — কোনো অপেক্ষা নেই।

## ৫. পরের আপডেট কীভাবে দেবেন
1. `app/build.gradle.kts`-এ `versionCode` ১ বাড়ান (1 → 2) আর `versionName` বদলান (1.0.0 → 1.1.0)
2. বিল্ড:
   ```bash
   ./gradlew bundleRelease          # Play-র জন্য AAB
   ./gradlew assembleRelease        # নিজে টেস্ট করার APK
   ```
   ফাইল পাবেন: `app/build/outputs/bundle/release/app-release.aab` ও `app/build/outputs/apk/release/app-release.apk`
3. Production → Create new release → নতুন AAB আপলোড

বিল্ডের জন্য প্রজেক্টের রুটে `keystore.properties` আর `keystore/` ফোল্ডার থাকতে হবে।

## ৬. স্ক্রিনশট আবার বানাতে চাইলে
```bash
./gradlew :app:recordRoborazziDebug     # আসল অ্যাপের UI থেকে ছবি তোলে (play-store/screenshots/raw)
python3 tools/make_store_assets.py      # ক্যাপশনসহ স্টোর স্ক্রিনশট ও ফিচার গ্রাফিক
python3 tools/make_icons.py             # আইকন
```

## ৭. ভবিষ্যতে আয় করতে চাইলে
এখন অ্যাপে বিজ্ঞাপন নেই। পরে AdMob যোগ করলে:
- INTERNET পারমিশন যোগ হবে
- Data safety ফর্ম ও Privacy policy আপডেট করতে হবে, Ads → **Yes**
- অ্যাপের ভেতরের প্রাইভেসি টেক্সটও (`SettingsScreen.kt`-এর `PRIVACY_TEXT`) বদলাতে হবে
