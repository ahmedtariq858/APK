package com.atithitv.launcher

import android.app.admin.DevicePolicyManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import android.util.Log
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebStorage
import org.json.JSONArray
import org.json.JSONObject
import java.net.Inet4Address
import java.net.NetworkInterface
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

/**
 * `window.Android` in the guest screen. Every method is called from the page's JavaScript
 * (see the table in the documentation). Methods run on a WebView binder thread.
 */
class Bridge(private val a: MainActivity) {
    private val prefs get() = a.prefs
    private val tag = "HotelBridge"

    /** The page calls this once it has drawn its first screen: the black-screen watchdog stands down. */
    @JavascriptInterface
    fun pageReady() { a.onPageAlive() }

    @JavascriptInterface
    fun getConfig(): String = JSONObject().apply {
        put("serverUrl", prefs.effectiveServer)
        put("standalone", prefs.standalone)
        put("serverLocked", prefs.serverLocked)
        put("adminUrl", if (prefs.standalone) "http://${ipAddress()}:${LocalServer.PORT}/admin/" else "${prefs.serverUrl}/admin/")
        put("room", prefs.room)
        put("hotelCode", prefs.hotelCode)
        put("deviceId", prefs.deviceId)
        put("versionName", BuildConfig.VERSION_NAME)
        put("versionCode", BuildConfig.VERSION_CODE)
        put("model", "${Build.MANUFACTURER} ${Build.MODEL}")
        put("isDeviceOwner", Launcher.isDeviceOwner(a))
        put("ip", ipAddress())
        put("brand", BuildConfig.BRAND)
        put("appName", a.getString(R.string.app_name))
        put("packageName", a.packageName)
    }.toString()

    @JavascriptInterface
    fun getAppInfo(): String = JSONObject(getConfig()).apply {
        put("sdk", Build.VERSION.SDK_INT)
        put("release", Build.VERSION.RELEASE)
        put("homeEnabled", Launcher.isHomeEnabled(a) && !prefs.permanentlyDisabled)
        put("board", Build.BOARD)
    }.toString()

    @JavascriptInterface
    fun setConfig(json: String): String {
        val o = JSONObject(json)
        if (o.has("room")) prefs.room = o.getString("room").trim()
        if (o.has("hotelCode")) prefs.hotelCode = o.getString("hotelCode")
        if (o.has("serverUrl")) prefs.serverUrl = o.getString("serverUrl").trim()
        if (prefs.standalone) LocalServer.start(a)
        return "ok"
    }

    @JavascriptInterface
    fun storeGet(key: String): String? = prefs.cacheGet(key)

    @JavascriptInterface
    fun storeSet(key: String, value: String) = prefs.cacheSet(key, value)

    // ---------------------------------------------------------------- signage: screen power and screenshot

    /** Screen "off": backlight to the minimum (the page shows black). "On": the TV's normal brightness. */
    @JavascriptInterface
    fun setScreenPower(on: Boolean) {
        a.runOnUiThread {
            val lp = a.window.attributes
            lp.screenBrightness = if (on) android.view.WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE else 0f
            a.window.attributes = lp
        }
    }

    /** What the screen shows now, as a small JPEG (base64), for the admin panel (videos of the page itself may come out black). */
    @JavascriptInterface
    fun screenshot(): String {
        var out = ""
        val l = CountDownLatch(1)
        a.runOnUiThread {
            try {
                val v = a.web
                val w = v.width.coerceAtLeast(1); val h = v.height.coerceAtLeast(1)
                val scale = minOf(1f, 960f / w)
                val bmp = android.graphics.Bitmap.createBitmap((w * scale).toInt().coerceAtLeast(1), (h * scale).toInt().coerceAtLeast(1), android.graphics.Bitmap.Config.RGB_565)
                val c = android.graphics.Canvas(bmp)
                c.scale(scale, scale)
                c.drawColor(android.graphics.Color.BLACK)
                a.nativeVideo?.drawInto(c) // videos played by Android sit under the page
                v.draw(c)
                val bos = java.io.ByteArrayOutputStream()
                bmp.compress(android.graphics.Bitmap.CompressFormat.JPEG, 70, bos)
                bmp.recycle()
                out = android.util.Base64.encodeToString(bos.toByteArray(), android.util.Base64.NO_WRAP)
            } catch (e: Exception) { Log.w(tag, "screenshot", e) }
            l.countDown()
        }
        l.await(3, TimeUnit.SECONDS)
        return out
    }

