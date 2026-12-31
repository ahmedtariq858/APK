package com.guesttally.app.domain

import java.time.LocalDate
import kotlinx.serialization.Serializable

enum class Problem { NO_NAME, NO_PEOPLE, NO_FUNCTION, NO_ESTIMATE, BAD_ESTIMATE, BAD_ACTUAL }

/** What the user has typed so far in a form. It can be saved as text, so Android may close the app without losing it. */
sealed interface Draft {
    fun problems(): Set<Problem>
}

@Serializable
data class HouseholdDraft(
    val id: Long = 0,
    val name: String = "",
    val adults: Int = 2,
    val children: Int = 0,
    val group: Group = Group.FAMILY,
    val side: Side = Side.BOTH,
    val phone: String = "",
    val notes: String = "",
    val invitedTo: Set<Long> = emptySet(),
) : Draft {
    override fun problems() = buildSet {
        if (name.isBlank()) add(Problem.NO_NAME)
        if (adults + children < 1) add(Problem.NO_PEOPLE)
    }

    fun toHousehold() = Household(id, name.trim(), group, side, adults, children, phone.trim(), notes.trim())

    companion object {
        fun of(h: Household) = HouseholdDraft(
            h.id, h.name, h.adults, h.children, h.group, h.side, h.phone, h.notes, h.invitations.map { it.functionId }.toSet(),
        )
    }
}

@Serializable
data class CostDraft(
    val id: Long = 0,
    val name: String = "",
    val category: CostCategory = CostCategory.FOOD,
    val estimated: String = "",
    val actual: String = "",
    val dueDay: Long? = null,
) : Draft {
    override fun problems() = buildSet {
        if (name.isBlank()) add(Problem.NO_NAME)
        if (estimated.isBlank()) add(Problem.NO_ESTIMATE) else if (Numbers.parseMoney(estimated) == null) add(Problem.BAD_ESTIMATE)
        if (actual.isNotBlank() && Numbers.parseMoney(actual) == null) add(Problem.BAD_ACTUAL)
    }

    fun toCost() = Cost(
        id, name.trim(), category, requireNotNull(Numbers.parseMoney(estimated)), Numbers.parseMoney(actual),
        dueDay?.let(LocalDate::ofEpochDay),
    )
}

@Serializable
data class FunctionDraft(
    val id: Long = 0,
    val name: String = "",
    val day: Long? = null,
    val minute: Int? = null,
    val venue: String = "",
) : Draft {
    override fun problems() = if (name.isBlank()) setOf(Problem.NO_NAME) else emptySet()
    fun toFunction() = EventFunction(id, name.trim(), day?.let(LocalDate::ofEpochDay), minute, venue.trim())

    companion object {
        fun of(f: EventFunction) = FunctionDraft(f.id, f.name, f.date?.toEpochDay(), f.startMinute, f.venue)
    }
}

/** [chosen] and [days] follow the order of the template's functions. */
@Serializable
data class PlanDraft(
    val name: String = "",
    val type: PlanType = PlanType.WEDDING,
    val chosen: Set<Int> = setOf(0, 1, 2),
    val days: Map<Int, Long> = emptyMap(),
) : Draft {
    override fun problems() = buildSet {
        if (name.isBlank()) add(Problem.NO_NAME)
        if (chosen.isEmpty()) add(Problem.NO_FUNCTION)
    }

    /** [templates] are the function names shown for this type, already in the user's language. */
    fun toFunctions(templates: List<String>) = templates.withIndex().filter { it.index in chosen }
        .map { (i, name) -> EventFunction(name = name, date = days[i]?.let(LocalDate::ofEpochDay)) }
}
