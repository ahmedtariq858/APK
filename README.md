# REL Stock Display — ফিনিশড গুডস স্টক বোর্ড (Google TV)

ওয়্যারহাউজের সামনের ৬৫" টিভিতে ব্র্যান্ড অনুযায়ী স্টক দেখানোর অ্যাপ (লেআউট ২ — ব্র্যান্ড কলাম)।
সব তথ্য একটি গুগল শিট থেকে আসে। অ্যাপটি টিভির লঞ্চার (হোম স্ক্রিন) হিসেবে চলে।

- ৫টি ব্র্যান্ড কলাম: Rangs, Daewoo, Sony, LG, TCL (শিটে নতুন ব্র্যান্ড দিলে নতুন কলাম যোগ হবে)
- প্রতিটি মডেলের স্টক, ব্র্যান্ডের মোট এবং সর্বমোট স্টক
- কম স্টক লাল রঙে দেখায় (সীমা শিট থেকে ঠিক করা যায়)
- নিচে চলমান টিকার, উপরে অতিথিকে স্বাগত জানানোর বক্স
- ঘড়ি, বাংলা তারিখ, শেষ আপডেটের সময়
- বাইরের তাপমাত্রা, আবহাওয়া ও আর্দ্রতা
- ইন্টারনেট না থাকলে শেষ পাওয়া তথ্য দেখায়

**APK:** [`release/REL-Stock-Display-v1.3.apk`](release/REL-Stock-Display-v1.3.apk)

---

## ১. গুগল শিট তৈরি

1. [`sheet-template/REL-Stock-Template.xlsx`](sheet-template/REL-Stock-Template.xlsx) ডাউনলোড করুন।
2. Google Drive-এ আপলোড করে **Open with › Google Sheets** দিন, তারপর **File › Save as Google Sheets**।
3. শিটে ৩টি ট্যাব থাকবে। **ট্যাবের নাম বদলাবেন না।**

| ট্যাব | কী থাকে |
|---|---|
| `Stock` | কলাম: `Brand` · `Model` · `Qty` — প্রতিটি মডেল একটি লাইনে |
| `Ticker` | কলাম A-তে প্রতিটি লাইনে একটি নোটিশ (প্রথম সারি শিরোনাম) |
| `Settings` | প্রথম সারিতে সেটিংয়ের নাম, দ্বিতীয় সারিতে মান |

`Settings` ট্যাবের সেটিং:

| নাম | মানে | উদাহরণ |
|---|---|---|
| `board_title` | বড় শিরোনাম | ফিনিশড গুডস স্টক বোর্ড |
| `factory_name` | শিরোনামের নিচের নাম | REL TV Factory |
| `show_welcome` | স্বাগতম বক্স দেখাবে কি না | `YES` / `NO` |
| `welcome_title` | বক্সের উপরের লেখা | আজকের বিশেষ অতিথি |
| `guest_name` | অতিথির নাম (খালি রাখলে "অতিথি") | জনাব রহমান |
| `guest_org` | অতিথির প্রতিষ্ঠান | ABC Traders |
| `ticker_label` | টিকারের বাম পাশের লেখা | নোটিশ |
| `ticker_speed` | টিকারের গতি (৬০–৩০০) | 120 |
| `low_stock` | এর সমান বা কম হলে লাল | 50 |
| `show_weather` | তাপমাত্রা দেখাবে কি না | `YES` / `NO` |
| `weather_city` | তাপমাত্রার পাশে জায়গার নাম | গাজীপুর |
| `weather_lat` | অবস্থান — অক্ষাংশ | 23.9990 |
| `weather_lon` | অবস্থান — দ্রাঘিমাংশ | 90.4203 |

