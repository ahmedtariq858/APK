# TV Store

Android 4.4 টিভির জন্য অ্যাপ স্টোর, রিমোট দিয়ে চলে। শুধু সেই অ্যাপ দেখায় যেগুলো Android 4.4 ও 32-bit ARM টিভিতে চলে।

**APK:** [`release/TVStore-1.0.0.apk`](release/TVStore-1.0.0.apk)

- অ্যাপের তালিকা আসে আলাদা পাবলিক রিপো থেকে। তার শুরুর কপি আছে [`public-repo`](public-repo) ফোল্ডারে।
- F-Droid-এর অ্যাপ সরাসরি f-droid.org থেকে নামে। প্রতিটি ফাইলের SHA-256 তালিকার সঙ্গে না মিললে ফাইলটি মুছে ফেলা হয়।

## Build

A separate Gradle project. Needs JDK 17 or newer and the Android SDK (platform 34).

    ./gradlew assembleRelease

The catalog address is `CATALOG` in `app/build.gradle`.

**Signing:** put `tv-signing.jks` and `keystore.properties` here and in `../youtube-tv`. An update installs only if it is signed with the same key as the installed app, so keep a backup. Git ignores both files.

| File | Contents |
|---|---|
| `Net.java` | HTTPS with Conscrypt and its own root certificates (`res/raw/roots.pem`), which Android 4.4 lacks |
| `Catalog.java`, `App.java` | The app list, stored on the TV and renewed at every start |
| `Download.java` | Download, SHA-256, package name and signing key checks |
| `MainActivity.java`, `DetailActivity.java` | The two screens |
| `CalmGridView.java`, `MenuListView.java` | Fixes for how Android 4.4 lists handle the remote's focus |
