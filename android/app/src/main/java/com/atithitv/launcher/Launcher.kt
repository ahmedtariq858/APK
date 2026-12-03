package com.atithitv.launcher

import android.app.Activity
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.util.Log

/** Home-app role, Device Owner policies and the ways out of the launcher. */
object Launcher {
    private const val TAG = "HotelLauncher"

    /** Stock launchers to prefer when stepping aside, most common first. */
    private val STOCK_HOMES = listOf(
        "com.google.android.apps.tv.launcherx",
        "com.google.android.tvlauncher",
        "com.android.tv.launcher",
        "com.google.android.leanbacklauncher",
        "com.mediatek.wwtv.tvcenter",
        "com.android.launcher3"
    )

    // Class names keep the code package (com.atithitv.launcher) in every brand; only the app id differs.
    fun homeAlias(c: Context) = ComponentName(c.packageName, Launcher::class.java.name.substringBeforeLast('.') + ".HomeAlias")
    fun admin(c: Context) = ComponentName(c, AdminReceiver::class.java)
    private fun dpm(c: Context) = c.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager

    fun isDeviceOwner(c: Context) = dpm(c).isDeviceOwnerApp(c.packageName)

    fun isHomeEnabled(c: Context): Boolean =
        c.packageManager.getComponentEnabledSetting(homeAlias(c)) != PackageManager.COMPONENT_ENABLED_STATE_DISABLED

    fun setHomeEnabled(c: Context, enabled: Boolean) {
        c.packageManager.setComponentEnabledSetting(
            homeAlias(c),
            if (enabled) PackageManager.COMPONENT_ENABLED_STATE_ENABLED else PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
            PackageManager.DONT_KILL_APP
        )
    }

    /** Another Home app on the TV (the stock launcher), or null if this is the only one. */
    fun otherHomeIntent(c: Context): Intent? {
        val pm = c.packageManager
        val query = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        val homes = pm.queryIntentActivities(query, PackageManager.MATCH_DISABLED_COMPONENTS or PackageManager.MATCH_ALL)
            .map { it.activityInfo }
            .filter { it.enabled && it.applicationInfo.enabled } // skip launchers turned off by the setup script
            .filter { it.packageName != c.packageName && it.packageName != "com.android.settings" && it.packageName != "com.android.tv.settings" }
        val pick = homes.minByOrNull { STOCK_HOMES.indexOf(it.packageName).let { i -> if (i < 0) 99 else i } } ?: return null
        return Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
            .setClassName(pick.packageName, pick.name)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }

    /** Device Owner only: make this the Home app without the chooser, and set the kiosk list. */
    fun applyOwnerPolicies(a: Activity, prefs: Prefs) {
        if (!isDeviceOwner(a)) return
        val dpm = dpm(a)
        try {
            if (!prefs.permanentlyDisabled) {
                val filter = IntentFilter(Intent.ACTION_MAIN).apply {
                    addCategory(Intent.CATEGORY_HOME)
                    addCategory(Intent.CATEGORY_DEFAULT)
                }
                dpm.addPersistentPreferredActivity(admin(a), filter, homeAlias(a))
            }
            val allowed = mutableSetOf(a.packageName, "com.google.android.youtube.tv", "com.netflix.ninja", "com.amazon.amazonvideo.livingroom")
            allowed += LIVE_TV_PACKAGES
            dpm.setLockTaskPackages(admin(a), allowed.filter { installed(a, it) }.toTypedArray())
            if (Build.VERSION.SDK_INT >= 28) {
                dpm.setLockTaskFeatures(admin(a), DevicePolicyManager.LOCK_TASK_FEATURE_HOME)
            }
        } catch (e: Exception) {
            Log.w(TAG, "owner policies", e)
        }
    }

    fun clearOwnerHome(c: Context) {
        if (!isDeviceOwner(c)) return
        try { dpm(c).clearPackagePersistentPreferredActivities(admin(c), c.packageName) } catch (e: Exception) { Log.w(TAG, "clear home", e) }
    }