    // ---------------------------------------------------------------- signage media kept on the TV

    /** The TV's own copy of a playlist file ("" until it is downloaded). */
    @JavascriptInterface
    fun mediaLocal(url: String): String = try { MediaCache.local(a, url) } catch (e: Exception) { "" }

    // ---------------------------------------------------------------- pendrive (UsbContent)

    /** {status: none|noperm|found|copying|ready|error, pct, error, on, at, perm, simple, data, base} */
    @JavascriptInterface
    fun usbState(): String = try {
        MediaCache.ensureServer(a)
        MediaCache.usbRoot = UsbContent.dir(a)
        JSONObject(UsbContent.state(a)).put("base", "http://127.0.0.1:${MediaCache.PORT}/u/").toString()
    } catch (e: Exception) { Log.w(tag, "usbState", e); "" }

    @JavascriptInterface
    fun usbAccept() { UsbContent.accept(a) }

    @JavascriptInterface
    fun usbDismiss() { UsbContent.dismiss(a) }

    /** back to the server's content (the admin's "সার্ভারের কন্টেন্টে ফেরান", or newer settings on the server) */
    @JavascriptInterface
    fun usbOff() { UsbContent.off(a) }

    /** open the screen where Android allows reading the pendrive */
    @JavascriptInterface
    fun usbAskPermission() { a.runOnUiThread { a.askUsbPermission() } }

    /**
     * How many videos the TV's hardware decoders say they can play at once (JSON {"avc":n,"hevc":n}; 0 = unknown).
     * Many TVs over-report this, so the screen also measures it while playing (see tv.js videoLimit).
     */
    @JavascriptInterface
    fun videoDecoders(): String = try {
        fun maxFor(mime: String): Int {
            if (android.os.Build.VERSION.SDK_INT < 23) return 0
            var best = 0
            for (info in android.media.MediaCodecList(android.media.MediaCodecList.REGULAR_CODECS).codecInfos) {
                if (info.isEncoder || info.supportedTypes.none { it.equals(mime, true) }) continue
                val name = info.name.lowercase()
                if (name.startsWith("omx.google.") || name.startsWith("c2.android.")) continue // software decoders
                best = maxOf(best, try { info.getCapabilitiesForType(mime).maxSupportedInstances } catch (e: Exception) { 0 })
            }
            return best
        }
        JSONObject().put("avc", maxFor("video/avc")).put("hevc", maxFor("video/hevc")).toString()
    } catch (e: Exception) { "" }

    // ---- videos played by Android's own player under the page (NativeVideo). Rect in screen pixels.
    @JavascriptInterface
    fun nvAvailable(): Boolean = a.nativeVideo != null

    @JavascriptInterface
    fun nvPlay(id: String, url: String, x: Int, y: Int, w: Int, h: Int, loop: Boolean, muted: Boolean, fit: String) {
        a.runOnUiThread { try { a.nativeVideo?.play(id, url, x, y, w, h, loop, muted, fit) } catch (e: Exception) { Log.w(tag, "nvPlay", e) } }
    }

    @JavascriptInterface
    fun nvRect(id: String, x: Int, y: Int, w: Int, h: Int) { a.runOnUiThread { a.nativeVideo?.rect(id, x, y, w, h) } }

    @JavascriptInterface
    fun nvStop(id: String) { a.runOnUiThread { a.nativeVideo?.stop(id) } }

    @JavascriptInterface
    fun nvStopAll() { a.runOnUiThread { a.nativeVideo?.stopAll() } }

