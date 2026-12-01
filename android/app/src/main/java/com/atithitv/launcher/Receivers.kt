package com.atithitv.launcher

import android.app.admin.DeviceAdminReceiver
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Build
import android.util.Log

/** Opens the launcher when the TV finishes booting, and again after an app update. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val prefs = Prefs(context)
        if (prefs.permanentlyDisabled && Launcher.otherHomeIntent(context) == null) {
            // Turned off while no other Home app was enabled → black screen. Undo that.
            Log.w("HotelLauncher", "no Home app left on the TV: switching the hotel launcher back on")
            prefs.permanentlyDisabled = false
        }
        if (prefs.permanentlyDisabled) return
        // A temporary exit ("অ্যাপ থেকে বের হন") lasts only until the TV restarts.
        if (intent.action != Intent.ACTION_MY_PACKAGE_REPLACED) prefs.exitedOnBoot = ""
        // Showroom TVs keep the stock launcher as Home (only if one is enabled, never leave the TV without a Home).
        Launcher.setHomeEnabled(context, !(prefs.showroom && Launcher.otherHomeIntent(context) != null))
        HomeGuardService.ensureEnabled(context)
        // The service watches for the TV waking from standby and keeps the built-in server running.
        KeepAliveService.start(context)
        // Open the hotel screen now. Allowed on Android 10+ only with Device Owner or
        // "Display over other apps"; as the default Home app it also opens on its own.
        KeepAliveService.bringToFront(context, "boot")
        if (!KeepAliveService.canAutoStart(context)) Log.i("HotelLauncher", "auto-start needs Display-over-apps or Device Owner")
    }
}

/**
 * Set the hotel code and room from a laptop, without the remote (old TVs whose remote gets stuck in
 * text fields). Only adb's shell or the system can send it: the receiver requires android.permission.DUMP.
 *   adb shell am broadcast -n <package>/com.atithitv.launcher.ConfigReceiver --es hotel K7Q2MX --es room 101
 */
class ConfigReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val p = Prefs(context)
        intent.getStringExtra("hotel")?.takeIf { it.isNotBlank() }?.let { p.hotelCode = it }
        intent.getStringExtra("room")?.takeIf { it.isNotBlank() }?.let { p.room = it.trim() }
        intent.getStringExtra("server")?.takeIf { it.isNotBlank() }?.let { p.serverUrl = it.trim() }
        if (p.standalone) try { LocalServer.start(context) } catch (e: Exception) { Log.w("HotelLauncher", "local server", e) }
        try {
            context.startActivity(Intent(context, MainActivity::class.java).putExtra("configChanged", true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT))
        } catch (e: Exception) { /* the screen picks the settings up when it next opens */ }
        resultData = "ok hotel=${p.hotelCode} room=${p.room} server=${p.effectiveServer}"
    }
}

/** Device Owner receiver. Enable once per TV with:
 *  adb shell dpm set-device-owner com.atithitv.launcher/.AdminReceiver */
class AdminReceiver : DeviceAdminReceiver()

/** Result of a PackageInstaller session started by [Updater]. */
class InstallReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, -999)) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                // Not Device Owner: the TV shows Android's "Install?" screen.
                val confirm: Intent? = if (Build.VERSION.SDK_INT >= 33)
                    intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java)
                else @Suppress("DEPRECATION") intent.getParcelableExtra(Intent.EXTRA_INTENT)
                confirm?.let { context.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
            }
            PackageInstaller.STATUS_SUCCESS -> Log.i("HotelUpdater", "update installed")
            else -> Log.w("HotelUpdater", "install status $status: ${intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE)}")
        }
    }
}
