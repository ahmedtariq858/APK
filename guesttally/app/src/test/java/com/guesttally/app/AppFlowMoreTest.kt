package com.guesttally.app

import android.content.Intent
import android.net.Uri
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import com.guesttally.app.domain.*
import java.time.LocalDate
import kotlinx.coroutines.flow.first
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
class AppFlowMoreTest : UiTestBase() {
    private fun back() = scenario!!.onActivity { it.onBackPressedDispatcher.onBackPressed() }

    @Test fun costsAndPayments() {
        start(plan = sample())
        tap("Budget"); waitFor("৳3,00,000"); waitFor("Paid in full")
        tap("Change budget"); type("Amount (৳)", "abc"); tap("Save"); waitFor("Enter a number such as 1500 or 1500.50.")
        type("Amount (৳)", "৭,০০,০০০"); tap("Save"); waitFor("৳55,000 over budget")
        tap("Add cost"); tap("Save"); waitFor("Enter a name."); waitFor("Enter an amount.")
        type("What is it for?", "Cars"); type("Estimated cost (৳)", "20000.50"); tap("Transport"); tap("Save")
        until("cost saved") { data().costs.any { it.name == "Cars" && it.estimatedMinor == 20_000_50L && it.category == CostCategory.TRANSPORT } }
        waitFor("Change budget"); scrollList("Cars"); tap("Cars"); waitFor("No payments yet.")
        tap("Add payment"); tapTop("Save"); waitFor("Enter an amount.")
        type("Amount (৳)", "0"); tapTop("Save"); waitFor("Enter more than 0.")
        type("Amount (৳)", "25000"); tapTop("Save"); waitFor("You have paid more than the cost.")
        tap("Edit"); type("Actual cost, if known (৳)", "30000"); tap("Save"); waitFor("৳5,000")
        tap("Delete payment of ৳25,000"); confirm("Delete"); waitFor("No payments yet.")
        tap("Delete"); confirm("Delete"); waitFor("Add cost")
        assertEquals(5, data().costs.size)
    }

    @Test fun tasksAreAddedTickedEditedAndDeleted() {
        start(plan = sample())
        waitFor("Next tasks"); scrollList("Confirm the photographer"); tap("Confirm the photographer")
        until("ticked on Home") { data().tasks[0].done }
        tap("Tasks"); waitFor("2 of 5 done"); waitFor("This week")
        tap("Add task"); tap("Save"); waitFor("Enter a name.")
        type("What needs doing?", "Buy sweets"); tap("Save"); waitFor("Buy sweets"); waitFor("2 of 6 done")
        assertNull(data().tasks.last().dueDate)
        tap("Edit: Print invitation cards"); type("What needs doing?", "Print cards"); tap("Save"); waitFor("Print cards")
        assertEquals(LocalDate.now().plusDays(4), data().tasks[1].dueDate)
        tap("Edit: Print cards"); tapTop("Delete"); waitFor("Delete this task?"); confirm("Delete"); gone("Print cards")
        assertEquals(5, data().tasks.size)
    }

    @Test fun eventsAndFunctionsAreChangedAndDeleted() {
        start(plan = sample())
        tap("Rahim & Sara"); tap("Event details"); waitFor("City Hall")
        tap("Event name"); type("Name", "Our wedding"); tap("Save"); waitFor("Our wedding")
        tap("Add function"); type("Name", "Reception"); type("Venue (optional)", "Garden"); tap("Save"); waitFor("Reception")
        tap("Gaye holud"); waitFor("Edit function"); tap("Delete"); waitFor("Delete this function?"); confirm("Delete")
        waitFor("Event details"); gone("Gaye holud")
        assertEquals(listOf("Wedding", "Bou bhat", "Reception"), data().functions.map { it.name })
        tap("Back"); waitFor("Next tasks")
        tap("Our wedding"); tap("New event"); waitFor("Pay once, keep it")
        assertEquals("the free app keeps one event", 1, io { repo.getAll().size })
        tap("Back")
        io { app.container.settings.update { it.copy(pro = true) } }
        waitFor("Our wedding"); tap("Our wedding"); tap("New event"); waitFor("What are you planning?")
        tap("Birthday"); type("Name", "Mim turns five"); tap("Create event"); waitFor("Next tasks"); waitFor("Mim turns five")
        assertEquals(2, io { repo.getAll() }.size)
        tap("Mim turns five"); tap("Our wedding"); waitFor("Reception")
        repeat(2) {
            tap(if (it == 0) "Our wedding" else "Mim turns five"); tap("Event details"); tap("Delete this event"); confirm("Delete")
            waitFor(if (it == 0) "Birthday party" else "Create event")
        }
        // With nothing left there is no way back, only a new event or a backup file.
        assertEquals(0, io { repo.getAll() }.size)
        waitFor("Restore from a backup file"); gone("Close")
    }