    /** How many playlist files are already on the TV (JSON, see MediaCache.status). */
    @JavascriptInterface
    fun mediaStatus(): String = try { MediaCache.status(a) } catch (e: Exception) { "" }

    /** Every file the playlists use (JSON array of URLs): fetch the new ones once, drop the unused ones. */
    @JavascriptInterface
    fun mediaSync(urlsJson: String) {
        try {
            val arr = JSONArray(urlsJson)
            MediaCache.sync(a, List(arr.length()) { arr.getString(it) })
        } catch (e: Exception) { Log.w(tag, "mediaSync", e) }
    }

    // ---------------------------------------------------------------- apps

    @JavascriptInterface
    fun launchApp(pkg: String): Boolean {
        val pm = a.packageManager
        val intent = pm.getLeanbackLaunchIntentForPackage(pkg) ?: pm.getLaunchIntentForPackage(pkg) ?: return false
        return start(intent)
    }

    /** Opens the board's tuner app. [pkg] from the admin panel wins; otherwise known boards are tried. */
    @JavascriptInterface
    fun openLiveTv(pkg: String): Boolean {
        val candidates = (if (pkg.isNotBlank()) listOf(pkg) else emptyList()) + Launcher.LIVE_TV_PACKAGES
        for (p in candidates) if (Launcher.installed(a, p) && (launchApp(p) || launchMainActivity(p))) return true
        // Not a known board: look for an app that looks like the tuner (e.g. "TV", "Live TV", "Source").
        Launcher.guessLiveTvPackage(a)?.let { if (launchApp(it)) return true }
        // Generic Android TV input framework entry point.
        return start(Intent(Intent.ACTION_VIEW, android.media.tv.TvContract.Channels.CONTENT_URI))
    }

    // ---------------------------------------------------------------- TV inputs (HDMI, tuner, AV)

    /**
     * The TV's inputs from the Android TV Input Framework, e.g.
     * [{"id":"…HDMI1","label":"HDMI 1","type":"hdmi"},{"id":"…","label":"TV","type":"tuner"}].
     * Old AOSP boards that do not use the framework return [] (the page then offers the Source menu).
     */
    @JavascriptInterface
    fun getTvInputs(): String {
        val out = JSONArray()
        try {
            val tim = a.getSystemService(Context.TV_INPUT_SERVICE) as? android.media.tv.TvInputManager ?: return "[]"
            for (info in tim.tvInputList) {
                if (info.isHidden(a)) continue
                val type = when (info.type) {
                    android.media.tv.TvInputInfo.TYPE_TUNER -> "tuner"
                    android.media.tv.TvInputInfo.TYPE_HDMI -> "hdmi"
                    android.media.tv.TvInputInfo.TYPE_COMPOSITE, android.media.tv.TvInputInfo.TYPE_SVIDEO, android.media.tv.TvInputInfo.TYPE_SCART -> "av"
                    android.media.tv.TvInputInfo.TYPE_COMPONENT -> "component"
                    android.media.tv.TvInputInfo.TYPE_VGA, android.media.tv.TvInputInfo.TYPE_DVI -> "pc"
                    else -> "other"
                }
                val label = (info.loadCustomLabel(a) ?: info.loadLabel(a)).toString()
                // 0 = connected (device on), 1 = standby, 2 = nothing plugged in
                val state = try { tim.getInputState(info.id) } catch (e: Exception) { -1 }
                out.put(JSONObject().put("id", info.id).put("label", label).put("type", type).put("passthrough", info.isPassthroughInput).put("state", state))
            }
        } catch (e: Exception) {
            Log.w(tag, "tv inputs", e)
        }
        return out.toString()
    }

