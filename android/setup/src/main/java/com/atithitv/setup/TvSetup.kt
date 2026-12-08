package com.atithitv.setup

import com.atithitv.setup.adb.AdbClient

/**
 * The steps of tools/tv-setup/setup-tv.bat, setup-showroom.bat and restore-tv.bat, over an [AdbClient].
 * [log] gets one line per step; [saved] keeps the list of TV apps we switched off, per TV.
 */
class TvSetup(
    private val adb: AdbClient,
    private val log: (String) -> Unit,
    private val saved: SavedApps
) {
    enum class App(val pkg: String, val other: String, val apkName: String, val label: String) {
        ATITHI("com.atithitv.launcher", "com.rangs.hotelmode", "hotel-launcher.apk", "Atithi TV"),
        RANGS("com.rangs.hotelmode", "com.atithitv.launcher", "rangs-hotel-tv.apk", "Rangs Hotel TV")
    }

    interface SavedApps {
        fun get(tv: String): List<String>
        fun set(tv: String, apps: List<String>)
    }

    companion object {
        const val CLS = "com.atithitv.launcher" // activity / service classes keep this name in both apps
        private const val SETUPWRAITH = "com.google.android.tungsten.setupwraith"
        private const val OLD_RANGS = "com.rangs.hotellauncher"
        private val STOCK_HOMES = listOf("com.google.android.apps.tv.launcherx", SETUPWRAITH,
            "com.google.android.tvlauncher", "com.google.android.leanbacklauncher")
    }

    private fun sh(cmd: String) = adb.shell(cmd).trim()
    private fun hasPkg(p: String) = sh("pm list packages $p").lines().any { it.trim() == "package:$p" }
    private fun homePkg() = sh("cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME")
        .lines().map { it.trim() }.lastOrNull { it.isNotEmpty() && !it.startsWith("priority") }?.substringBefore('/') ?: ""

    /** Installs the app (removing an older build signed with another key if needed) and the other brand. */
    fun installApp(app: App, apk: ByteArray?) {
        if (apk != null) {
            log("[..] ইনস্টল হচ্ছে: ${app.label} (${apk.size / 1024} KB)")
            var r = adb.install(apk)
            if (r != "Success") {
                log("[i] আগের ভার্সন অন্য চাবিতে সাইন করা — মুছে নতুনটা বসাচ্ছি ($r)")
                adb.shell("pm uninstall ${app.pkg}")
                r = adb.install(apk)
                if (r != "Success") throw IllegalStateException("ইনস্টল হয়নি: $r")
            }
            log("[OK] ইনস্টল হয়েছে")
        } else log("[i] APK নেই — ইনস্টল বাদ দিলাম (অ্যাপ আগে থেকেই থাকলে চলবে)")
        if (hasPkg(app.other)) { log("[..] অন্য হোটেল অ্যাপ (${app.other}) মুছছি"); adb.shell("pm uninstall ${app.other}") }
        if (hasPkg(OLD_RANGS)) { log("[..] পুরোনো অ্যাপ ($OLD_RANGS) মুছছি"); adb.shell("pm uninstall $OLD_RANGS") }
        log("[..] অনুমতি দিচ্ছি")
        adb.shell("appops set ${app.pkg} SYSTEM_ALERT_WINDOW allow")
        adb.shell("appops set ${app.pkg} ACCESS_RESTRICTED_SETTINGS allow")
        adb.shell("pm grant ${app.pkg} android.permission.WRITE_SECURE_SETTINGS")
        adb.shell("pm grant ${app.pkg} android.permission.POST_NOTIFICATIONS")
    }

    private fun startAndGuard(app: App) {
        adb.shell("am start -n ${app.pkg}/$CLS.MainActivity")
        Thread.sleep(3000)
        if (!sh("settings get secure enabled_accessibility_services").contains("HomeGuardService")) {
            adb.shell("settings put secure enabled_accessibility_services ${app.pkg}/$CLS.HomeGuardService")
            adb.shell("settings put secure accessibility_enabled 1")
        }
    }

    fun sendToken(app: App, token: String, room: String) {
        if (token.isBlank()) { log("[i] টোকেন দেওয়া হয়নি — টিভিতে পরে দেবেন"); return }
        val extra = if (room.isNotBlank()) " --es room ${quote(room)}" else ""
        val out = sh("am broadcast -n ${app.pkg}/$CLS.ConfigReceiver --es hotel ${quote(token)}$extra")
        if (out.contains("result=0")) log("[OK] টোকেন${if (room.isNotBlank()) " আর রুম $room" else ""} টিভিতে পাঠানো হলো")
        else log("[!] টোকেন পাঠানোর উত্তর: $out")
    }

    /** Hotel room TV: the app becomes the TV's Home. */
    fun hotel(tv: String, app: App, apk: ByteArray?, token: String, room: String) {
        installApp(app, apk)
        val home = homePkg()
        log("[i] টিভির নিজের Home অ্যাপ: ${home.ifEmpty { "—" }}")
        val off = mutableListOf<String>()
        if (home.isNotEmpty() && home != app.pkg && home != "android") {
            log("[..] টিভির নিজের লঞ্চার বন্ধ: $home")
            if (!sh("pm disable-user --user 0 $home").contains("Exception")) off += home
        }
        if (hasPkg(SETUPWRAITH)) {
            log("[..] Google TV রিপেয়ার স্ক্রিন বন্ধ")
            if (!sh("pm disable-user --user 0 $SETUPWRAITH").contains("Exception")) off += SETUPWRAITH
        }
        if (off.isNotEmpty()) saved.set(tv, (saved.get(tv) + off).distinct())
        log("[..] হোটেল অ্যাপকে Home বানাচ্ছি")
        adb.shell("cmd package set-home-activity ${app.pkg}/$CLS.HomeAlias")
        startAndGuard(app)
        sendToken(app, token, room)
        check(app, "Home বোতাম")
    }

    /** Showroom demo TV: the TV keeps its own Home; the app opens at power-on and after idle time. */
    fun showroom(app: App, apk: ByteArray?, token: String, room: String) {
        installApp(app, apk)
        log("[..] অ্যাপ চালু করছি")
        startAndGuard(app)
        sendToken(app, token, room)
        check(app, "ফিরে আসা (idle)")
    }

    private fun check(app: App, guardName: String) {
        log("---------- যাচাই ----------")
        log("Home অ্যাপ: ${homePkg()}")
        log("নিজে চালু হওয়া: ${sh("appops get ${app.pkg} SYSTEM_ALERT_WINDOW")}")
        log("$guardName: ${if (sh("settings get secure enabled_accessibility_services").contains("HomeGuardService")) "চালু" else "বন্ধ!"}")
    }

    /** Back to the TV's own home screen; optionally removes the hotel app. */
    fun restore(tv: String, removeApp: Boolean) {
        for (p in saved.get(tv)) { log("[..] চালু করছি: $p"); adb.shell("pm enable $p") }
        for (p in STOCK_HOMES) adb.shell("pm enable $p")
        saved.set(tv, emptyList())
        if (removeApp) {
            adb.shell("settings delete secure enabled_accessibility_services")
            for (p in listOf(App.ATITHI.pkg, App.RANGS.pkg, OLD_RANGS)) adb.shell("pm uninstall $p")
            log("[OK] হোটেল অ্যাপ মুছে দেওয়া হলো")
        }
        log("[OK] টিভির নিজের Home আবার চালু")
    }

    fun reboot() { try { adb.shell("reboot", 5_000) } catch (e: Exception) { /* the TV drops the connection */ } }

    private fun quote(s: String) = "'" + s.replace("'", "") + "'"
}
