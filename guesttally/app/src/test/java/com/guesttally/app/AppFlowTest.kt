package com.guesttally.app

import android.content.Intent
import android.net.Uri
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.hasSetTextAction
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
class AppFlowTest : UiTestBase() {
    private fun back() = scenario!!.onActivity { it.onBackPressedDispatcher.onBackPressed() }

    @Test fun firstLaunchToFirstGuests() {
        start(onboarded = false)
        waitFor("Every function, one guest list")
        tap("Next"); waitFor("Know the numbers"); tap("Start planning")
        waitFor("What are you planning?")
        tap("Create event"); waitFor("Enter a name.")
        type("Name", "Rahim and Sara"); gone("Enter a name.")
        tap("Bou bhat")
        scenario!!.recreate()
        waitFor("Rahim and Sara")
        tap("Create event"); waitFor("Pick a date")
        assertEquals(listOf("Gaye holud", "Wedding"), data().functions.map { it.name })
        assertTrue(io { app.container.settings.settings.first() }.onboarded)
        tap("Guests"); tap("Add your first guests"); waitFor("Invite to")
        tap("Save"); waitFor("Enter a name.")
        repeat(2) { tap("Fewer: Adults") }
        waitFor("Add at least one person.")
        repeat(4) { tap("More: Adults") }
        tap("More: Children")
        type("Family or person", "Karim family")
        tap("Gaye holud")
        tap("Save and add another")
        until("first saved") { data().households.size == 1 }
        gone("Karim family")
        type("Family or person", "Nadia"); tap("Save")
        waitFor("Search by name or phone"); waitFor("Karim family"); waitFor("Nadia")
        assertEquals(listOf("Karim family" to 5, "Nadia" to 2), data().households.map { it.name to it.size })
        assertEquals("choices carry over", listOf(1, 1), data().households.map { it.invitations.size })
    }

    @Test fun repliesChangeTheHeadcount() {
        start(plan = sample())
        waitFor("24 confirmed, up to 35 could come"); waitFor("33 confirmed, up to 47 could come")
        tap("Guests"); tap("Karim family"); waitFor("Replies")
        tap("Call 01555-010101")
        assertEquals(Intent.ACTION_DIAL, shadowOf(app).nextStartedActivity.action)
        fun reply(f: Int) = data().let { d -> d.households.first().invitation(d.functions[f].id)!! }
        compose.onAllNodesWithText("Not coming")[1].performScrollTo().performClick()
        until("wedding declined") { reply(1).reply == Reply.DECLINED }
        assertEquals("their seats are free again", 0, data().let { d -> d.seatings.count { it.householdId == d.households[0].id } })
        tap("More: Children coming")
        until("one more child") { reply(0).expected == 6 }
        repeat(6) { tap("Fewer: Adults coming") }
        until("no adults") { reply(0).comingAdults == 0 }
        tap("Fewer: Children coming"); tap("Fewer: Children coming")
        waitFor("If nobody is coming, choose Not coming.")
        assertEquals(1, reply(0).expected)
        // A second tap on Invited takes it back.
        compose.onAllNodesWithText("Invited")[2].performScrollTo().performClick()
        until("invited taken back") { reply(2).reply == Reply.NOT_SENT }
        tap("Back"); tap("Home")
        waitFor("20 confirmed, up to 31 could come"); waitFor("27 confirmed, up to 41 could come")
    }

    @Test fun editingFamilySizeAsksAboutWaitingInvitations() {
        start(plan = sample())
        tap("Guests"); tap("Hasan family"); tap("Edit"); waitFor("Edit guests")
        tap("More: Adults"); tap("Close"); waitFor("Discard changes?"); tap("Keep editing")
        tap("Save"); waitFor("Update waiting invitations?")
        scenario!!.recreate()
        waitFor("Update waiting invitations?"); tap("Update")
        waitFor("Replies")
        until("only waiting ones changed") { data().households[2].invitations.sortedBy { it.functionId }.map { it.invited } == listOf(7, 6, 7) }
        tap("Delete"); waitFor("Delete these guests?"); confirm("Delete")
        waitFor("Search by name or phone")
        assertEquals(9, data().households.size)
    }

    @Test fun searchAndFilters() {
        start(plan = sample())
        waitFor("Next tasks"); tap("Guests")
        waitFor("48 people, 10 households")
        type("Search by name or phone", "০১৫৫৫")
        waitFor("6 people, 1 household")
        type("০১৫৫৫", "zzz"); waitFor("No matches"); tap("Clear filters")
        tap("Any reply"); tap("Not coming"); waitFor("2 people, 1 household"); waitFor("Farhana & Imran")
        scenario!!.recreate()
        waitFor("2 people, 1 household")
        tap("Home")
        tap("Bou bhat") // the card shows that function's guests
        waitFor("41 people, 8 households")
        tap("Any group"); tap("Work"); waitFor("8 people, 1 household")
        back(); waitFor("Next tasks")
    }

    @Test fun seatingIsPlacedSplitAndRemoved() {
        start(plan = sample())
        tap("Seating")
        waitFor("26 people still need a table")
        tap("Wedding"); waitFor("22 people still need a table"); waitFor("1 over the limit")
        scrollList("Office team"); tap("Place Office team"); waitFor("People to place")
        repeat(3) { tap("Fewer: People to place") }
        tapTop("Table 3")
        until("5 placed") { data().let { d -> d.peopleAt(d.tablesFor(d.functions[1].id)[2].id) } == 9 }
        waitFor("Placed. This table is 1 over its limit.")
        scrollList("17 people still need a table")
        tap("Add table"); waitFor("Seats at each"); tap("More: Seats at each"); tap("Add")
        until("table added") { data().tables.any { it.number == 4 && it.seats == 11 } }
        compose.onAllNodesWithText("Table 1")[0].performScrollTo().performClick()
        waitFor("Delete table"); tap("Remove Chowdhury family"); waitFor("This table is empty.")
        tap("Delete table"); waitFor("27 people still need a table")
        assertEquals(4, data().tables.size)
    }

    @Test fun typingFasterThanTheScreenRedrawsLosesNothing() {
        start(plan = sample())
        tap("Guests"); tap("Add guests"); tap("Save"); waitFor("Enter a name.")
        val field = compose.onNode(hasSetTextAction() and hasText("Family or person"))
        field.performClick()
        compose.mainClock.autoAdvance = false
        for (letter in "Abdul Karim and Nasreen Begum") field.performTextInput(letter.toString())
        compose.mainClock.autoAdvance = true
        tap("Save"); until("saved") { data().households.size == 11 }
        assertEquals("Abdul Karim and Nasreen Begum", data().households.last().name)
    }
}