    @Test fun settingsAndInformationScreens() {
        start(plan = sample())
        tap("Settings"); waitFor("Same as phone")
        tap("Theme"); tapTop("Dark"); until("dark") { io { app.container.settings.settings.first() }.theme == ThemeMode.DARK }
        tap("Currency"); tapTop("Indian Rupee (₹)"); until("currency") { data().plan.currency == "INR" }
        for ((row, content) in listOf(
            "Event and functions" to "Add function", "Back up and restore" to "Save backup file", "Help and support" to "Can a family sit at two tables?",
            "Privacy policy" to "What leaves the phone", "About" to "Open-source licences",
        )) {
            tap(row); waitFor(content); tap("Back"); waitFor("Appearance")
        }
        tap("About"); tap("Open-source licences"); tap("Anek Bangla (font)")
        compose.waitUntil(10_000) { compose.onAllNodes(androidx.compose.ui.test.hasText("SIL OPEN FONT LICENSE", substring = true)).fetchSemanticsNodes().isNotEmpty() }
    }

    @Test fun backupFileIsSavedAndRestored() {
        start(plan = sample())
        val before = data()
        val file = Uri.parse("content://files/backup.zip")
        val saved = java.io.ByteArrayOutputStream()
        shadowOf(app.contentResolver).registerOutputStream(file, saved)
        fun answer(uri: Uri?) = scenario!!.onActivity {
            val asked = shadowOf(it).nextStartedActivityForResult
            shadowOf(it).receiveResult(asked.intent, if (uri == null) 0 else -1, Intent().setData(uri))
        }
        tap("Settings"); tap("Back up and restore")
        tap("Save backup file"); answer(null) // closing the file picker is fine
        tap("Save backup file"); answer(file); waitFor("Backup saved")
        assertEquals(LocalDate.now(), io { app.container.settings.settings.first() }.lastBackup)
        io { repo.deleteHousehold(before.households[0].id) }
        shadowOf(app.contentResolver).registerInputStream(file, "not a backup".byteInputStream())
        tap("Choose a backup file"); answer(file); waitFor("Replace everything?"); tap("Replace")
        waitFor("This file can't be used"); tap("OK")
        assertEquals(9, data().households.size)
        shadowOf(app.contentResolver).registerInputStream(file, saved.toByteArray().inputStream())
        tap("Choose a backup file"); answer(file); tap("Replace")
        waitFor("Backup restored"); waitFor("33 confirmed, up to 47 could come")
        assertEquals(before.households.map { it.name }, data().households.map { it.name })
    }

    @Test @Config(qualifiers = "+bn") fun banglaPhoneShowsBangla() {
        start(plan = sample(bangla = true))
        waitFor("৩৩ জন নিশ্চিত, সর্বোচ্চ ৪৭ জন আসতে পারেন")
        tap("বাজেট"); waitFor("৳৩,০০,০০০")
        tap("অতিথি"); waitFor("৪৮ জন, ১০ পরিবার")
    }

    @Test @Config(sdk = [26]) fun languageIsRememberedOnOldPhones() {
        start(plan = sample())
        tap("Settings"); tap("Language"); tapTop("বাংলা")
        waitFor("চেহারা")
        scenario!!.close()
        start()
        waitFor("পরের কাজ")
        tap("সেটিংস"); tap("ভাষা"); tapTop("ফোনের ভাষা"); waitFor("Appearance")
    }

    @Test fun oldLinksAndDoubleTapsAreHarmless() {
        start(plan = sample())
        tap("Guests"); tap("Karim family"); waitFor("Replies")
        io { repo.deleteHousehold(data().households[0].id) } // it vanishes while open
        waitFor("Search by name or phone")
        back(); waitFor("Next tasks")
    }
}
