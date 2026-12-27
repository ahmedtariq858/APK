package io.github.ahmedtariq858.coverdate.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime
import java.util.Locale
import io.github.ahmedtariq858.coverdate.reminders.ReminderScheduler

private fun d(text: String) = LocalDate.parse(text)

class RulesTest {
    private val today = d("2026-12-27")
    private fun item(expiry: LocalDate, name: String = "Item", id: Long = 0) =
        Item(id = id, name = name, category = Category.OTHER, expiryDate = expiry)

    @Test fun `status changes at the documented limits`() {
        assertEquals(ItemStatus.EXPIRED, item(today.minusDays(1)).status(today))
        assertEquals(ItemStatus.SOON, item(today).status(today))
        assertEquals(ItemStatus.SOON, item(today.plusDays(30)).status(today))
        assertEquals(ItemStatus.ACTIVE, item(today.plusDays(31)).status(today))
    }

    @Test fun `last day is one day before the anniversary`() {
        assertEquals(d("2027-03-09"), ExpiryCalculator.lastDay(d("2026-03-10"), 12, DurationUnit.MONTHS))
        assertEquals(d("2028-03-09"), ExpiryCalculator.lastDay(d("2026-03-10"), 2, DurationUnit.YEARS))
    }

    @Test fun `short months and leap years`() {
        assertEquals(d("2026-02-27"), ExpiryCalculator.lastDay(d("2026-01-31"), 1, DurationUnit.MONTHS))
        assertEquals(d("2028-02-28"), ExpiryCalculator.lastDay(d("2028-01-31"), 1, DurationUnit.MONTHS))
        assertEquals(d("2029-02-27"), ExpiryCalculator.lastDay(d("2028-02-29"), 1, DurationUnit.YEARS))
    }

    @Test fun `time left wording limits`() {
        assertEquals(TimeLeft.ExpiredDaysAgo(1), TimeLeft.of(today.minusDays(1), today))
        assertEquals(TimeLeft.EndsToday, TimeLeft.of(today, today))
        assertEquals(TimeLeft.Days(59), TimeLeft.of(today.plusDays(59), today))
        assertEquals(TimeLeft.Months(2), TimeLeft.of(d("2027-02-28"), today))
        assertEquals(TimeLeft.Months(12), TimeLeft.of(d("2027-12-26"), today))
        assertEquals(TimeLeft.Months(23), TimeLeft.of(d("2028-12-25"), today))
        assertEquals(TimeLeft.Years(2), TimeLeft.of(d("2028-12-26"), today))
    }

    @Test fun `progress is limited to the cover period`() {
        val i = item(d("2026-12-31")).copy(startDate = d("2026-12-21"))
        assertEquals(0.6f, i.progress(today)!!, 0.001f)
        assertEquals(1f, i.progress(d("2030-01-01"))!!, 0f)
        assertNull(item(today).progress(today))
        assertNull(item(today).copy(startDate = today).progress(today))
    }

    @Test fun `price parsing`() {
        assertEquals(4999L, Money.parse("49.99", "USD"))
        assertEquals(4990L, Money.parse(" 49,9 ", "EUR"))
        assertEquals(500L, Money.parse("500", "JPY"))
        assertEquals(1234L, Money.parse("1.234", "KWD"))
        assertEquals(1200L, Money.parse("١٢", "USD"))
        listOf("", "abc", "-5", "1,099", "1.2.3", "500.5e3", "99999999999999999999").forEach {
            assertNull(it, Money.parse(it, "USD"))
        }
        assertNull(Money.parse("500.5", "JPY"))
    }

    @Test fun `price formatting`() {
        assertEquals("\$49.99", Money.format(4999, "USD", Locale.US))
        assertEquals("49.99", Money.toInput(4999, "USD"))
        assertEquals("500", Money.toInput(500, "JPY"))
        assertEquals("1.05", Money.toInput(105, "NOT-REAL"))
    }

    @Test fun `search looks in every text field and needs all words`() {
        val washer = item(today.plusDays(90), "Washing machine").copy(brand = "Lindholm", serialNumber = "WM-20931")
        val all = listOf(washer, item(today, "Passport").copy(notes = "blue folder"))
        fun find(q: String) = ItemFilter(q).apply(all, today).map { it.name }
        assertEquals(listOf("Washing machine"), find("lindHOLM wash"))
        assertEquals(listOf("Washing machine"), find("20931"))
        assertEquals(listOf("Passport"), find("folder"))
        assertEquals(emptyList<String>(), find("washing folder"))
        assertEquals(2, find("  ").size)
    }

