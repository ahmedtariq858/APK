package com.guesttally.app

import com.guesttally.app.domain.*
import java.time.LocalDate
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DomainTest {
    private val today = LocalDate.of(2027, 1, 10)

    @Test fun readsAmountsInBothScriptsAndRefusesUnclearOnes() {
        for ((text, minor) in listOf(
            "1500" to 150_000L, "১৫০০" to 150_000L, "1,50,000" to 15_000_000L, "150,000.5" to 15_000_050L, "৳ ৩,০০,০০০" to 30_000_000L,
            "0" to 0L, "12.05" to 1205L, " 7 " to 700L, "1000000000" to Numbers.MAX_MINOR,
        )) assertEquals(text, minor, Numbers.parseMoney(text))
        for (text in listOf("", "abc", "-5", "49,99", "1.234", "1..2", "1e5", "1000000001", "99999999999999999999", ".5", "5.")) {
            assertNull(text, Numbers.parseMoney(text))
        }
    }

    @Test fun writesMoneyTheLocalWay() {
        assertEquals("৳3,10,000", Numbers.money(31_000_000, "BDT", false))
        assertEquals("৳৩,১০,০০০", Numbers.money(31_000_000, "BDT", true))
        assertEquals("$310,000.05", Numbers.money(31_000_005, "USD", false))
        assertEquals("৳0", Numbers.money(0, "BDT", false))
        assertEquals("৳1,00,00,00,000", Numbers.money(Numbers.MAX_MINOR, "BDT", false))
        for (minor in listOf(0L, 5L, 100L, 123_456L, Numbers.MAX_MINOR)) for (bangla in listOf(true, false)) {
            assertEquals(minor, Numbers.parseMoney(Numbers.toInput(minor, bangla)))
        }
    }

    private fun household(id: Long, vararg invitations: Invitation, name: String = "H$id", group: Group = Group.FAMILY, phone: String = "") =
        Household(id, name, group, adults = 2, children = 1, phone = phone, invitations = invitations.toList())

    private fun details(vararg households: Household) = PlanDetails(
        Plan(1, "P", PlanType.WEDDING, "BDT"), listOf(EventFunction(1, "Holud"), EventFunction(2, "Wedding")), households.toList(),
    )

    @Test fun headcountsFollowTheRules() {
        val d = details(
            household(1, Invitation(1, 4, 2, Reply.COMING, 5, 3)), // brings two more than invited
            household(2, Invitation(1, 2, 0, Reply.INVITED)),
            household(3, Invitation(1, 1, 1, Reply.NOT_SENT)),
            household(4, Invitation(1, 9, 9, Reply.DECLINED)),
            household(5, Invitation(2, 3, 0, Reply.COMING, 3, 0)),
        )
        assertEquals(Headcount(8, 12), d.headcount(1))
        assertEquals(Headcount(3, 3), d.headcount(2))
        assertEquals(Headcount(0, 0), d.headcount(99))
        assertEquals(listOf(1L to 8, 2L to 2, 3L to 2), d.unseated(1).map { it.household.id to it.people })
    }

    @Test fun costsAddUp() {
        val cost = Cost(1, "Food", CostCategory.FOOD, 300_00, 310_00, payments = listOf(Payment(1, 200_00, today)))
        assertEquals(110_00, cost.owed)
        assertEquals(0, cost.copy(actualMinor = 150_00).owed)
        assertTrue(cost.copy(actualMinor = 150_00).overpaid)
        assertEquals(0, cost.copy(actualMinor = 0, payments = emptyList()).owed)
    }

    @Test fun filterFindsBanglaDigitsAndIgnoresCase() {
        val all = listOf(
            household(1, Invitation(1, 2, 1, Reply.COMING, 2, 0), name = "Karim Family", phone = "01555-010101"),
            household(2, Invitation(2, 1, 0, Reply.INVITED), name = "নাদিয়া ইসলাম", group = Group.FRIENDS),
        )
        fun ids(filter: GuestFilter) = filter.apply(all).map { it.id }
        assertEquals(listOf(1L), ids(GuestFilter("karim f")))
        assertEquals(listOf(1L), ids(GuestFilter("০১৫৫৫০১")))
        assertEquals(listOf(2L), ids(GuestFilter("নাদিয়া")))
        assertEquals(listOf(2L), ids(GuestFilter(group = Group.FRIENDS)))
        assertEquals(listOf(1L), ids(GuestFilter(functionId = 1, reply = Reply.COMING)))
        assertEquals(emptyList<Long>(), ids(GuestFilter(functionId = 1, reply = Reply.INVITED)))
        assertEquals(2, GuestFilter(functionId = 1).people(all))
        assertEquals(6, GuestFilter().people(all))
    }

    @Test fun tasksFallIntoTheRightWeek() {
        fun group(days: Long?) = TaskGroup.of(Task(1, "T", days?.let(today::plusDays)), today)
        assertEquals(TaskGroup.OVERDUE, group(-1))
        assertEquals(TaskGroup.THIS_WEEK, group(0))
        assertEquals(TaskGroup.THIS_WEEK, group(6))
        assertEquals(TaskGroup.LATER, group(7))
        assertEquals(TaskGroup.LATER, group(null))
    }

    @Test fun nextFunctionSkipsPastOnes() {
        val d = details().copy(functions = listOf(EventFunction(1, "a", today.minusDays(1)), EventFunction(2, "b", today.plusDays(3)), EventFunction(3, "c", today)))
        assertEquals(3L, d.nextFunction(today)?.id)
        assertNull(details().nextFunction(today))
    }

    @Test fun formsPointOutMistakes() {
        assertEquals(setOf(Problem.NO_NAME, Problem.NO_PEOPLE), HouseholdDraft(name = "  ", adults = 0).problems())
        assertEquals(setOf(Problem.NO_NAME, Problem.NO_ESTIMATE), CostDraft().problems())
        assertEquals(setOf(Problem.BAD_ESTIMATE, Problem.BAD_ACTUAL), CostDraft(name = "x", estimated = "-1", actual = "abc").problems())
        assertEquals(setOf(Problem.NO_NAME, Problem.NO_FUNCTION), PlanDraft(chosen = emptySet()).problems())
        val draft = HouseholdDraft(3, "করিম", 2, 1, Group.WORK, Side.GROOM, "01", "n", setOf(1, 2))
        assertEquals(draft, Json.decodeFromString(HouseholdDraft.serializer(), Json.encodeToString(HouseholdDraft.serializer(), draft)))
        val plan = PlanDraft("P", chosen = setOf(0, 2), days = mapOf(2 to today.toEpochDay(), 1 to 5L))
        assertEquals(listOf("a" to null, "c" to today), plan.toFunctions(listOf("a", "b", "c")).map { it.name to it.date })
    }
}
