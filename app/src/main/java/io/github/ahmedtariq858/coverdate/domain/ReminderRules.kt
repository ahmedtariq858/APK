package io.github.ahmedtariq858.coverdate.domain

import java.time.LocalDate

/** One reminder row: remind [daysBefore] days before the item expires. */
data class Reminder(val daysBefore: Int, val notifiedFor: LocalDate? = null)

data class DueReminder(val item: Item, val daysBefore: Set<Int>)

object ReminderRules {
    val CHOICES = listOf(30, 7, 1, 0)

    /** A reminder missed while the phone was off is still shown up to this many days after expiry. */
    const val CATCH_UP_DAYS = 7L

    fun isDue(reminder: Reminder, expiry: LocalDate, today: LocalDate): Boolean =
        reminder.notifiedFor != expiry &&
            !today.isBefore(expiry.minusDays(reminder.daysBefore.toLong())) &&
            !today.isAfter(expiry.plusDays(CATCH_UP_DAYS))

    /**
     * Reminders to store when an item is saved. Ones whose day has already passed are marked
     * as done, so adding an item that ends in 5 days does not trigger the 30-day reminder.
     */
    fun onSave(chosen: Set<Int>, expiry: LocalDate, previous: List<Reminder>, today: LocalDate): List<Reminder> =
        chosen.map { days ->
            val done = previous.any { it.daysBefore == days && it.notifiedFor == expiry } ||
                expiry.minusDays(days.toLong()).isBefore(today)
            Reminder(days, if (done) expiry else null)
        }
}