    /** Switch the TV to an input: HDMI/AV via the passthrough channel, the tuner via the live-TV app. */
    @JavascriptInterface
    fun openTvInput(id: String, tunerPkg: String): Boolean {
        try {
            val tim = a.getSystemService(Context.TV_INPUT_SERVICE) as? android.media.tv.TvInputManager
            val info = tim?.getTvInputInfo(id)
            if (info != null && info.isPassthroughInput) {
                // This TV shows inputs only in its own app (TCL), or OK was needed here before: go there directly.
                // (Rangs only: Atithi TV keeps the 2.4.2 behaviour, which works on its TVs.)
                if (BuildConfig.BRAND == "rangs" && (prefs.inputViaSystem || Launcher.inputsOnlyInTvApp(a)) &&
                    Launcher.openInputViaSystem(a, id)) return true
                // Show it inside the app (works on boards that ignore the standard intent, e.g. CVTE/Amlogic);
                // the player falls back to the system / the TV's Source menu if this board refuses.
                val label = (info.loadCustomLabel(a) ?: info.loadLabel(a))?.toString() ?: "HDMI"
                if (start(InputPlayerActivity.intent(a, id, label))) return true
                if (start(Intent(Intent.ACTION_VIEW, android.media.tv.TvContract.buildChannelUriForPassthroughInput(id)))) return true
            } else if (info != null) {
                if (start(Intent(Intent.ACTION_VIEW, android.media.tv.TvContract.buildChannelsUriForInput(id)))) return true
            }
        } catch (e: Exception) {
            Log.w(tag, "open input $id", e)
        }
        return openLiveTv(tunerPkg)
    }

    /** The TV's own Source / Input menu, for boards whose inputs are not listed by Android. */
    @JavascriptInterface
    fun openInputMenu(): Boolean {
        if (BuildConfig.BRAND == "rangs") {
            if (Launcher.openSourceMenu(a)) return true
            return openLiveTv("")
        }
        // Atithi TV: as in 2.4.2. CVTE boards (Amlogic, Android 14 AOSP TVs): the TV's own Source menu.
        if (Launcher.installed(a, "com.cvte.tv.globalui") &&
            start(Intent().setClassName("com.cvte.tv.globalui", "com.cvte.tv.globalui.InputSourceActivity"))) return true
        for (p in listOf("com.toptech.tvmenu", "com.mediatek.wwtv.tvcenter", "com.mstar.tv.tvplayer.ui", "com.droidlogic.tvsource")) {
            if (Launcher.installed(a, p) && (launchApp(p) || launchMainActivity(p))) return true
        }
        return openLiveTv("")
    }

    // ---------------------------------------------------------------- account type (hotel / signage / showroom)

    /** The server says what this screen is. Showroom: stop being the Home app (if the TV has its own) and return to the demo when idle. */
    @JavascriptInterface
    fun setMode(mode: String, idleMinutes: Int) {
        val m = if (mode in listOf("hotel", "signage", "showroom")) mode else "hotel"
        val changed = prefs.mode != m
        prefs.mode = m
        prefs.idleMinutes = idleMinutes
        if (changed) {
            val ownHome = !(m == "showroom" && Launcher.otherHomeIntent(a) != null)
            a.runOnUiThread { Launcher.setHomeEnabled(a, ownHome) }
        }
    }

    /** Does the TV have its own launcher to show customers (showroom)? */
    @JavascriptInterface
    fun hasTvHome(): Boolean = Launcher.otherHomeIntent(a) != null

    @JavascriptInterface
    fun openTvHome(): Boolean {
        val i = Launcher.otherHomeIntent(a) ?: return false
        KeepAliveService.touch()
        return start(i)
    }

    // ---------------------------------------------------------------- cast from a phone

