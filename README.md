# খাতা বন্ধু (Khata Bondhu) 📒

দোকানদারদের জন্য অফলাইন হিসাবের খাতা — বাকি, জমা, বিক্রি, খরচ ও রিপোর্ট। সম্পূর্ণ বাংলা।

| | | |
|---|---|---|
| ![](play-store/screenshots/phone/01_dashboard.png) | ![](play-store/screenshots/phone/03_party_ledger.png) | ![](play-store/screenshots/phone/06_reports.png) |

## ফিচার
- কাস্টমার ও সাপ্লায়ারের আলাদা বাকির খাতা, চলতি ব্যালেন্সসহ
- SMS / হোয়াটসঅ্যাপে তাগাদা, কল, হিসাব শেয়ার
- ক্যাশবই (দৈনিক/মাসিক), বিক্রি ও খরচের ধরন
- রিপোর্ট ও চার্ট (আজ / ৭ দিন / এই মাস / গত মাস)
- পিন লক, JSON ব্যাকআপ/রিস্টোর, ডার্ক মোড, বাংলা/ইংরেজি সংখ্যা
- কোনো পারমিশন বা ইন্টারনেট লাগে না

## টেকনোলজি
Kotlin · Jetpack Compose (Material 3) · Room · Navigation Compose · minSdk 24 · targetSdk 36

## বিল্ড
```bash
./gradlew assembleDebug        # ডিবাগ APK
./gradlew bundleRelease        # Play Store AAB (keystore.properties লাগবে)
./gradlew testDebugUnitTest    # টেস্ট
```

📘 **Play Store-এ আপলোড করার সম্পূর্ণ গাইড: [PLAY-STORE-UPLOAD-README.md](PLAY-STORE-UPLOAD-README.md)** · স্টোর লিস্টিং: **[play-store/store-listing.md](play-store/store-listing.md)**

ফন্ট: Hind Siliguri — SIL Open Font License 1.1 (`licenses-hind-siliguri-OFL.txt`)