    fun installed(c: Context, pkg: String) = try {
        c.packageManager.getPackageInfo(pkg, 0); true
    } catch (e: PackageManager.NameNotFoundException) { false }

    private fun startSafe(c: Context, i: Intent): Boolean = try {
        c.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); true
    } catch (e: Exception) { Log.w(TAG, "start $i", e); false }

    /**
     * Ask the TV's own system app to switch to an HDMI/AV input (the standard passthrough intent),
     * but only if some app other than this one answers it.
     */
    fun openInputViaSystem(c: Context, inputId: String): Boolean {
        val uri = android.media.tv.TvContract.buildChannelUriForPassthroughInput(inputId)
        val i = Intent(Intent.ACTION_VIEW, uri)
        // Only a live-TV app may take it: on TCL TVs the only "handler" is the web browser's video player.
        val ri = c.packageManager.queryIntentActivities(i, 0).firstOrNull { isTvApp(c, it.activityInfo.packageName) }
        if (ri != null && startSafe(c, Intent(i).setClassName(ri.activityInfo.packageName, ri.activityInfo.name))) return true
        // Boards whose TV app does not declare the intent but reads it (TCL, MediaTek, Realtek…): send it straight to that app.
        val pm = c.packageManager
        for (p in LIVE_TV_PACKAGES) {
            if (!installed(c, p)) continue
            val launch = pm.getLeanbackLaunchIntentForPackage(p) ?: pm.getLaunchIntentForPackage(p) ?: continue
            val direct = Intent(Intent.ACTION_VIEW, uri).setComponent(launch.component).putExtra("inputId", inputId)
            if (startSafe(c, direct)) return true
        }
        return false
    }

    /**
     * Boards that switch to HDMI for other apps but only show the picture in their own TV app
     * (TCL Google TV, Realtek RTD6748): open inputs there straight away.
     */
    fun inputsOnlyInTvApp(c: Context) = installed(c, "com.tcl.tvinput")

    private fun isTvApp(c: Context, pkg: String) =
        pkg != c.packageName && (pkg in LIVE_TV_PACKAGES || pkg.startsWith("com.google.android.tv") || pkg == "com.android.tv")

    /** Source-menu apps of common boards, most specific first. */
    private val SOURCE_MENUS = listOf("com.tcl.tv", "com.toptech.tvmenu", "com.toptech.tv", "com.mediatek.wwtv.tvcenter", "com.mstar.tv.tvplayer.ui",
        "com.droidlogic.tvsource", "com.realtek.tv", "com.hisilicon.tvui")

    /** The TV's own Source / Input menu (where the guest can pick HDMI 1, 2 … with the TV's own app). */
    fun openSourceMenu(c: Context): Boolean {
        if (installed(c, "com.cvte.tv.globalui") &&
            startSafe(c, Intent().setClassName("com.cvte.tv.globalui", "com.cvte.tv.globalui.InputSourceActivity"))) return true
        val pm = c.packageManager
        for (p in SOURCE_MENUS) {
            if (!installed(c, p)) continue
            val i = pm.getLeanbackLaunchIntentForPackage(p) ?: pm.getLaunchIntentForPackage(p)
                ?: pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).setPackage(p), 0).firstOrNull { it.activityInfo.exported }
                    ?.let { Intent(Intent.ACTION_MAIN).setClassName(p, it.activityInfo.name) }
            if (i != null && startSafe(c, i)) return true
        }
        return false
    }

    /** Which board this is (shown on the "no picture" message so support can tell what TV it is). */
    fun boardName(c: Context): String {
        val known = listOf("com.tcl.tvinput" to "TCL", "com.cvte.tv.globalui" to "CVTE", "com.toptech.tv" to "Toptech", "com.toptech.tvmenu" to "Toptech",
            "com.mediatek.wwtv.tvcenter" to "MediaTek", "com.mstar.tv.tvplayer.ui" to "MStar", "com.droidlogic.tvinput" to "Amlogic",
            "com.realtek.tv" to "Realtek", "com.hisilicon.tvui" to "HiSilicon")
        val b = known.firstOrNull { installed(c, it.first) }?.second ?: android.os.Build.HARDWARE
        return "$b · ${android.os.Build.MANUFACTURER} ${android.os.Build.MODEL} · Android ${android.os.Build.VERSION.RELEASE}"
    }

    /** Tuner / live-TV apps found on common Android TV boards (MediaTek, Amlogic, Realtek, CVTE…). */
    val LIVE_TV_PACKAGES = listOf(
        // Toptech / Realtek RTK2851-2853 boards (Zeasn TitanOS launcher), e.g. some Rangs AOSP TVs
        "com.toptech.tv",
        // MediaTek
        "com.mediatek.wwtv.tvcenter", "com.mediatek.tv", "com.mediatek.tvinput",
        // MStar (common in Bangladeshi / Chinese AOSP TVs)
        "com.mstar.tv.tvplayer.ui", "com.mstar.android.tv.tvplayer", "com.mstar.tvplayer", "mstar.tvsetting.ui",
        // CVTE (Amlogic Android 14 AOSP TVs): the TV / channel screen
        "com.cvte.tv.setting",
        // Amlogic / Droidlogic
        "com.droidlogic.tvinput", "com.droidlogic.tvsource", "com.amlogic.tvplayer", "com.droidlogic.dtvkit.inputsource",
        // Realtek, HiSilicon, CVTE, Rockchip, others
        "com.realtek.tv", "com.realtek.tvplayer", "com.hisilicon.tvui", "com.hisilicon.android.tvui",
        "com.cvte.tv.tvplayer", "com.cvte.tvplayer", "com.rockchip.tvplayer", "com.android.tv.tvplayer",
        "com.tcl.tvweishi", "com.tcl.tv", "com.skyworth.tv", "com.konka.tvplayer",
        // stock Android TV
        "com.google.android.tv", "com.android.tv"
    )

    private val NOT_LIVE_TV = setOf(
        "com.google.android.youtube.tv", "com.google.android.youtube.tvmusic", "com.netflix.ninja",
        "com.amazon.amazonvideo.livingroom", "com.android.vending", "com.android.tv.settings", "com.android.settings",
        "com.toptech.tvmenu", "com.toptech.quickmenu", "com.toptech.factorytools", "com.toptech.tvfactory", "com.toptech.setupwizard",
        "com.google.android.tvlauncher", "com.google.android.apps.tv.launcherx", "com.google.android.leanbacklauncher"
    )

    /**
     * When the board's tuner app is not in [LIVE_TV_PACKAGES]: look through the TV's launchable apps
     * and pick the one that looks most like a live-TV / input-source app (by package name and label).
     */
    fun guessLiveTvPackage(c: Context): String? {
        val pm = c.packageManager
        val found = LinkedHashMap<String, String>()
        for (cat in listOf("android.intent.category.LEANBACK_LAUNCHER", Intent.CATEGORY_LAUNCHER)) {
            for (ri in pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(cat), 0)) {
                val p = ri.activityInfo.packageName
                if (p == c.packageName || p in NOT_LIVE_TV) continue
                found[p] = ri.loadLabel(pm).toString()
            }
        }
        val pkgWords = listOf("tvplayer", "tvcenter", "livetv", "tvsource", "tvinput", "dtv", "atv", "tvui", "tv.player", "tvview", "inputsource", "tvapp")
        val labelRe = Regex("(?i)(live\\s*tv|^tv$|\\btv\\b|টিভি|source|input|tuner|channel)")
        return found.entries.map { (p, label) ->
            var score = 0
            val lp = p.lowercase()
            if (pkgWords.any { lp.contains(it) }) score += 3
            if (lp.endsWith(".tv") || lp.contains(".tv.")) score += 1
            if (labelRe.containsMatchIn(label)) score += 2
            p to score
        }.filter { it.second >= 2 }.maxByOrNull { it.second }?.first
    }
}
