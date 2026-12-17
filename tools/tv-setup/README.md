# টিভি সেটআপ (Windows, ADB দিয়ে)

প্রতিটি টিভিতে একবার। ফ্যাক্টরি রিসেট লাগে না। ল্যাপটপ না থাকলে নিচের **"ফোন দিয়ে সেটআপ"** দেখুন।

## ফোন দিয়ে সেটআপ (Android ফোন, Termux)
ল্যাপটপের স্ক্রিপ্টগুলোর কাজ (`setup-tv`, `setup-showroom`, `restore-tv`) ফোন থেকেও করা যায়। স্ক্রিপ্টটা সার্ভারে থাকে: `server/public/setup/atithi-tv.sh`।

1. ফোনে **Termux** ইনস্টল করুন — **F-Droid** থেকে (Play Store-এর ভার্সন পুরোনো)।
2. Termux খুলে একবার লিখুন:
   ```
   curl -fsSL https://app.atithitv.com/setup/install.sh | bash
   ```
3. এরপর থেকে শুধু লিখুন `atithi` — মেনু আসবে:
   - **1 Pair** — নতুন টিভি প্রথমবার: টিভিতে Wireless debugging → "Pair device with pairing code", তার IP:port আর ৬ অঙ্কের কোড দিন।
   - **2 Hotel room TV setup** / **3 Showroom demo TV setup** — Wireless debugging-এর মূল পাতার IP:port দিন, Atithi না Rangs বাছুন। সর্বশেষ APK স্ক্রিপ্ট নিজেই সার্ভার থেকে নামায়।
   - **4 Restore**, **5 Wi-Fi-তে টিভি খোঁজা**, **6 স্ক্রিপ্ট আপডেট**।

ফোন আর টিভি একই Wi-Fi-তে থাকতে হবে। কোন অ্যাপ বন্ধ করা হলো তা ফোনে `~/atithi-tv/disabled-<IP>.txt`-এ থাকে, restore সেটা ব্যবহার করে।

## যা লাগবে
- ল্যাপটপে Google-এর **platform-tools** (adb): https://developer.android.com/tools/releases/platform-tools
- এই ফোল্ডারের `setup-tv.bat` আর `restore-tv.bat`, আর যে অ্যাপ বসাবেন তার সর্বশেষ APK — সব **platform-tools ফোল্ডারে** রাখুন। ফোল্ডারে **একটাই** APK রাখুন:
  - হোটেল টিভি: `atithi-tv-2.5.9-release.apk` (Atithi TV) বা `rangs-hotel-tv-…apk` (Rangs Hotel TV)
  - সাইনেজ স্ক্রিন: `atithi-signage-1.1.0-release.apk` (Atithi Signage)
  - স্ক্রিপ্ট নাম দেখে অ্যাপ চেনে, আর টিভিতে আমাদের অন্য অ্যাপ থাকলে সেটা সরিয়ে দেয়।
- টিভি আর ল্যাপটপ একই Wi-Fi-তে।

## টিভিতে
Settings → System → About → **Build** ৭ বার → Developer options → **Wireless debugging** চালু।

## ১. প্রথমবার pair করা
Wireless debugging → **Pair device with pairing code**, তারপর ল্যাপটপে:
```
adb pair <IP:pairing-port>
```
৬ অঙ্কের কোড দিন। (এক ল্যাপটপ-টিভি জোড়ার জন্য একবারই)

## টিভির IP জানা না থাকলে: find-tv.bat
`find-tv.bat` আর `find-tv.ps1` দুটোই platform-tools ফোল্ডারে রেখে `find-tv.bat`-এ ডাবল-ক্লিক করুন। কয়েক সেকেন্ডে নেটওয়ার্কের সব adb-চালু টিভির ঠিকানা (যেমন `192.168.1.106:5555`), মডেল, Android ভার্সন আর কোন অ্যাপ (Atithi / Rangs) বসানো আছে তা দেখাবে, আর একটা `tv-list-….csv` ফাইলে সেভ করবে (Excel-এ খোলে)। Wireless debugging চালু টিভিগুলোও আলাদা করে দেখায়।

## ২. setup-tv.bat চালান
ডাবল-ক্লিক করুন, Wireless debugging-এর মূল পাতার **IP address & port** দিন (pairing port নয়)। স্ক্রিপ্ট নিজে:
1. APK ইনস্টল করে
2. “টিভি চালু হলে নিজে খুলবে” আর Home বোতামের অনুমতি দেয় (রিস্টার্টের পরও অ্যাপ নিজে আবার চালু করে নেয়)
3. টিভির নিজের হোম স্ক্রিন বন্ধ করে (Google TV-তে রিপেয়ার স্ক্রিনটাও, নইলে কালো পর্দা আসে)
4. Hotel Launcher-কে Home অ্যাপ বানায়, আর কী কী বন্ধ করেছে তা `disabled-<IP>.txt`-এ সেভ রাখে

শেষে একটা চেক দেখায়, তারপর টিভি রিস্টার্ট করতে চায়।

## ৩. আগের মতো করতে: restore-tv.bat
বন্ধ করা সব অ্যাপ আবার চালু করে (টিভি বিক্রি, সার্ভিস, বা হোটেল মোড পুরো সরাতে)। চাইলে Hotel Launcher মুছেও দেয়।

## টিভি-অ্যাডমিনে কী দিতে হবে
APK-তে সার্ভারের ঠিকানা আগে থেকেই বসানো (`android/gradle.properties` → `defaultServer`)। প্রতিটি টিভিতে শুধু:
- **হোটেল কোড** (অ্যাডমিন প্যানেল → টিভি নিয়ন্ত্রণ)
- **রুম নম্বর**

তারপর “সেভ ও সংযোগ পরীক্ষা”। নিজের সার্ভারে গেলে `defaultServer` বদলে নতুন APK বানিয়ে অ্যাডমিন প্যানেল থেকে পাঠান।

## HDMI-তে ছবি না এলে: hdmi-check.bat
platform-tools ফোল্ডারে রেখে চালান, টিভির IP:port দিন। স্ক্রিপ্ট বললে টিভিতে Live TV → HDMI খুলুন, ১০ সেকেন্ড পর Enter। টিভির মডেল, বোর্ড, ইনপুটের তালিকা আর অ্যাপের HDMI লগ `hdmi-check-….txt` ফাইলে সেভ হয় — ফাইলটা ডেভেলপারকে পাঠান।

## সমস্যা হলে
- টিভির পর্দা কালো আর port জানা নেই: ল্যাপটপে `adb mdns services` চালান, অথবা মূল README-র PowerShell port খোঁজার কোড।
- `more than one device`: স্ক্রিপ্ট সবসময় `-s IP:port` ব্যবহার করে, তাই এটা হবে না।
- টিভির রিস্টার্টের পর port বদলায় — `adb devices` বা `adb mdns services` দিয়ে নতুনটা দেখুন।
