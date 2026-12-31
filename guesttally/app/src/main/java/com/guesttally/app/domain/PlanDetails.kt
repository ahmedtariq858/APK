package com.guesttally.app.domain

import java.time.LocalDate

/** [confirmed] said yes. [possible] adds everyone who has not replied yet. */
data class Headcount(val confirmed: Int, val possible: Int)

data class Unseated(val household: Household, val people: Int)

/** Everything in one plan, with the totals worked out from it so they can never be out of date. */
data class PlanDetails(
    val plan: Plan,
    val functions: List<EventFunction> = emptyList(),
    val households: List<Household> = emptyList(),
    val tables: List<SeatingTable> = emptyList(),
    val seatings: List<Seating> = emptyList(),
    val costs: List<Cost> = emptyList(),
    val tasks: List<Task> = emptyList(),
    val gifts: List<Gift> = emptyList(),
) {
    private val headcounts: Map<Long, Headcount> = run {
        val invitations = households.flatMap { it.invitations }.groupBy { it.functionId }
        functions.associate { function ->
            val all = invitations[function.id].orEmpty()
            function.id to Headcount(
                confirmed = all.filter { it.reply == Reply.COMING }.sumOf { it.expected },
                possible = all.sumOf { it.expected },
            )
        }
    }
    private val byTable = seatings.groupBy { it.tableId }
    private val byHousehold = seatings.groupBy { it.householdId to it.functionId }

    val totalExpected = costs.sumOf { it.expected }
    val totalPaid = costs.sumOf { it.paid }
    val totalOwed = costs.sumOf { it.owed }

    fun headcount(functionId: Long) = headcounts[functionId] ?: Headcount(0, 0)
    fun tablesFor(functionId: Long) = tables.filter { it.functionId == functionId }
    fun seatingsAt(tableId: Long) = byTable[tableId].orEmpty()
    fun peopleAt(tableId: Long) = seatingsAt(tableId).sumOf { it.people }
    fun seatingsOf(householdId: Long, functionId: Long) = byHousehold[householdId to functionId].orEmpty()

    fun unseated(functionId: Long): List<Unseated> = households.mapNotNull { household ->
        val expected = household.invitation(functionId)?.expected ?: return@mapNotNull null
        val left = expected - seatingsOf(household.id, functionId).sumOf { it.people }
        if (left > 0) Unseated(household, left) else null
    }

    /** The family's current name, or the name written down if it is no longer in the guest list. */
    fun giverOf(gift: Gift) = households.find { it.id == gift.householdId }?.name ?: gift.giver

    /** The next function with a date, today included. */
    fun nextFunction(today: LocalDate): EventFunction? =
        functions.filter { it.date != null && it.date >= today }.minByOrNull { it.date!! }

    fun openTasks(): List<Task> =
        tasks.filter { !it.done }.sortedWith(compareBy({ it.dueDate ?: LocalDate.MAX }, { it.id }))
}

data class GuestFilter(
    val query: String = "",
    val functionId: Long? = null,
    val reply: Reply? = null,
    val group: Group? = null,
) {
    fun apply(households: List<Household>): List<Household> {
        val words = searchable(query)
        return households.filter { h ->
            (words.isEmpty() || words in searchable(h.name) || words in searchable(h.phone)) &&
                (group == null || h.group == group) &&
                (functionId == null || h.invitation(functionId) != null) &&
                (reply == null || h.invitations.any { (functionId == null || it.functionId == functionId) && it.reply == reply })
        }
    }

    /** People in the filtered list: everyone, or those who could come to the chosen function. */
    fun people(households: List<Household>): Int =
        households.sumOf { if (functionId == null) it.size else it.invitation(functionId)?.expected ?: 0 }

    /** Ignores capitals, spaces and dashes, and treats ০১৭ and 017 as the same. */
    private fun searchable(text: String) =
        Numbers.toAscii(text).lowercase().filterNot { it.isWhitespace() || it == '-' }
}

enum class TaskGroup { OVERDUE, THIS_WEEK, LATER;
    companion object {
        fun of(task: Task, today: LocalDate): TaskGroup = when {
            task.dueDate == null -> LATER
            task.dueDate < today -> OVERDUE
            task.dueDate < today.plusDays(7) -> THIS_WEEK
            else -> LATER
        }
    }
}
