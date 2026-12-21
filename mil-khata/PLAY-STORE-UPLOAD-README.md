# 🍛 মিল খাতা — Play Store-এ আপলোড করার সম্পূর্ণ গাইড

খাতা বন্ধু যেভাবে পাবলিশ করেছিলেন, মিল খাতাও প্রায় একইভাবে করবেন। এই গাইড ধাপে ধাপে মেনে চলুন।

> **আপনার অ্যাকাউন্ট অরগানাইজেশন অ্যাকাউন্ট।** তাই ১২ জন টেস্টার দিয়ে ১৪ দিনের Closed Testing লাগবে না। সরাসরি **Production**-এ পাঠাতে পারবেন।
>
> Google মাঝে মাঝে Play Console-এর মেনু বা বাটনের নাম বদলায়। এই গাইডের নামের সাথে হুবহু না মিললে কাছাকাছি নামের মেনু খুঁজুন।

---

## ⚡ এক নজরে সব তথ্য (কপি-পেস্টের জন্য)

| বিষয় | তথ্য |
|---|---|
| **App name** (Play Store) | `মিল খাতা - মেসের হিসাব` (২২ অক্ষর) |
| **ফোনে আইকনের নিচে নাম** | মিল খাতা |
| **Package name** | `com.khatabondhu.milkhata` |
| **Version** | 1.0.0 (version code 1) |
| **আপলোডের ফাইল** | `1-Play-Store-Upload/MilKhata-v1.0.0.aab` |
| **পরীক্ষার ফাইল** | `1-Play-Store-Upload/MilKhata-v1.0.0.apk` (Play-তে আপলোড নয়) |
| **Default language** | Bengali – bn-BD |
| **App or game / Free or paid** | App / Free |
| **App category** | Productivity (অথবা Finance) |
| **Ads** | No |
| **App access** | All functionality available without restrictions |
| **Content rating** | সব প্রশ্নে No → সাধারণত Everyone / 3+ |
| **Target audience** | 18 and over |
| **Data safety** | Does your app collect or share user data? → **No** |
| **Advertising ID** | No |
| **Financial features** | কোনো আর্থিক সেবা নেই |
| **Countries** | Bangladesh (চাইলে আরও) |
| **Upload key** | `4-Upload-Key-SECRET/keystore/milkhata-upload.jks` (alias: `upload`) |
| **Android** | 7.0+ (API 24) · Target API 36 · কোনো পারমিশন নেই · ইন্টারনেট লাগে না |
| **প্রকাশক** | Tariq enterprises LLC |
| **স্টোরে অ্যাপের লিংক (পাবলিশের পর)** | `https://play.google.com/store/apps/details?id=com.khatabondhu.milkhata` |

**Short description (৭৮ অক্ষর):**
```
মিল, বাজার, জমা ও ভাড়ার হিসাব। মিল রেট অটো, মাস শেষে কে পাবে কে দেবে এক চাপে।
```

**Full description:** `store-listing.md` ফাইলের "Full description" অংশ পুরোটা কপি করুন।

**Release notes:**
```
<bn-BD>
মিল খাতার প্রথম সংস্করণ! রোজকার মিল, বাজার, জমা, অটো মিল রেট, মাসিক রিপোর্ট ও ব্যাকআপ।
</bn-BD>
<en-US>
First release of Mil Khata: daily meals, bazar & expenses, deposits, automatic meal rate, monthly report and backup.
</en-US>
```

**গ্রাফিক্স:** আইকন `2-App-Icon/MilKhata-icon-512.png` · ফিচার গ্রাফিক `3-Store-Graphics/feature-graphic-1024x500.png` · স্ক্রিনশট `3-Store-Graphics/screenshots-phone/01…08.png`

