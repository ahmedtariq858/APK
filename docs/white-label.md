# নিজের নামে সাইনেজ সিস্টেম (White-label) — ধাপে ধাপে

কোনো ক্লায়েন্ট পুরো সাইনেজ সিস্টেম **তার নিজের নাম, লোগো আর সার্ভারে** চালাতে চাইলে এই গাইড।
ক্লায়েন্ট কোথাও "Atithi" দেখবে না: প্যানেল, টিভির পর্দা, ফোনের অ্যাপ আর টিভি অ্যাপ — সব তার নামে।

> ⚠️ Atithi-র নিজের সার্ভারে (app.atithitv.com) ব্র্যান্ড বদলাবেন না — Rangs আর সব গ্রাহকের প্যানেলও বদলে যাবে।
> প্রতিটা white-label ক্লায়েন্টের **আলাদা সার্ভার** লাগবে।

## ১. ক্লায়েন্টের কাছ থেকে যা নিতে হবে
- ব্র্যান্ডের নাম (বাংলা ও ইংরেজি), যেমন "স্ক্রিনপ্রো" / "ScreenPro"
- লোগো (চওড়া, স্বচ্ছ পটভূমির PNG) আর বর্গাকার আইকন (PNG, অন্তত 512×512)
- প্রধান রং (যেমন #0b1f44)
- তার ডোমেইন (যেমন signage.screenpro.com) — DNS তার নিয়ন্ত্রণে থাকবে
- টিভি অ্যাপের প্যাকেজ নাম, যেমন `com.screenpro.signage` (একবার ঠিক হলে আর বদলানো যায় না)

## ২. ক্লায়েন্টের সার্ভার (Render, ক্লায়েন্টের নিজের অ্যাকাউন্টে)
1. Render-এ নতুন Web Service, এই রিপোর `server` ফোল্ডার, `render.yaml`-এর মতো সেটিং (Node 22, `npm start`, ডিস্ক `/var/data`, অন্তত 5 GB)।
2. Environment-এ দিন (মান ক্লায়েন্টের নিজের, কখনো GitHub-এ নয়):
   - `ADMIN_PASSWORD` — সুপার অ্যাডমিনের পাসওয়ার্ড
   - `SITE_HOSTS` = (খালি) — Atithi-র মার্কেটিং সাইট দেখাবে না
   - `APP_URL` = `https://signage.screenpro.com`
   - ভিডিও R2-এ রাখতে চাইলে `MEDIA_*`, ব্যাকআপের জন্য `BACKUP_*` (ক্লায়েন্টের নিজের R2/B2 অ্যাকাউন্ট)
3. Render-এ ক্লায়েন্টের ডোমেইন যোগ করুন, DNS-এ CNAME দিন।

## ৩. প্যানেলে ব্র্যান্ড বসানো (সুপার অ্যাডমিন)
1. `https://signage.screenpro.com/admin/` — `admin` আর `ADMIN_PASSWORD` দিয়ে লগইন।
2. বাঁ মেনু → **🎨 ব্র্যান্ড**: নাম (বাংলা, English), ফোনের অ্যাপের নাম, ডোমেইন, রং, লোগো, ছোট চিহ্ন আর আইকন দিন → **সেভ করুন**।
3. পাতা রিফ্রেশ করুন: লগইন পাতা, ওপরের বার, ফোনের "Add to Home screen" অ্যাপ আর টিভির পর্দার লেখা — সব নতুন নামে।
4. **🏨 সব গ্রাহক** থেকে ক্লায়েন্টের নিজের গ্রাহক অ্যাকাউন্টগুলো বানান (ধরন: ডিজিটাল সাইনেজ)।

## ৪. টিভি অ্যাপ (APK) ক্লায়েন্টের নামে
অ্যাপের নাম আর আইকন APK-র ভেতরে থাকে, তাই প্রতিটা ক্লায়েন্টের জন্য আলাদা APK বানাতে হয়।

1. **ক্লায়েন্টের নিজের সাইনিং কী** বানান (একবারই; হারালে টিভিতে আর আপডেট দেওয়া যাবে না):
   ```bash
   keytool -genkeypair -v -keystore screenpro-release.jks -alias screenpro -keyalg RSA -keysize 2048 -validity 10000
   ```
   কী আর পাসওয়ার্ড দুই জায়গায় রাখুন (যেমন Google Drive + USB); ক্লায়েন্টকেও একটা কপি দিন। **GitHub-এ কখনো নয়।**
2. `android/keystore.properties`-এ যোগ করুন (এই ফাইল GitHub-এ যায় না):
   ```
   wl.storeFile=/পুরো/পথ/screenpro-release.jks
   wl.storePassword=…
   wl.keyAlias=screenpro
   wl.keyPassword=…
   ```
3. নাম আর আইকন দিয়ে রিসোর্স বানান:
   ```bash
   python3 tools/white-label/make-res.py --name "ScreenPro Signage" --icon screenpro-icon.png --out /tmp/screenpro-res --bg "#0b1f44"
   ```
4. APK বানান:
   ```bash
   cd server && npm run build:tv && cd ../android
   ./gradlew assembleWlRelease -PwlAppId=com.screenpro.signage -PwlServer=https://signage.screenpro.com \
     -PwlRes=/tmp/screenpro-res -PwlFile=screenpro-signage -PwlVersionCode=1 -PwlVersionName=1.0.0
   ```
   ফল: `android/app/build/outputs/apk/wl/release/screenpro-signage-1.0.0-release.apk`
5. পরের আপডেটে `-PwlVersionCode` এক বাড়ান (2, 3, …), একই কী আর একই প্যাকেজ নাম।

যাচাই: `aapt2 dump badging <apk>` → প্যাকেজ আর নাম ক্লায়েন্টের; `apksigner verify --print-certs <apk>` → ক্লায়েন্টের কী।

## ৫. ওয়াটারমার্ক
- **গ্রাহক নিজে:** সাইনেজ পাতা → 💧 ওয়াটারমার্ক — লোগো বা লেখা, কোণ, স্বচ্ছতা, মাপ।
- **প্ল্যাটফর্মের মালিক (সুপার অ্যাডমিন):** সব গ্রাহক → গ্রাহকের "সম্পাদনা" → "স্ক্রিনে বাধ্যতামূলক ওয়াটারমার্ক"।
  যেমন ট্রায়ালে "Powered by ScreenPro — Trial"। গ্রাহক এটা সরাতে পারে না; টাকা দিলে ঘর খালি করে দিন।

## যা শুধু মালিক করতে পারবেন
Render/DNS সেটিং, ক্লায়েন্টের সাথে চুক্তি (সফটওয়্যার শুধু নিজে ব্যবহার, আবার বিক্রি নয়), সাইনিং কী রাখা, আর দাম।
