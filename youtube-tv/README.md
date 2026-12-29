# TV Tube

YouTube-এর টিভি পাতা (`youtube.com/tv`) পুরনো Android টিভিতে (4.4 থেকে) চালানোর অ্যাপ। Android 4.4-এর নিজের WebView খুব পুরনো, তাই অ্যাপের ভেতরেই Mozilla GeckoView 68 ইঞ্জিন আছে।

**APK:** [`release/TVTube-1.0.0.apk`](release/TVTube-1.0.0.apk) (ARM টিভি ও টিভি বক্সের জন্য)

## রিমোট

| বোতাম | কাজ |
|---|---|
| তীর, OK | ঘোরা ও বাছাই |
| Back | এক ধাপ পেছনে |
| Back চেপে ধরা, বা Menu | অ্যাপের মেনু: Reload, Change TV mode, Exit |
| Play/Pause, Stop | চালানো ও থামানো |
| Rewind / Fast forward | ১০ সেকেন্ড পেছনে / সামনে |

## সমস্যা হলে

- **নিরাপদ সংযোগের ত্রুটি:** টিভির তারিখ ও সময় ঠিক করুন।
- **পাতা আসে কিন্তু ভিডিও চলে না:** মেনু থেকে **Change TV mode** দিয়ে A, B, C বদলে দেখুন।
- **"Sign in to confirm you're not a bot":** ফোন দিয়ে QR কোড স্ক্যান করে সাইন ইন করুন।
- **ভিডিও আটকায়:** ভিডিওর সেটিংস থেকে 720p বা 480p বাছুন।

## Build

Needs JDK 17 or newer and the Android SDK (platform 34). This is a separate Gradle project from the rest of the repository.

    ./gradlew assembleArmRelease    # TVs
    ./gradlew assembleX86Release    # Android 4.4 x86 emulator

Without a `keystore.properties` the APK is signed with the local debug key, so an APK built on another computer cannot update an installed one: uninstall first.

| File | Contents |
|---|---|
| `MainActivity.java` | The browser view, the remote, menu and errors |
| `RemoteKeys.java` | Which remote button becomes which key |
| `TvMode.java` | The browser names shown to YouTube |
| `libs/` | Android build of SnakeYAML, which Gecko needs to read its start-up settings |
| `assets/remote/` | Script inside the page: media buttons, H.264 only, Bangla font (SIL OFL) |

Not affiliated with YouTube or Google.