**প্রাইভেসি পলিসি:** `privacy-policy.html`-এ শুধু সাপোর্ট ইমেইল বসিয়ে অনলাইনে রাখুন, তারপর লিংকটি Play Console-এ দিন ([২.৩](#২৩-প্রাইভেসি-পলিসি-অনলাইনে-রাখুন))।

---

## 📑 সূচিপত্র

1. [কোন ফাইল কোথায় আছে](#১-কোন-ফাইল-কোথায়-আছে)
2. [শুরুর আগে জরুরি প্রস্তুতি](#২-শুরুর-আগে-জরুরি-প্রস্তুতি)
3. [Play Console-এ নতুন অ্যাপ তৈরি](#৩-play-console-এ-নতুন-অ্যাপ-তৈরি)
4. [App content: নীতিমালার ঘোষণা](#৪-app-content-নীতিমালার-ঘোষণা)
5. [Store listing: স্টোরের পাতা সাজানো](#৫-store-listing-স্টোরের-পাতা-সাজানো)
6. [Production-এ রিলিজ ও রিভিউতে পাঠানো](#৬-production-এ-রিলিজ-ও-রিভিউতে-পাঠানো)
7. [রিভিউয়ের পর যা করবেন](#৭-রিভিউয়ের-পর-যা-করবেন)
8. [পরের আপডেট কীভাবে দেবেন](#৮-পরের-আপডেট-কীভাবে-দেবেন)
9. [সোর্স কোড খোলা ও বিল্ড করা](#৯-সোর্স-কোড-খোলা-ও-বিল্ড-করা)
10. [সাধারণ সমস্যা ও সমাধান](#১০-সাধারণ-সমস্যা-ও-সমাধান)
11. [শেষ চেকলিস্ট](#১১-শেষ-চেকলিস্ট)

---

## ১. কোন ফাইল কোথায় আছে

| ফাইল | কী কাজে লাগবে |
|---|---|
| `1-Play-Store-Upload/MilKhata-v1.0.0.aab` | **Play Console-এ এটিই আপলোড করবেন** |
| `1-Play-Store-Upload/MilKhata-v1.0.0.apk` | নিজের ফোনে ইনস্টল করে পরীক্ষা করার জন্য (Play-তে আপলোড করবেন না) |
| `2-App-Icon/MilKhata-icon-512.png` | অ্যাপ আইকন (512×512) |
| `3-Store-Graphics/feature-graphic-1024x500.png` | ফিচার গ্রাফিক (1024×500) |
| `3-Store-Graphics/screenshots-phone/01…08.png` | ফোনের ৮টি স্ক্রিনশট (1080×1920) |
| `1-Play-Store-Upload/store-listing.md` | অ্যাপের নাম, বিবরণ, রিলিজ নোট: কপি করে বসানোর জন্য |
| `1-Play-Store-Upload/privacy-policy.html` / `.txt` | প্রাইভেসি পলিসি (অনলাইনে রাখতে হবে) |
| `4-Upload-Key-SECRET/keystore/milkhata-upload.jks` | 🔑 Upload key (**গোপন, কাউকে দেবেন না**) |
| `4-Upload-Key-SECRET/keystore.properties` | 🔑 Upload key-এর পাসওয়ার্ড (**গোপন**) |
| `5-Source-Code.zip` | অ্যাপের সম্পূর্ণ সোর্স কোড |

> AAB, APK আর Upload key সোর্স কোডের ZIP-এ নেই। এগুলো এই প্যাকেজের আলাদা ফোল্ডারে আছে।

---

## ২. শুরুর আগে জরুরি প্রস্তুতি

### ২.১ 🔑 Upload key নিরাপদে রাখুন (সবচেয়ে জরুরি)
`milkhata-upload.jks` আর `keystore.properties`, এই দুটি ফাইল **কমপক্ষে দুটি আলাদা জায়গায়** রাখুন। যেমন Google Drive-এর একটি প্রাইভেট ফোল্ডারে, আর একটি পেনড্রাইভে।

- পরের প্রতিটি আপডেট এই key দিয়েই সাইন করতে হবে।
- হারিয়ে গেলে Play Console থেকে Google-এর কাছে "upload key reset"-এর অনুরোধ করতে হবে। তাতে সময় লাগে।
- এগুলো কখনো GitHub-এ বা পাবলিক কোথাও রাখবেন না।
- ⚠️ এটি **খাতা বন্ধুর key থেকে আলাদা**। দুটি অ্যাপের key আলাদা ফোল্ডারে নাম দিয়ে রাখুন, যেন গুলিয়ে না যায়।

### ২.২ Package name একবার দেখে নিন
এখন অ্যাপের package name হলো **`com.khatabondhu.milkhata`**।
- পাবলিশ হয়ে গেলে এটি **আর কখনো বদলানো যায় না**।
- আপনার প্রতিষ্ঠানের ডোমেইন দিয়ে নাম চাইলে (যেমন `com.yourcompany.mess`) পাবলিশের **আগেই** `app/build.gradle.kts` ফাইলে `applicationId` বদলে নতুন করে বিল্ড করুন ([অধ্যায় ৯](#৯-সোর্স-কোড-খোলা-ও-বিল্ড-করা) দেখুন)।
- এখনকার নামেই সমস্যা না থাকলে কিছু করার দরকার নেই।

### ২.৩ প্রাইভেসি পলিসি অনলাইনে রাখুন
Play Console একটি **পাবলিক URL** চাইবে।

1. `privacy-policy.html` (বা `.txt`) ফাইলটি যেকোনো টেক্সট এডিটরে খুলুন।
2. প্রতিষ্ঠানের নাম (Tariq enterprises LLC) আর তারিখ আগেই বসানো আছে। শুধু `[আপনার সাপোর্ট ইমেইল]` / `[your support email]` জায়গায় আপনার সাপোর্ট ইমেইল বসান।
3. ফাইলটি অনলাইনে রাখুন। যেকোনো একটি উপায়ে:
   - **প্রতিষ্ঠানের ওয়েবসাইট থাকলে:** যেমন `https://yourcompany.com/mess-privacy.html`
   - **Google Sites (বিনামূল্যে):** sites.google.com থেকে নতুন সাইট বানিয়ে লেখাটি পেস্ট করে Publish করুন
   - **GitHub Pages:** একটি পাবলিক রিপোজিটরিতে ফাইলটি রেখে Pages চালু করুন
4. লিংকটি ব্রাউজারে খুলে নিশ্চিত হন যে পেজটি লগইন ছাড়াই দেখা যায়।

### ২.৪ নিজের ফোনে অ্যাপটি পরীক্ষা করুন
`MilKhata-v1.0.0.apk` ফোনে নিয়ে ইনস্টল করুন। ফোন "Unknown sources" বা "Install unknown apps"-এর অনুমতি চাইলে দিন।

যা যা চেক করবেন:
- [ ] মেসের নাম দিয়ে শুরু করা
- [ ] কয়েকজন সদস্য যোগ করা (কন্টাক্ট থেকে নম্বর নেওয়া সহ)
- [ ] "মিল" ট্যাবে কয়েক দিনের মিল লেখা ("সবাই ২টি", "গতকালের মতো" বাটনসহ)
- [ ] বাজার যোগ করা: একবার মেসের ফান্ড থেকে, একবার কোনো সদস্যের নিজের টাকায়
- [ ] ঘর ভাড়া বা বিদ্যুৎ বিলের মতো "অন্যান্য খরচ" যোগ করা
- [ ] সদস্যদের জমা লেখা
- [ ] মিল রেট আর প্রত্যেকের "পাবে / দেবে" হাতে হিসাব করে মিলিয়ে দেখা
- [ ] সদস্যের পাতা থেকে SMS / হোয়াটসঅ্যাপ / শেয়ার
- [ ] রিপোর্ট শেয়ার
- [ ] সেটিংস থেকে ব্যাকআপ নেওয়া ও ফেরত আনা, ডার্ক মোড

> পরীক্ষার পর Play Store-এর ভার্সন ইনস্টল করতে চাইলে আগে এই APK আনইনস্টল করতে হতে পারে। কারণ Play Store-এর ভার্সন Google-এর key দিয়ে সাইন করা থাকে।

### ২.৫ অ্যাকাউন্ট ভেরিফিকেশন
Play Console-এর হোম পেজে কোনো ভেরিফিকেশন বাকি দেখালে (যেমন D-U-N-S নম্বর, প্রতিষ্ঠানের তথ্য, ফোন বা ইমেইল ভেরিফিকেশন) আগে সেগুলো শেষ করুন। নাহলে অ্যাপ পাবলিশ করা যাবে না।

---

## ৩. Play Console-এ নতুন অ্যাপ তৈরি

1. **https://play.google.com/console** এ লগইন করুন
2. **All apps** পাতায় **Create app** চাপুন
3. ঘরগুলো এভাবে পূরণ করুন:

| ঘর | কী লিখবেন / বাছবেন |
|---|---|
| App name | `মিল খাতা - মেসের হিসাব` |
| Default language | **Bengali – bn-BD** |
| App or game | **App** |
| Free or paid | **Free** ⚠️ (Free অ্যাপ পরে Paid করা যায় না) |
| Declarations | দুটি ঘোষণাতেই টিক দিন (Developer Program Policies ও US export laws) |

4. **Create app** চাপুন

এরপর অ্যাপের **Dashboard** খুলবে। সেখানে **"Set up your app"** নামে করণীয় কাজের একটি তালিকা দেখাবে। নিচের অধ্যায়গুলো সেই কাজগুলোই একে একে দেখায়।

---

## ৪. App content: নীতিমালার ঘোষণা

মেনু: **Policy and programs → App content** (অথবা Dashboard-এর তালিকা থেকে প্রতিটি কাজ খুলুন)

### ৪.১ Privacy policy
- [অধ্যায় ২.৩](#২৩-প্রাইভেসি-পলিসি-অনলাইনে-রাখুন)-এ বানানো URL দিন → **Save**

### ৪.২ App access
- **All functionality in my app is available without any access restrictions** বাছুন। অ্যাপে কোনো লগইন বা পিন নেই।

### ৪.৩ Ads
- **No, my app does not contain ads**

### ৪.৪ Content rating
**Start questionnaire** চাপুন:
1. ইমেইল দিন, Category: **All Other App Types** (বা Utility/Productivity ধরনের যেটি দেখায়)
2. প্রশ্নের উত্তর:
   - সহিংসতা, ভয়, যৌনতা, অশালীন ভাষা, মাদক: **No**
   - জুয়া বা আসল টাকায় বাজি: **No**
   - ইউজাররা নিজেদের মধ্যে চ্যাট বা কনটেন্ট শেয়ার করতে পারে: **No**
   - ইউজারের লোকেশন শেয়ার হয়: **No**
   - ডিজিটাল পণ্য কেনা যায়: **No**
3. **Save → Next → Submit**। রেটিং সাধারণত সবার জন্য উপযোগী (Everyone / 3+) আসবে।

### ৪.৫ Target audience and content
- Target age: **18 and over** বাছুন (মেসের সদস্যরা সাধারণত বিশ্ববিদ্যালয়ের ছাত্র বা চাকরিজীবী)
- শিশুদের আকর্ষণ করার প্রশ্ন এলে: **No**

### ৪.৬ Data safety
এই ফর্মটি সাবধানে পূরণ করুন। ভুল উত্তর দিলে অ্যাপ রিজেক্ট হতে পারে।

| প্রশ্ন | উত্তর |
|---|---|
| Does your app collect or share any of the required user data types? | **No** |

কারণ: অ্যাপের ইন্টারনেট পারমিশনই নেই, তাই কোনো তথ্য ফোনের বাইরে যায় না। Google-এর সংজ্ঞায় ফোনের বাইরে না পাঠালে সেটাকে "collect" ধরা হয় না।

**No** বাছলে বাকি প্রশ্নগুলো সাধারণত আর আসে না। এরপর **Next → Save** চাপুন।

### ৪.৭ বাকি ঘোষণাগুলো

| ঘোষণা | উত্তর |
|---|---|
| Advertising ID | **No** (অ্যাপ Advertising ID ব্যবহার করে না) |
| News app | **No** |
| Government app | **No** |
| Health apps | **My app does not have any health features** |
| Financial features | অ্যাপটি লোন, পেমেন্ট, ব্যাংকিং, বিনিয়োগ বা ক্রিপ্টো সেবা দেয় **না**। এটি শুধু মেসের খরচ লিখে রাখার খাতা। তালিকায় "কোনো আর্থিক সেবা নেই" ধরনের অপশন থাকলে সেটি বাছুন। লোন বা পেমেন্ট সংক্রান্ত কোনো অপশন বাছবেন না। |
| COVID-19 / অন্যান্য | প্রযোজ্য নয়, তাই **No** |

---

## ৫. Store listing: স্টোরের পাতা সাজানো

মেনু: **Grow users → Store presence → Main store listing**

### ৫.১ লেখা
`1-Play-Store-Upload/store-listing.md` ফাইল খুলে কপি-পেস্ট করুন:

| ঘর | সীমা | কোথা থেকে নেবেন |
|---|---|---|
| App name | ৩০ অক্ষর | `মিল খাতা - মেসের হিসাব` (২২ অক্ষর) |
| Short description | ৮০ অক্ষর | store-listing.md-এর "Short description" অংশ |
| Full description | ৪০০০ অক্ষর | store-listing.md-এর "Full description" অংশ |

### ৫.২ গ্রাফিক্স

| ঘর | ফাইল |
|---|---|
| App icon | `2-App-Icon/MilKhata-icon-512.png` |
| Feature graphic | `3-Store-Graphics/feature-graphic-1024x500.png` |
| Phone screenshots | `3-Store-Graphics/screenshots-phone/` থেকে ০১ থেকে ০৮ পর্যন্ত ক্রম অনুযায়ী (কমপক্ষে ২টি লাগে, ৮টিই দিন) |

ট্যাবলেট বা Chromebook-এর স্ক্রিনশট ঐচ্ছিক। না দিলেও চলবে।

**Save** চাপুন।

### ৫.৩ Store settings
মেনু: **Grow users → Store presence → Store settings**
- **App category:** Productivity (অথবা Finance)
- **Tags:** Productivity, Finance, Budget-জাতীয় যেগুলো দেখায় (সর্বোচ্চ ৫টি)
- **Contact details → Email:** প্রতিষ্ঠানের সাপোর্ট ইমেইল (বাধ্যতামূলক, স্টোরে দেখাবে)
- Website: থাকলে দিন

---

## ৬. Production-এ রিলিজ ও রিভিউতে পাঠানো

### ৬.১ দেশ নির্বাচন
মেনু: **Test and release → Production → Countries / regions**
- **Add countries / regions** চাপুন → **Bangladesh** বাছুন
- চাইলে India সহ অন্যান্য দেশও যোগ করতে পারেন → **Save**

### ৬.২ নতুন রিলিজ তৈরি
1. **Test and release → Production → Create new release**
2. **App signing:** Google Play App Signing ব্যবহারের প্রস্তাব এলে **রাজি হন** (এটাই ডিফল্ট ও নিরাপদ)।
   - Google নিজের কাছে আসল "app signing key" রাখবে।
   - আপনার `milkhata-upload.jks` হলো শুধু "upload key"।
3. **App bundles → Upload** চাপুন → `MilKhata-v1.0.0.aab` বেছে নিন
   - আপলোড শেষে নিচে Version code **1** আর Version name **1.0.0** দেখাবে
4. **Release name:** স্বয়ংক্রিয়ভাবে `1 (1.0.0)` বসবে। এটাই রাখুন।
5. **Release notes:** `store-listing.md`-এর নিচের "Release notes" অংশ কপি করে বসান
6. **Next** চাপুন
7. রিভিউ পাতায় কোনো **Error** (লাল চিহ্ন) থাকলে ঠিক করুন। **Warning** (হলুদ চিহ্ন) থাকলে পড়ে দেখুন, সাধারণত সেগুলো রেখেও এগোনো যায়।
8. **Save** চাপুন

### ৬.৩ রিভিউতে পাঠানো
1. বাম মেনুতে **Publishing overview** খুলুন
2. সব পরিবর্তন তালিকায় দেখাবে → **Send changes for review**
3. Managed publishing চালু থাকলে রিভিউ পাশের পরে **Publish** বাটন চাপতে হবে। চালু না থাকলে পাশ হলেই অ্যাপ নিজে থেকে প্রকাশ হবে।

⏳ **কত সময় লাগে:** নতুন অ্যাপের প্রথম রিভিউতে সাধারণত কয়েক দিন থেকে এক সপ্তাহ লাগে, কখনো আরও বেশি।

> 💡 **ঐচ্ছিক কিন্তু ভালো অভ্যাস:** Production-এ পাঠানোর আগে **Test and release → Internal testing**-এ একই AAB আপলোড করুন। নিজের ইমেইলকে টেস্টার হিসেবে যোগ করে Play Store থেকে ইনস্টল করে দেখুন। Internal testing-এ রিভিউয়ের জন্য অপেক্ষা করতে হয় না।

---

## ৭. রিভিউয়ের পর যা করবেন

- ✅ **পাস হলে:** Play Console আর ইমেইলে জানানো হবে। স্টোরে অ্যাপ দেখা যেতে কয়েক ঘণ্টা লাগতে পারে।
  - অ্যাপের লিংক হবে: `https://play.google.com/store/apps/details?id=com.khatabondhu.milkhata`
  - অ্যাপের ভেতরের "রেটিং দিন" ও "শেয়ার" বাটন এই লিংকেই যায়।
- ❌ **রিজেক্ট হলে:** ইমেইলে কারণ লেখা থাকবে। সমস্যাটা ঠিক করে আবার জমা দিন। সাধারণ কারণগুলো [অধ্যায় ১০](#১০-সাধারণ-সমস্যা-ও-সমাধান)-এ দেওয়া আছে।
- 📊 পাবলিশের পর **Quality → Android vitals**-এ দেখতে পাবেন অ্যাপ কোনো ফোনে ক্র্যাশ করছে কিনা।
- ⭐ **Ratings and reviews**-এ ইউজারদের রিভিউয়ের উত্তর দিন। এতে স্টোরে অ্যাপের অবস্থান ভালো হয়।

---

## ৮. পরের আপডেট কীভাবে দেবেন

1. সোর্স কোডে প্রয়োজনীয় পরিবর্তন করুন
2. `app/build.gradle.kts` ফাইলে:
   ```kotlin
   versionCode = 2          // প্রতিবার আগের থেকে ১ বেশি দিতে হবে
   versionName = "1.1.0"    // এটা ইউজাররা দেখবে
   ```
3. নতুন AAB বিল্ড করুন ([অধ্যায় ৯](#৯-সোর্স-কোড-খোলা-ও-বিল্ড-করা))। বিল্ডটা **অবশ্যই একই upload key দিয়ে** সাইন হতে হবে।
4. **Production → Create new release** → নতুন AAB আপলোড → Release notes লিখুন → **Send for review**

আপডেটের রিভিউ সাধারণত প্রথমবারের চেয়ে দ্রুত হয়।

---

## ৯. সোর্স কোড খোলা ও বিল্ড করা

### ৯.১ যা লাগবে
- **Android Studio** (সর্বশেষ ভার্সন): https://developer.android.com/studio
- কম্পিউটারে কমপক্ষে ৮ GB RAM থাকলে ভালো
- প্রথমবার বিল্ড করার সময় ইন্টারনেট লাগবে (লাইব্রেরি ডাউনলোড হবে)

### ৯.২ প্রজেক্ট খোলা
1. `MilKhata-source-v1.0.0.zip` আনজিপ করুন
2. Android Studio → **File → Open** → আনজিপ করা `MilKhata` ফোল্ডার বাছুন
3. **Trust project** চাপুন। এরপর Gradle sync শেষ হওয়া পর্যন্ত অপেক্ষা করুন (প্রথমবার কয়েক মিনিট লাগে)।
4. Android Studio `local.properties` ফাইল নিজেই তৈরি করে নেবে

### ৯.৩ Upload key বসানো (রিলিজ বিল্ডের জন্য)
প্রজেক্টের মূল ফোল্ডারে ফাইলগুলো এভাবে রাখুন:
```
MilKhata/
├── keystore/
│   └── milkhata-upload.jks
├── keystore.properties
├── app/
└── ...
```
`keystore.properties` ফাইলের ভেতরে পাসওয়ার্ড আর key-এর তথ্য আগে থেকেই লেখা আছে। কিছু বদলাতে হবে না।

### ৯.৪ বিল্ড করা
**Android Studio দিয়ে:** নিচের **Terminal** ট্যাব খুলে কমান্ডগুলো চালান।

```bash
# Play Store-এ আপলোডের AAB
./gradlew bundleRelease
# → app/build/outputs/bundle/release/app-release.aab

# নিজে পরীক্ষার জন্য APK
./gradlew assembleRelease
# → app/build/outputs/apk/release/app-release.apk

# টেস্ট চালানো
./gradlew testDebugUnitTest
```
Windows-এ `./gradlew`-এর বদলে `gradlew.bat` লিখুন।

**অথবা মেনু দিয়ে:** **Build → Generate Signed App Bundle / APK** → **Android App Bundle** → `keystore/milkhata-upload.jks` বেছে `keystore.properties`-এর পাসওয়ার্ড দিন → **release** বাছুন।

### ৯.৫ কোডের কোথায় কী আছে
```
app/src/main/java/com/khatabondhu/mess/
├── MainActivity.kt            অ্যাপ শুরু
├── MessApp.kt                 ডেটাবেস ও সেটিংস তৈরি
├── data/                      ডেটাবেস (Room), ব্যাকআপ, সেটিংস
├── data/MessCalc.kt           মিল রেট ও সবার হিসাবের সূত্র
├── ui/AppNav.kt               স্ক্রিনগুলোর মধ্যে নেভিগেশন
├── ui/ViewModels.kt           স্ক্রিনের ডেটা
├── ui/theme/Theme.kt          রং, ফন্ট (রং বদলাতে চাইলে এখানে)
├── ui/components/             বাটন, কার্ড ইত্যাদি
├── ui/screens/                প্রতিটি স্ক্রিন
└── util/                      টাকা ও তারিখ ফরম্যাট, SMS/কল
app/src/main/res/values/strings.xml   অ্যাপের নাম
app/build.gradle.kts                  package name, version
tools/                                আইকন ও স্টোর গ্রাফিক্স বানানোর স্ক্রিপ্ট
```

### ৯.৬ স্ক্রিনশট বা আইকন আবার বানাতে চাইলে
```bash
./gradlew :app:recordRoborazziDebug     # আসল অ্যাপ থেকে স্ক্রিনের ছবি তোলে
python3 tools/make_store_assets.py      # ক্যাপশনসহ স্টোর স্ক্রিনশট ও ফিচার গ্রাফিক
python3 tools/make_icons.py             # আইকন
```
শেষের দুটি স্ক্রিপ্ট চালাতে Python 3 আর `pip install pillow` লাগবে।

---

## ১০. সাধারণ সমস্যা ও সমাধান

| সমস্যা | সমাধান |
|---|---|
| **"You need to use a different package name"** | এই package name আগেই অন্য কেউ ব্যবহার করছে। `applicationId` বদলে আবার বিল্ড করুন ([২.২](#২২-package-name-একবার-দেখে-নিন))। |
| **"Version code 1 has already been used"** | `versionCode` এক বাড়িয়ে আবার বিল্ড করুন। |
| **"The Android App Bundle was signed with the wrong key"** | আপলোড করা AAB অন্য key দিয়ে সাইন করা হয়েছে। `keystore/milkhata-upload.jks` দিয়ে আবার বিল্ড করুন (ভুল করে খাতা বন্ধুর key ব্যবহার হয়নি তো, দেখুন)। key হারিয়ে গেলে Play Console-এর **App integrity** পাতা থেকে upload key reset-এর অনুরোধ করুন। |
| **Privacy policy নিয়ে রিজেক্ট** | URL কাজ করছে কিনা, লগইন ছাড়া খোলে কিনা, আর তাতে প্রতিষ্ঠানের নাম ও ইমেইল আছে কিনা দেখুন। |
| **Data safety-র অমিল নিয়ে রিজেক্ট** | পরে বিজ্ঞাপন বা অ্যানালিটিক্স যোগ করলে Data safety ফর্ম অবশ্যই আপডেট করুন। এখনকার ভার্সনে উত্তর "No"। |
| **"Misleading claims" / মেটাডেটা নিয়ে রিজেক্ট** | বিবরণে অন্য কোনো ব্র্যান্ডের নাম বা অতিরঞ্জিত দাবি রাখবেন না। এখনকার লেখায় এমন কিছু নেই। |
| **Target API level-এর সতর্কতা** | এখন targetSdk 36। পরে Google নতুন লেভেল বাধ্যতামূলক করলে `app/build.gradle.kts`-এ `targetSdk` ও `compileSdk` বাড়াতে হবে। |
| **ফোনে APK ইনস্টল হচ্ছে না** | একই অ্যাপের অন্য ভার্সন (যেমন Play Store-এর) থাকলে আগে সেটি আনইনস্টল করুন। |

---

## ১১. শেষ চেকলিস্ট

পাবলিশের আগে সবগুলোতে টিক দিন:

- [ ] Upload key ও পাসওয়ার্ড দুই জায়গায় ব্যাকআপ রাখা হয়েছে
- [ ] Package name চূড়ান্ত করা হয়েছে
- [ ] নিজের ফোনে APK পরীক্ষা করা হয়েছে
- [ ] প্রাইভেসি পলিসিতে নাম ও ইমেইল বসিয়ে অনলাইনে রাখা হয়েছে
- [ ] Play Console অ্যাকাউন্টের ভেরিফিকেশন সম্পূর্ণ
- [ ] App content-এর সব ঘোষণা (অধ্যায় ৪) সম্পূর্ণ
- [ ] Store listing: নাম, বিবরণ, আইকন, ফিচার গ্রাফিক, স্ক্রিনশট
- [ ] Store settings: Category ও সাপোর্ট ইমেইল
- [ ] Countries: Bangladesh যোগ করা হয়েছে
- [ ] Production-এ AAB আপলোড ও রিলিজ নোট দেওয়া হয়েছে
- [ ] **Send changes for review** চাপা হয়েছে 🎉

---

### অ্যাপের তথ্য এক নজরে
| | |
|---|---|
| অ্যাপের নাম | মিল খাতা |
| Package | `com.khatabondhu.milkhata` |
| Version | 1.0.0 (version code 1) |
| Android | 7.0 (API 24) থেকে চলবে · Target API 36 |
| পারমিশন | কোনোটিই না |
| ইন্টারনেট | লাগে না |
| বিজ্ঞাপন | নেই |
| ফন্ট | Hind Siliguri (SIL Open Font License) |