> **তাপমাত্রা:** প্রতি ১৫ মিনিটে [Open-Meteo](https://open-meteo.com) থেকে আসে (ফ্রি, কোনো key লাগে না)। ডিফল্ট অবস্থান ফ্যাক্টরি — ২০৯ হাড়িনাল, জয়দেবপুর, গাজীপুর (জয়দেবপুর/গাজীপুর শহরের স্থানাঙ্ক; আবহাওয়ার জন্য যথেষ্ট সঠিক)।
> ফ্যাক্টরির সঠিক অবস্থান দিতে Google Maps-এ ফ্যাক্টরির উপর চাপ দিন — উপরে `23.99, 90.42` ধরনের দুটি সংখ্যা দেখাবে; প্রথমটি `weather_lat`, দ্বিতীয়টি `weather_lon`।

4. **Share › General access › "Anyone with the link" › Viewer** দিন। লিংকটি কপি করে রাখুন।
   (শুধু দেখার অনুমতি — শিট এডিট করতে পারবে শুধু আপনি যাদের দেবেন তারা।)

## ২. টিভিতে অ্যাপ ইনস্টল

**সবচেয়ে সহজ — Windows কম্পিউটারে এক ক্লিকে:** [`release/REL-TV-Setup.zip`](release/REL-TV-Setup.zip) নামিয়ে আনজিপ করুন,
ভেতরে [platform-tools](https://developer.android.com/tools/releases/platform-tools) ফোল্ডারটা রাখুন, তারপর `TVsetup.bat` ডাবল-ক্লিক করে টিভির IP দিন।
ইনস্টল, অনুমতি, লঞ্চার আর শিটের লিংক — সব একবারে হয়ে যাবে। আগের অবস্থায় ফেরাতে `restore.bat`।
(ফাইল দুটো [`tools/`](tools/) ফোল্ডারেও আছে।)

**হাতে কমান্ড দিয়ে (কম্পিউটার দিয়ে, একবারই লাগবে):**

1. টিভিতে: **Settings › System › About › Android TV OS build** — ৭ বার OK চাপুন (Developer mode চালু হবে)।
2. **Settings › System › Developer options › USB debugging / Wireless debugging** চালু করুন।
   টিভির IP দেখুন: **Settings › Network & Internet › আপনার Wi-Fi**।
3. কম্পিউটারে [Android platform-tools](https://developer.android.com/tools/releases/platform-tools) নামিয়ে নিচের কমান্ডগুলো দিন (`192.168.1.50` এর জায়গায় টিভির IP):

```bash
adb connect 192.168.1.50:5555          # টিভিতে "Allow" চাপুন
adb install -r REL-Stock-Display-v1.3.apk

# স্ট্যান্ডবাই থেকে অন হলে বোর্ড নিজে খোলার অনুমতি
adb shell appops set com.rel.stockdisplay SYSTEM_ALERT_WINDOW allow

# গুগল শিটের লিংক পাঠান (রিমোটে টাইপ করতে হবে না)
adb shell am start -n com.rel.stockdisplay/.SettingsActivity --es sheet "https://docs.google.com/spreadsheets/d/....../edit"
```
টিভিতে সেটিংস খুলবে, লিংক বসানো থাকবে — **পরীক্ষা করুন** তারপর **সেভ করে বোর্ডে ফিরুন** চাপুন।

**কম্পিউটার ছাড়া:** ফোনে "Send Files to TV" অ্যাপ দিয়ে APK টিভিতে পাঠান, টিভির ফাইল ম্যানেজার থেকে ইনস্টল করুন
(Settings › Apps › Security › Unknown sources-এ অনুমতি দিতে হবে)। লিংক টাইপ করতে ফোনের Google TV অ্যাপের কিবোর্ড ব্যবহার করুন।

## ৩. লঞ্চার হিসেবে চালানো (টিভি অন হলেই শুধু এই অ্যাপ)

Google TV-তে সেটিংস থেকে অন্য লঞ্চার বেছে নেওয়ার অপশন নেই, তাই কম্পিউটার থেকে একবার এই কমান্ড দিন — এতে Google TV-র নিজের হোম স্ক্রিন বন্ধ হবে এবং এই অ্যাপই হোম হবে:

```bash
adb shell pm disable-user --user 0 com.google.android.apps.tv.launcherx
adb shell pm disable-user --user 0 com.google.android.tungsten.setupwraith
```

এরপর টিভি অন করলে, রিস্টার্ট করলে বা রিমোটের Home চাপলে স্টক বোর্ডই খুলবে।

**আগের অবস্থায় ফেরাতে:**
```bash
adb shell pm enable com.google.android.apps.tv.launcherx
adb shell pm enable com.google.android.tungsten.setupwraith
```

> উপরের কমান্ড না দিলেও `SYSTEM_ALERT_WINDOW` অনুমতি থাকলে টিভি স্ট্যান্ডবাই থেকে অন হওয়ার ১–২ সেকেন্ড পর বোর্ড নিজে সামনে চলে আসবে, তবে শুরুতে এক মুহূর্ত Google TV-র হোম দেখা যেতে পারে।

## ৪. রিমোট দিয়ে

| বাটন | কাজ |
|---|---|
| **OK** পরপর ৫ বার (৩ সেকেন্ডের মধ্যে) | সেটিংস খুলবে |
| **Menu / Settings** | সেটিংস খুলবে |
| **Back** | কিছু হবে না (বোর্ড ভুলে বন্ধ হবে না) |
| মোবাইল / টাচ স্ক্রিন: পরপর ৫ বার ট্যাপ | সেটিংস খুলবে (শিট সংযোগ না থাকলে "সেটিংস খুলুন" বাটনও থাকে) |

> **মোবাইলে পরীক্ষা:** APK মোবাইলে বসিয়েও চালানো যায়। অ্যাপটি হোম লঞ্চার হিসেবে নিবন্ধিত, তাই মোবাইলের Home চাপলে
> লঞ্চার বেছে নিতে বললে আপনার নিজের লঞ্চার বেছে নিন — "REL Stock Display"-কে **Always** দেবেন না।

সেটিংস স্ক্রিনে: গুগল শিট লিংক, কত সেকেন্ড পর পর আপডেট হবে (ডিফল্ট ৬০), Wi-Fi, Android সেটিংস।

## ৫. প্রতিদিনের ব্যবহার

শুধু গুগল শিট এডিট করুন — ফোন বা কম্পিউটার থেকে। প্রতি ৬০ সেকেন্ডে (সেটিংসে বদলানো যায়) টিভি নতুন তথ্য দেখাবে।
উপরে ডান পাশে সবুজ বিন্দু = লাইভ, কমলা = সংযোগ নেই (শেষ পাওয়া তথ্য দেখাচ্ছে)।

---

## ডেভেলপারদের জন্য

- `app/src/main/assets/` — বোর্ডের পেজ (`index.html`, `style.css`, `app.js`), লোগো, ফন্ট (Hind Siliguri, Inter — SIL OFL)।
  ব্রাউজারে `index.html?demo` খুললে নমুনা তথ্য দিয়ে লেআউট দেখা যায়।
- `MainActivity` — ফুলস্ক্রিন WebView, HOME লঞ্চার, প্রতি N সেকেন্ডে শিট পড়ে (`SheetFetcher`, Google `gviz` CSV)।
- `KeepAliveService` — টিভি স্ক্রিন অন হলে বোর্ড সামনে আনে। `BootReceiver` — বুটে চালু করে।
- বিল্ড: JDK 17+ এবং Android SDK 34 লাগবে — `./gradlew assembleRelease`।
- **সাইনিং কী:** ভার্সন 1.1 থেকে APK স্থায়ী কী (`rel-stock-release.jks`, alias `rel-stock`) দিয়ে সাইন করা।
  কী আর পাসওয়ার্ড **রিপোজিটরিতে নেই** — মালিকের কাছে আলাদা রাখা আছে। বিল্ড করতে `settings.gradle`-এর পাশে `keystore.properties` রাখুন:
  ```
  storeFile=C:/keys/rel-stock-release.jks
  storePassword=...
  keyAlias=rel-stock
  keyPassword=...
  ```
  এটা না থাকলে বিল্ড ডিবাগ কী দিয়ে হবে (সতর্কবার্তা দেখাবে)। কী হারালে টিভিতে আপডেট বসানো যাবে না — আনইনস্টল করে নতুন করে বসাতে হবে।
- সাইন যাচাই: `apksigner verify --print-certs REL-Stock-Display-v1.3.apk` → সার্টিফিকেটের SHA-256 হবে
  `d423aa539ea33de646c7e6ecff7c15585952c725fa897b42a6891ce5f6e6291e`
