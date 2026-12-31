package com.guesttally.app

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.net.Uri
import androidx.compose.ui.test.assertIsOff
import androidx.compose.ui.test.assertIsOn
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isToggleable
import androidx.compose.ui.test.performClick
import androidx.work.Configuration
import androidx.work.testing.WorkManagerTestInitHelper
import com.guesttally.app.domain.*
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.InputStream
import kotlinx.coroutines.flow.first
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf

/** Gifts, reminders, files and Pro, used the way a person would. */
@RunWith(RobolectricTestRunner::class)
class ExtrasFlowTest : UiTestBase() {
    @Before fun work() = WorkManagerTestInitHelper.initializeTestWorkManager(app, Configuration.Builder().build())

    private fun activity(): Activity { lateinit var a: Activity; scenario!!.onActivity { a = it }; return a }
    private fun settings() = io { app.container.settings.settings.first() }

    /** Waits for a file picker, then answers it with [uri]. */
    private fun answerPicker(uri: Uri) {
        lateinit var asked: Intent
        until("a file picker opened") {
            compose.waitForIdle()
            shadowOf(activity()).nextStartedActivity?.also { asked = it } != null
        }
        scenario!!.onActivity { shadowOf(it).receiveResult(asked, Activity.RESULT_OK, Intent().setData(uri)) }
    }

    @Test fun giftIsAddedLinkedThankedAndDeleted() {
        start(plan = sample().copy(gifts = emptyList()))
        waitFor("Next tasks"); press("Gifts")
        tap("Add the first gift")
        tapTop("Save"); waitFor("Enter a name."); waitFor("Write what it was, or enter an amount below.")
        type("Who gave it?", "nadi"); tapTop("Nadia Islam")
        type("What did they give?", "Silk sari"); type("Amount, if money (৳)", "12x"); tapTop("Save"); waitFor("Enter a number such as 1500 or 1500.50.")
        type("Amount, if money (৳)", "২,০০০"); tapTop("Save")
        waitFor("Silk sari, ৳2,000, not thanked yet")
        assertEquals(Gift(0, data().households[1].id, "Nadia Islam", "Silk sari", 200_000), data().gifts.single().copy(id = 0))
        tap("Nadia Islam"); waitFor("1 of 1 thanked")
        assertTrue(data().gifts.single().thanked)
        tap("Edit: Nadia Islam"); type("What did they give?", "Sari"); tapTop("Save"); waitFor("Sari, ৳2,000, thanked")
        assertTrue("editing keeps the tick", data().gifts.single().thanked)
        tap("Edit: Nadia Islam"); tapTop("Delete"); confirm("Delete"); waitFor("No gifts yet")
        assertEquals(0, data().gifts.size)
    }

    @Test fun remindersAskFirstAndSaySoWhenRefused() {
        start(plan = sample())
        waitFor("Next tasks"); tap("Settings"); tap("Reminders")
        fun switch() = compose.onNode(isToggleable())
        switch().assertIsOff().performClick()
        until("Android asked") { shadowOf(activity()).lastRequestedPermission?.requestedPermissions?.contains(Manifest.permission.POST_NOTIFICATIONS) == true }
        val asked = shadowOf(activity()).lastRequestedPermission
        @Suppress("DEPRECATION")
        scenario!!.onActivity { it.onRequestPermissionsResult(asked.requestCode, asked.requestedPermissions, intArrayOf(-1)) }
        waitFor("Open phone settings")
        assertNull("stays off", settings().reminderHour)
        // Allowed in the phone settings. Then nothing more is asked.
        shadowOf(app).grantPermissions(Manifest.permission.POST_NOTIFICATIONS)
        switch().performClick()
        waitFor("9:00 am")
        assertEquals(9, settings().reminderHour)
        tap("Time"); tapTop("8:00 am"); waitFor("8:00 am"); until("saved") { compose.waitForIdle(); settings().reminderHour == 8 }
        switch().assertIsOn().performClick(); until("turned off") { compose.waitForIdle(); settings().reminderHour == null }
        tap("Back"); waitFor("Off")
    }

    @Test fun filesNeedPro() {
        start(plan = sample())
        waitFor("Next tasks"); tap("Settings"); tap("PDF and spreadsheets")
        for (row in listOf("Seating list", "Export guests", "Import guests")) { tap(row); waitFor("Pay once, keep it"); tap("Back"); waitFor("PDF to print or send") }
    }

    @Test fun spreadsheetIsSavedAndReadBack() {
        io { app.container.settings.update { it.copy(pro = true) } }
        start(plan = sample())
        waitFor("Next tasks"); tap("Settings"); tap("PDF and spreadsheets"); tap("Export guests")
        val out = ByteArrayOutputStream(); val target = Uri.parse("content://test/out.csv")
        shadowOf(app.contentResolver).registerOutputStream(target, out)
        tapTop("Save as a file"); answerPicker(target); waitFor("File saved")
        assertTrue("Karim family,Family,Groom's side,4,2,01555-010101,,Coming (5),Coming (6),No reply yet" in out.toString("UTF-8"))

        fun offer(name: String, content: InputStream) = Uri.parse("content://test/$name").also { shadowOf(app.contentResolver).registerInputStream(it, content) }
        val more = out.toString("UTF-8") + "Rahman,Friends,,2,1,,,yes,,\r\n,,,1,,,,,,\r\n"
        tap("Import guests"); answerPicker(offer("in.csv", ByteArrayInputStream(more.toByteArray())))
        waitFor("Add 1 family?"); waitFor("10 are already in your list and stay as they are."); waitFor("Skipped rows with no name or an unclear number: 13")
        assertEquals("nothing is added before the user agrees", 10, data().households.size)
        tapTop("Add"); waitFor("1 family added")
        val added = data().households.last()
        assertEquals(listOf(data().functions[0].id), added.invitations.map { it.functionId })
        assertEquals("Rahman" to Group.FRIENDS, added.name to added.group)

        tap("Import guests"); answerPicker(offer("book.xlsx", ByteArrayInputStream("PK\u0003\u0004".toByteArray())))
        waitFor("This file can't be read"); tapTop("OK")
        assertEquals(11, data().households.size)
    }

    /** With a spreadsheet, because the test phone cannot write PDF files. Those are checked on the emulators. */
    @Test fun sharingGivesOneFileToTheChosenApp() {
        io { app.container.settings.update { it.copy(pro = true) } }
        start(plan = sample())
        waitFor("Next tasks"); tap("Settings"); tap("PDF and spreadsheets"); tap("Export guests")
        tapTop("Share")
        lateinit var chooser: Intent
        until("the share menu opened") { compose.waitForIdle(); shadowOf(activity()).nextStartedActivity?.also { chooser = it } != null }
        @Suppress("DEPRECATION") val send = chooser.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)!!
        assertEquals("text/csv", send.type)
        assertTrue(send.flags and Intent.FLAG_GRANT_READ_URI_PERMISSION != 0)
        @Suppress("DEPRECATION") val uri = send.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)!!
        assertEquals(app.packageName + ".files", uri.authority)
        assertEquals(listOf("Rahim Sara - Guest list.csv"), app.cacheDir.resolve("shared").list()!!.toList())
    }
}
