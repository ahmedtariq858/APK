package com.atithitv.setup

import com.atithitv.setup.adb.AdbClient
import com.atithitv.setup.adb.AdbKey
import com.atithitv.setup.adb.FakeTv
import com.atithitv.setup.adb.Pairing
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class TvSetupTest {
    private val key = AdbKey.create()
    private val store = object : TvSetup.SavedApps {
        val map = mutableMapOf<String, List<String>>()
        override fun get(tv: String) = map[tv] ?: emptyList()
        override fun set(tv: String, apps: List<String>) { map[tv] = apps }
    }

    private fun googleTv() = FakeTv().apply {
        shellReplies["pm list packages com.atithitv.launcher"] = "package:com.atithitv.launcher\n"
        shellReplies["pm list packages com.google.android.tungsten.setupwraith"] = "package:com.google.android.tungsten.setupwraith\n"
        shellReplies["cmd package resolve-activity"] = "priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=true\n" +
            "com.google.android.apps.tv.launcherx/.home.HomeActivity\n"
        shellReplies["am broadcast"] = "Broadcasting: Intent { flg=0x400000 }\nBroadcast completed: result=0, data=\"ok\"\n"
        shellReplies["appops get"] = "SYSTEM_ALERT_WINDOW: allow\n"
    }

    @Test fun hotelSetupDoesWhatSetupTvBatDoes() {
        googleTv().use { tv ->
            Pairing.pair("127.0.0.1", tv.pairPort, "482913", key, "t")
            val log = mutableListOf<String>()
            AdbClient.connect("127.0.0.1", tv.adbPort, key, "t").use { c ->
                TvSetup(c, { log += it }, store).hotel("192.168.1.107", TvSetup.App.RANGS, ByteArray(5000), "482913", "101")
            }
            val cmds = tv.commands
            fun has(s: String) = assertTrue("missing: $s\n" + cmds.joinToString("\n"), cmds.any { it.startsWith(s) })
            has("exec:cmd package install -r -S 5000")
            has("pm uninstall com.atithitv.launcher")
            has("appops set com.rangs.hotelmode SYSTEM_ALERT_WINDOW allow")
            has("pm grant com.rangs.hotelmode android.permission.WRITE_SECURE_SETTINGS")
            has("pm disable-user --user 0 com.google.android.apps.tv.launcherx")
            has("pm disable-user --user 0 com.google.android.tungsten.setupwraith")
            has("cmd package set-home-activity com.rangs.hotelmode/com.atithitv.launcher.HomeAlias")
            has("am start -n com.rangs.hotelmode/com.atithitv.launcher.MainActivity")
            has("settings put secure enabled_accessibility_services com.rangs.hotelmode/com.atithitv.launcher.HomeGuardService")
            has("am broadcast -n com.rangs.hotelmode/com.atithitv.launcher.ConfigReceiver --es hotel '482913' --es room '101'")
            assertEquals(listOf("com.google.android.apps.tv.launcherx", "com.google.android.tungsten.setupwraith"), store.get("192.168.1.107"))
            assertTrue(log.joinToString("\n"), log.any { it.contains("টোকেন আর রুম 101") })
            assertTrue(tv.errors.toString(), tv.errors.isEmpty())

            // restore switches them back on
            AdbClient.connect("127.0.0.1", tv.adbPort, key, "t").use { c -> TvSetup(c, {}, store).restore("192.168.1.107", removeApp = false) }
            assertTrue(cmds.any { it == "pm enable com.google.android.apps.tv.launcherx" })
            assertEquals(emptyList<String>(), store.get("192.168.1.107"))
        }
    }

    @Test fun showroomKeepsTheTvsOwnHome() {
        googleTv().use { tv ->
            Pairing.pair("127.0.0.1", tv.pairPort, "482913", key, "t")
            AdbClient.connect("127.0.0.1", tv.adbPort, key, "t").use { c ->
                TvSetup(c, {}, store).showroom(TvSetup.App.ATITHI, null, "", "")
            }
            assertTrue(tv.commands.none { it.startsWith("pm disable-user") || it.startsWith("cmd package set-home-activity") })
            assertTrue(tv.commands.any { it.startsWith("am start -n com.atithitv.launcher/") })
        }
    }
}
