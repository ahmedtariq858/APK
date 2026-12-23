package com.atithitv.launcher

import android.annotation.SuppressLint
import android.content.Context
import android.content.SharedPreferences
import android.os.SystemClock
import android.provider.Settings

/** Everything the launcher remembers on the TV. */
class Prefs(context: Context) {
    private val ctx = context.applicationContext
    private val sp: SharedPreferences = ctx.getSharedPreferences("launcher", Context.MODE_PRIVATE)
    private val cache: SharedPreferences = ctx.getSharedPreferences("guest_cache", Context.MODE_PRIVATE)

    /** Draw the page without the GPU: some AOSP boards show only black with hardware drawing. */
    var softRender: Boolean
        get() = sp.getBoolean("softRender", false)
        set(v) { sp.edit().putBoolean("softRender", v).commit() }

    var room: String
        get() = sp.getString("room", null) ?: if (standalone) "101" else ""
        set(v) = sp.edit().putString("room", v).apply()

    /** Which hotel on a shared (cloud) server this TV belongs to — the code from the admin panel. */
    var hotelCode: String
        get() = sp.getString("hotelCode", "") ?: ""
        set(v) = sp.edit().putString("hotelCode", v.trim().uppercase()).apply()

    /** True when the server address is built into the APK (gradle property `defaultServer`): staff only enter the hotel code. */
    val serverLocked: Boolean get() = BuildConfig.DEFAULT_SERVER.isNotBlank()

    var serverUrl: String
        get() = if (serverLocked) BuildConfig.DEFAULT_SERVER.trimEnd('/') else sp.getString("serverUrl", "") ?: ""
        set(v) { if (!serverLocked) sp.edit().putString("serverUrl", v.trimEnd('/')).apply() }

    /** No hotel server configured: this TV runs the server itself (admin panel at http://<tv-ip>:8080/admin/). */
    val standalone: Boolean get() = serverUrl.isBlank() || serverUrl == "local" || isOwnAddress(serverUrl)

    /** True when [url] points at this TV itself (its own Wi-Fi/LAN IP, localhost). */
    private fun isOwnAddress(url: String): Boolean {
        val host = try { java.net.URI(if (url.contains("://")) url else "http://$url").host } catch (e: Exception) { null } ?: return false
        if (host == "localhost" || host.startsWith("127.")) return true
        return try {
            java.net.NetworkInterface.getNetworkInterfaces().toList()
                .flatMap { it.inetAddresses.toList() }
                .any { it.hostAddress == host }
        } catch (e: Exception) { false }
    }

    /** The address the guest screen talks to. */
    val effectiveServer: String get() = if (standalone) "http://127.0.0.1:${LocalServer.PORT}" else serverUrl

    var maxVolume: Int
        get() = sp.getInt("maxVolume", 100)
        set(v) = sp.edit().putInt("maxVolume", v.coerceIn(10, 100)).apply()

    var kiosk: Boolean
        get() = sp.getBoolean("kiosk", false)
        set(v) = sp.edit().putBoolean("kiosk", v).apply()

    /** Staff chose "স্থায়ীভাবে লঞ্চার বন্ধ": stay out of the way until re-enabled. */
    var permanentlyDisabled: Boolean
        get() = sp.getBoolean("permanentlyDisabled", false)
        set(v) = sp.edit().putBoolean("permanentlyDisabled", v).apply()

    /** Staff chose "অ্যাপ থেকে বের হন": forward Home to the stock launcher until this boot ends. */
    var exitedOnBoot: String
        get() = sp.getString("exitedOnBoot", "") ?: ""
        set(v) = sp.edit().putString("exitedOnBoot", v).apply()

    /**
     * What the account's screens are (from the server): "hotel", "signage" or "showroom".
     * In a showroom the TV's own Home stays usable and the demo comes back after [idleMinutes] without a key press.
     */
    var mode: String
        get() = sp.getString("mode", "hotel") ?: "hotel"
        set(v) = sp.edit().putString("mode", v).apply()
    val showroom: Boolean get() = mode == "showroom"

    /** HDMI/AV open in the TV's own app (set on boards that do not show inputs inside other apps). */
    var inputViaSystem: Boolean
        get() = sp.getBoolean("inputViaSystem", false)
        set(v) = sp.edit().putBoolean("inputViaSystem", v).apply()

    var idleMinutes: Int
        get() = sp.getInt("idleMinutes", 3)
        set(v) = sp.edit().putInt("idleMinutes", v.coerceIn(1, 60)).apply()

    @SuppressLint("HardwareIds")
    val deviceId: String = Settings.Secure.getString(ctx.contentResolver, Settings.Secure.ANDROID_ID) ?: "unknown"

    /** Identifies the current power-on, so a temporary exit ends at the next reboot. */
    fun bootId(): String {
        val count = Settings.Global.getInt(ctx.contentResolver, Settings.Global.BOOT_COUNT, -1)
        if (count >= 0) return "c$count"
        val bootedAt = (System.currentTimeMillis() - SystemClock.elapsedRealtime()) / 300_000L
        return "t$bootedAt"
    }

    fun cacheGet(key: String): String? = cache.getString(key, null)
    fun cacheSet(key: String, value: String) {
        if (value.isEmpty()) cache.edit().remove(key).apply() else cache.edit().putString(key, value).apply()
    }
}