    @Test fun `filter and sort`() {
        val all = listOf(
            item(today.plusDays(90), "banana", 1),
            item(today.minusDays(3), "Cherry", 2),
            item(today.plusDays(5), "Apple", 3).copy(category = Category.HOME),
        )
        assertEquals(listOf(2L, 3L, 1L), ItemFilter().apply(all, today).map { it.id })
        assertEquals(listOf(3L, 1L, 2L), ItemFilter(sort = SortOrder.NAME).apply(all, today).map { it.id })
        assertEquals(listOf(3L, 2L, 1L), ItemFilter(sort = SortOrder.NEWEST).apply(all, today).map { it.id })
        assertEquals(listOf(2L), ItemFilter(status = ItemStatus.EXPIRED).apply(all, today).map { it.id })
        assertEquals(listOf(3L), ItemFilter(category = Category.HOME).apply(all, today).map { it.id })
    }

    @Test fun `reminder is due from its day until a week after expiry`() {
        val expiry = d("2027-01-10")
        val r = Reminder(7)
        assertFalse(ReminderRules.isDue(r, expiry, d("2027-01-02")))
        assertTrue(ReminderRules.isDue(r, expiry, d("2027-01-03")))
        assertTrue("missed while the phone was off", ReminderRules.isDue(r, expiry, d("2027-01-05")))
        assertTrue(ReminderRules.isDue(r, expiry, d("2027-01-17")))
        assertFalse(ReminderRules.isDue(r, expiry, d("2027-01-18")))
        assertFalse("never twice", ReminderRules.isDue(Reminder(7, expiry), expiry, d("2027-01-03")))
        assertTrue("again after renewal", ReminderRules.isDue(Reminder(7, d("2026-01-10")), expiry, d("2027-01-03")))
    }

    @Test fun `saving skips reminders whose day has passed`() {
        val expiry = today.plusDays(5)
        val saved = ReminderRules.onSave(setOf(30, 7, 1), expiry, emptyList(), today).associate { it.daysBefore to it.notifiedFor }
        assertEquals(mapOf(30 to expiry, 7 to expiry, 1 to null), saved)
    }

    @Test fun `editing an item does not repeat a sent reminder`() {
        val expiry = today.plusDays(7)
        val again = ReminderRules.onSave(setOf(7), expiry, listOf(Reminder(7, expiry)), today)
        assertEquals(listOf(Reminder(7, expiry)), again)
    }

    @Test fun `next run keeps the chosen hour across daylight saving`() {
        val zone = ZoneId.of("Europe/London")
        fun next(hour: Int, time: String) = ReminderScheduler.nextRun(hour, ZonedDateTime.of(java.time.LocalDateTime.parse(time), zone)).toLocalDateTime().toString()
        assertEquals("2027-03-28T09:00", next(9, "2027-03-27T09:00"))
        assertEquals("2027-03-27T09:00", next(9, "2027-03-27T08:59"))
        assertEquals("2027-10-31T09:00", next(9, "2027-10-30T12:00"))
    }

    @Test fun appLockAllowsShortTimeAway() {
        var now = 0L
        val lock = AppLock { now }
        assertTrue("a fresh start is locked", lock.locked.value)
        lock.unlock()
        lock.onLeave()
        now += AppLock.GRACE_MILLIS - 1
        lock.onReturn()
        assertFalse(lock.locked.value)
        lock.onLeave()
        now += AppLock.GRACE_MILLIS
        lock.onReturn()
        assertTrue(lock.locked.value)
        lock.unlock()
        now += AppLock.GRACE_MILLIS
        lock.onReturn()
        assertFalse("staying in the app never locks it", lock.locked.value)
    }

    @Test fun renewalSuggestionIsNeverInThePast() {
        fun next(expiry: String, today: String) =
            Item(name = "A", category = Category.OTHER, expiryDate = d(expiry)).suggestedRenewal(d(today))
        assertEquals(d("2027-12-31"), next("2026-12-31", "2026-12-01"))
        assertEquals(d("2027-01-01"), next("2020-01-01", "2026-12-27"))
        assertEquals(d("2026-12-27"), next("2024-12-27", "2026-12-27"))
        assertEquals(d("2029-02-28"), next("2028-02-29", "2028-02-01"))
    }
}
