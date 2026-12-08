package com.atithitv.setup.adb

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Assume.assumeTrue
import org.junit.Test
import java.io.File
import java.io.IOException
import java.util.concurrent.TimeUnit

class AdbTest {
    private val phoneKey = AdbKey.create()

    @Test fun androidPubkeyRoundTrip() {
        val line = phoneKey.pubkeyLine("tv-setup@phone")
        assertTrue(String(line).endsWith(" tv-setup@phone\u0000"))
        assertEquals(phoneKey.publicKey.modulus, AdbKey.parseAndroidPubkey(line).modulus)
    }

    @Test fun phonePairsThenConnectsOverTls() {
        FakeTv().use { tv ->
            tv.shellReplies["getprop ro.build.version.release"] = "12\n"
            val guid = Pairing.pair("127.0.0.1", tv.pairPort, "482913", phoneKey, "tv-setup@phone")
            assertEquals("adb-FAKETV-guid", guid)
            AdbClient.connect("127.0.0.1", tv.adbPort, phoneKey, "tv-setup@phone").use { c ->
                assertTrue(c.tls)
                assertEquals("Fake TV", c.prop("ro.product.model"))
                assertEquals("hello world\n", c.shell("echo hello world"))
                assertEquals("12\n", c.shell("getprop ro.build.version.release"))
                val apk = ByteArray(700_000) { (it % 251).toByte() }
                assertEquals("Success", c.install(apk))
                assertEquals(listOf(700_000), tv.installed)
                c.push(ByteArray(150_000), "/data/local/tmp/x.bin")
                assertEquals(listOf("/data/local/tmp/x.bin:150000"), tv.pushed)
                assertEquals("still there\n", c.shell("echo still there"))
            }
            assertTrue(tv.errors.toString(), tv.errors.isEmpty())
        }
    }

    @Test fun wrongCodeIsRefused() {
        FakeTv().use { tv ->
            try { Pairing.pair("127.0.0.1", tv.pairPort, "000000", phoneKey, "x"); fail("paired with a wrong code") }
            catch (e: IOException) { /* expected */ }
            assertTrue(tv.paired.isEmpty())
        }
    }

    @Test fun unpairedPhoneCannotConnect() {
        FakeTv().use { tv ->
            try { AdbClient.connect("127.0.0.1", tv.adbPort, phoneKey, "x").close(); fail("connected without pairing") }
            catch (e: IOException) { assertTrue(e.message!!.contains("pair")) }
        }
    }

    @Test fun olderTvAsksToAllowOnceThenRemembers() {
        FakeTv(tlsMode = false).use { tv ->
            var prompts = 0
            AdbClient.connect("127.0.0.1", tv.adbPort, phoneKey, "x", onAuthPrompt = { prompts++ }).use { assertEquals("hi\n", it.shell("echo hi")) }
            assertEquals(1, prompts)
            AdbClient.connect("127.0.0.1", tv.adbPort, phoneKey, "x", onAuthPrompt = { prompts++ }).use { assertFalse(it.tls) }
            assertEquals("the signature is enough the second time", 1, prompts)
        }
    }
    private fun assertFalse(b: Boolean) = assertTrue(!b)

    // ---- the fake TV against Google's own adb (platform-tools): proves the TV side, and so the protocol ----
    private fun adb(vararg args: String): String {
        val bin = System.getProperty("realAdb") ?: ""
        assumeTrue("platform-tools adb not given", bin.isNotEmpty() && File(bin).canExecute())
        val p = ProcessBuilder(bin, *args).redirectErrorStream(true).start()
        p.waitFor(60, TimeUnit.SECONDS)
        return p.inputStream.bufferedReader().readText()
    }

    @Test fun googleAdbPairsAndConnectsToTheFakeTv() {
        FakeTv().use { tv ->
            val out = adb("pair", "127.0.0.1:${tv.pairPort}", "482913")
            assertTrue(out, out.contains("Successfully paired"))
            for (i in 0 until 50) { if (tv.paired.isNotEmpty() || tv.errors.isNotEmpty()) break; Thread.sleep(100) }
            assertEquals(tv.errors.toString(), 1, tv.paired.size)
            val c = adb("connect", "127.0.0.1:${tv.adbPort}")
            assertTrue(c, c.contains("connected"))
            Thread.sleep(1500)
            val sh = adb("-s", "127.0.0.1:${tv.adbPort}", "shell", "echo", "from-google-adb")
            assertTrue(sh + " / " + tv.errors, sh.contains("from-google-adb"))
            adb("disconnect", "127.0.0.1:${tv.adbPort}")
        }
    }
}
