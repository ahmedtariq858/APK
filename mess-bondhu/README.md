# মেস বন্ধু (Mess Bondhu) 🍛

মেসের মিল, বাজার, অন্যান্য খরচ আর জমার অফলাইন হিসাব। মিল রেট আর প্রত্যেকের "পাবে / দেবে" অ্যাপ নিজেই হিসাব করে। সম্পূর্ণ বাংলা।

| | | |
|---|---|---|
| ![](play-store/screenshots/phone/01_home.png) | ![](play-store/screenshots/phone/02_meals.png) | ![](play-store/screenshots/phone/04_members.png) |

## ফিচার
- রোজকার মিল (আধা মিলসহ), এক চাপে সবার মিল বা গতকালের মতো মিল
- বাজার: মেসের ফান্ড থেকে অথবা সদস্যের নিজের টাকায় (তখন তার জমা হিসেবে ধরা হয়)
- অন্যান্য খরচ (ভাড়া, বিল, খালার বেতন…) সবার মধ্যে সমান ভাগ
- মিল রেট = মোট বাজার ÷ মোট মিল; পয়সা পর্যন্ত নির্ভুল ভাগ (largest-remainder), মোট সবসময় মেলে
- সদস্যের পাতা, SMS / হোয়াটসঅ্যাপ / শেয়ার, মাসিক রিপোর্ট শেয়ার
- মাস অনুযায়ী হিসাব, "মেস ছেড়েছেন" অবস্থা, JSON ব্যাকআপ/রিস্টোর, ডার্ক মোড, বাংলা/ইংরেজি সংখ্যা
- কোনো পারমিশন বা ইন্টারনেট লাগে না

## হিসাবের নিয়ম
- সদস্যের খরচ = তার মিল × মিল রেট + অন্যান্য খরচের সমান ভাগ
- সদস্য দিয়েছেন = জমা + নিজের টাকায় করা বাজার/খরচ
- ব্যালেন্স = দিয়েছেন − খরচ (ধনাত্মক হলে পাবে, ঋণাত্মক হলে দেবে)
- সবার ব্যালেন্সের যোগফল = ম্যানেজারের হাতে থাকা টাকা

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