    /**
     * What the "Cast to TV" page shows: the TV's name (the one phones list), whether Chromecast
     * built-in is there (Google TV / Android TV), and screen-mirroring apps found on the TV
     * (Miracast, EShare, AirPin … on AOSP boards), e.g. {"name":"Room 101 TV","googleCast":true,"apps":[]}.
     */
    @JavascriptInterface
    fun getCastInfo(): String {
        val pm = a.packageManager
        val name = (try { Settings.Global.getString(a.contentResolver, "device_name") } catch (e: Exception) { null })
            ?.takeIf { it.isNotBlank() } ?: Build.MODEL
        val googleCast = Launcher.installed(a, "com.google.android.apps.mediashell")
        val words = listOf("cast", "mirror", "miracast", "eshare", "airplay", "airpin", "dlna", "screen share", "screenshare",
            "multiscreen", "multi screen", "smart view", "wfd", "bijie", "cetus", "lebo", "ewecast")
        val skip = listOf("podcast", "broadcast", "youtube")
        val seen = HashSet<String>()
        val apps = JSONArray()
        for (cat in listOf(Intent.CATEGORY_LEANBACK_LAUNCHER, Intent.CATEGORY_LAUNCHER)) {
            val found = try { pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(cat), 0) } catch (e: Exception) { emptyList() }
            for (ri in found) {
                val pkg = ri.activityInfo.packageName
                if (pkg == a.packageName || !seen.add(pkg)) continue
                val label = ri.loadLabel(pm).toString()
                val hay = "$pkg $label".lowercase()
                if (words.any { hay.contains(it) } && skip.none { hay.contains(it) }) apps.put(JSONObject().put("pkg", pkg).put("label", label))
            }
        }
        return JSONObject().put("name", name).put("googleCast", googleCast).put("apps", apps).toString()
    }

    @JavascriptInterface
    fun openCastApp(pkg: String): Boolean = Launcher.installed(a, pkg) && (launchApp(pkg) || launchMainActivity(pkg))

    /** Tuner apps often have no launcher entry: start the package's MAIN activity directly. */
    private fun launchMainActivity(pkg: String): Boolean {
        val pm = a.packageManager
        val ri = pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).setPackage(pkg), 0)
            .firstOrNull { it.activityInfo.exported } ?: return false
        return start(Intent(Intent.ACTION_MAIN).setClassName(pkg, ri.activityInfo.name))
    }

    /** Is this app on the TV? (Netflix/Prime tiles are hidden when neither build of the app is installed.) */
    @JavascriptInterface
    fun isInstalled(pkg: String): Boolean = Launcher.installed(a, pkg)

    @JavascriptInterface
    fun openSettings(): Boolean = start(Intent(Settings.ACTION_SETTINGS))

    @JavascriptInterface
    fun openNetworkSettings(): Boolean =
        start(Intent(Settings.ACTION_WIFI_SETTINGS)) || start(Intent(Settings.ACTION_WIRELESS_SETTINGS))

    private fun start(intent: Intent): Boolean = try {
        a.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        true
    } catch (e: ActivityNotFoundException) {
        false
    } catch (e: SecurityException) {
        Log.w(tag, "start $intent", e); false
    }

    // ---------------------------------------------------------------- launcher role

    /** What is still needed for the hotel screen to be the TV's main screen and open by itself. */
    @JavascriptInterface
    fun getSetupStatus(): String = JSONObject().apply {
        put("isDefaultHome", a.isDefaultHome())
        put("homeGuard", HomeGuardService.isEnabled(a))
        put("canAutoStart", KeepAliveService.canAutoStart(a))
        put("isDeviceOwner", Launcher.isDeviceOwner(a))
        put("sdk", Build.VERSION.SDK_INT)
    }.toString()

    @JavascriptInterface
    fun requestHomeRole(): Boolean { var ok = false; val l = CountDownLatch(1); a.runOnUiThread { ok = a.requestHomeRole(); l.countDown() }; l.await(3, TimeUnit.SECONDS); return ok }

    @JavascriptInterface
    fun requestHomeGuard(): Boolean { var ok = false; val l = CountDownLatch(1); a.runOnUiThread { ok = a.requestHomeGuard(); l.countDown() }; l.await(3, TimeUnit.SECONDS); return ok }

    @JavascriptInterface
    fun requestAutoStart(): Boolean { var ok = false; val l = CountDownLatch(1); a.runOnUiThread { ok = a.requestAutoStart(); l.countDown() }; l.await(3, TimeUnit.SECONDS); return ok }

    @JavascriptInterface
    fun exitLauncher(): Boolean { a.runOnUiThread { a.leave(permanent = false) }; return true }

    @JavascriptInterface
    fun disableLauncherPermanently(): Boolean {
        // If setup-tv.bat turned the TV's own launcher off, this is the only Home app:
        // turning it off too would leave a black screen. restore-tv.bat must run first.
        if (Launcher.otherHomeIntent(a) == null) return false
        a.runOnUiThread { a.leave(permanent = true) }
        return true
    }

    @JavascriptInterface
    fun enableLauncher(): Boolean { a.runOnUiThread { a.reenable() }; return true }

    @JavascriptInterface
    fun restartApp() { a.runOnUiThread { a.restartApp() } }

    @JavascriptInterface
    fun reloadFromServer() { a.runOnUiThread { a.loadStartPage() } }

    /** Settings pushed from the admin panel: {"maxVolume": 80, "kiosk": false}. */
    @JavascriptInterface
    fun applyTvSettings(json: String) {
        val o = JSONObject(json)
        if (o.has("maxVolume")) prefs.maxVolume = o.getInt("maxVolume")
        if (o.has("kiosk")) {
            val kiosk = o.getBoolean("kiosk")
            val changed = kiosk != prefs.kiosk
            prefs.kiosk = kiosk
            if (changed) a.runOnUiThread { if (kiosk) a.startKioskIfAllowed() else a.stopKiosk() }
        }
        VolumeGuard.enforce(a, prefs)
    }

    @JavascriptInterface
    fun setMaxVolume(percent: Int) {
        prefs.maxVolume = percent
        VolumeGuard.enforce(a, prefs)
    }

    // ---------------------------------------------------------------- check-out

    /**
     * Wipes YouTube / Netflix sign-ins at check-out. Needs Device Owner (Android 9+):
     *   adb shell dpm set-device-owner com.atithitv.launcher/.AdminReceiver
     * Returns "ok" or the reason it could not.
     */
    @JavascriptInterface
    fun clearGuestData(packagesJson: String): String {
        a.runOnUiThread {
            CookieManager.getInstance().removeAllCookies(null)
            WebStorage.getInstance().deleteAllData()
        }
        if (!Launcher.isDeviceOwner(a)) return "not device owner"
        if (Build.VERSION.SDK_INT < 28) return "needs Android 9+"
        val arr = JSONArray(packagesJson)
        val pkgs = (0 until arr.length()).map { arr.getString(it) }.filter { Launcher.installed(a, it) }
        if (pkgs.isEmpty()) return "ok"
        val dpm = a.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
        val done = CountDownLatch(pkgs.size)
        val failed = AtomicInteger(0)
        val exec = Executors.newSingleThreadExecutor()
        for (p in pkgs) {
            try {
                dpm.clearApplicationUserData(Launcher.admin(a), p, exec) { _, ok ->
                    if (!ok) failed.incrementAndGet()
                    done.countDown()
                }
            } catch (e: Exception) {
                Log.w(tag, "clear $p", e); failed.incrementAndGet(); done.countDown()
            }
        }
        val finished = done.await(20, TimeUnit.SECONDS)
        exec.shutdown()
        return when {
            !finished -> "timeout"
            failed.get() > 0 -> "failed for ${failed.get()} app(s)"
            else -> "ok"
        }
    }

    // ---------------------------------------------------------------- updates

    /** Downloads the APK the admin panel uploaded and installs it (silently on Device Owner TVs). */
    @JavascriptInterface
    fun installUpdate(url: String, versionCode: Int, sha256: String): String {
        if (versionCode <= BuildConfig.VERSION_CODE) return "already up to date"
        Updater.start(a.applicationContext, url, sha256)
        return "downloading"
    }

    private fun ipAddress(): String = try {
        NetworkInterface.getNetworkInterfaces().toList()
            .filter { it.isUp && !it.isLoopback }
            .flatMap { it.inetAddresses.toList() }
            .firstOrNull { it is Inet4Address }?.hostAddress ?: ""
    } catch (e: Exception) { "" }
}
