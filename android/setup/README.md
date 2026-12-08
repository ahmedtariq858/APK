# TV Setup (phone app)

Sets up hotel and showroom TVs from an Android phone over Wi-Fi ADB — what
`tools/tv-setup/setup-tv.bat`, `setup-showroom.bat` and `restore-tv.bat` do from a laptop.

- Finds TVs on the Wi-Fi (mDNS: wireless-debugging pairing and connect ports).
- Pairs with Android 11+ TVs ("Pair device with pairing code") and connects over TLS,
  or uses classic RSA auth on older TVs (ADB over network, port 5555).
- Downloads the latest Atithi / Rangs APK from the server, installs it, sets permissions,
  makes it Home (hotel) or leaves the TV's Home (showroom), sends the TV token and room.
- Remembers which TV apps it switched off, per TV IP, for restore.

## Code
- `adb/Ed25519.kt`, `adb/Spake2.kt` — SPAKE2 exactly as BoringSSL's `spake25519.cc` (adbd uses it).
- `adb/Pairing.kt` — the pairing protocol (TLS 1.3 exported key, SPAKE2, HKDF, AES-128-GCM, PeerInfo).
- `adb/AdbClient.kt` — CNXN / STLS / AUTH, shell, exec, sync push, install.
- `adb/Tls.kt` — Conscrypt TLS 1.3 (bundled, so every Android version has it).
- `TvSetup.kt` — the setup steps; `MainActivity.kt` — the screen.

## Build and test
```
./gradlew :setup:assembleRelease
./gradlew :setup:testDebugUnitTest
```
Two optional tests compare against the real implementations:
- `-DspakeRef=/path/spake_ref`: a tiny program built from BoringSSL that runs the other SPAKE2 side
  (`openssl/curve25519.h`: SPAKE2_CTX_new / SPAKE2_generate_msg / SPAKE2_process_msg with the
  names "adb pair client" / "adb pair server" including the NUL; prints its message, reads ours, prints the key).
- `-DrealAdb=/path/platform-tools/adb`: Google's `adb pair`, `adb connect` and `adb shell` against the
  test's fake TV, which proves the fake TV — and so the protocol the app speaks — matches adb.
