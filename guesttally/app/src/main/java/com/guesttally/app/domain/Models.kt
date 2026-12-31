package com.guesttally.app.domain

import java.time.LocalDate

const val MAX_NAME = 100
const val MAX_NOTES = 500
const val MAX_PEOPLE = 999
const val MAX_SEATS = 50

enum class PlanType { WEDDING, BIRTHDAY, OTHER }
enum class Reply { NOT_SENT, INVITED, COMING, DECLINED }
enum class Group { FAMILY, FRIENDS, NEIGHBOURS, WORK, OTHER }
enum class Side { BRIDE, GROOM, BOTH }
enum class CostCategory { VENUE, FOOD, CLOTHING, DECORATION, PHOTOGRAPHY, TRANSPORT, GIFTS, OTHER }

/** The whole occasion, such as a wedding. Money is in hundredths: 1999 means 19.99. */
data class Plan(
    val id: Long = 0,
    val name: String,
    val type: PlanType,
    val currency: String,
    val budgetMinor: Long? = null,
    val createdAt: Long = 0,
)

/** One gathering inside a plan, such as holud or bou bhat. */
data class EventFunction(
    val id: Long = 0,
    val name: String,
    val date: LocalDate? = null,
    /** Minutes after midnight. */
    val startMinute: Int? = null,
    val venue: String = "",
    val position: Int = 0,
)

/** One household's invitation to one function. */
data class Invitation(
    val functionId: Long,
    val adults: Int,
    val children: Int,
    val reply: Reply = Reply.NOT_SENT,
    val comingAdults: Int = 0,
    val comingChildren: Int = 0,
) {
    val invited get() = adults + children

    /** The most people who could still turn up. This is also how many seats they may use. */
    val expected
        get() = when (reply) {
            Reply.COMING -> comingAdults + comingChildren
            Reply.DECLINED -> 0
            else -> invited
        }
    val isWaiting get() = reply == Reply.NOT_SENT || reply == Reply.INVITED
}

/** One invited family or person. Children are only ever a number. */
data class Household(
    val id: Long = 0,
    val name: String,
    val group: Group = Group.FAMILY,
    val side: Side = Side.BOTH,
    val adults: Int,
    val children: Int = 0,
    val phone: String = "",
    val notes: String = "",
    val invitations: List<Invitation> = emptyList(),
) {
    val size get() = adults + children
    fun invitation(functionId: Long) = invitations.find { it.functionId == functionId }
}

data class SeatingTable(val id: Long = 0, val functionId: Long, val number: Int, val seats: Int)

data class Seating(val tableId: Long, val householdId: Long, val functionId: Long, val people: Int)

data class Payment(val id: Long = 0, val amountMinor: Long, val paidOn: LocalDate)

data class Cost(
    val id: Long = 0,
    val name: String,
    val category: CostCategory,
    val estimatedMinor: Long,
    val actualMinor: Long? = null,
    val dueDate: LocalDate? = null,
    val payments: List<Payment> = emptyList(),
) {
    val expected get() = actualMinor ?: estimatedMinor
    val paid get() = payments.sumOf { it.amountMinor }
    val owed get() = (expected - paid).coerceAtLeast(0)
    val overpaid get() = paid > expected
}

/** Something a guest gave. [householdId] is null when the giver is not in the guest list. */
data class Gift(
    val id: Long = 0,
    val householdId: Long? = null,
    val giver: String,
    val what: String = "",
    val amountMinor: Long? = null,
    val thanked: Boolean = false,
)

data class Task(
    val id: Long = 0,
    val title: String,
    val dueDate: LocalDate? = null,
    val done: Boolean = false,
)
