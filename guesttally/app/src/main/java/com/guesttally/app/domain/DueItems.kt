package com.guesttally.app.domain

import java.time.LocalDate

/** A task to do, or a payment to make when [owedMinor] is set. */
data class DueItem(val planName: String, val currency: String, val title: String, val date: LocalDate, val owedMinor: Long? = null)

object DueItems {
    /**
     * What today's reminder should list: everything due today or tomorrow, plus anything that came due
     * since [last], in case the phone was off on those days.
     */
    fun find(plans: List<PlanDetails>, today: LocalDate, last: LocalDate?): List<DueItem> {
        val from = last?.plusDays(1)?.coerceAtMost(today) ?: today
        val days = from..today.plusDays(1)
        return plans.flatMap { details ->
            val plan = details.plan
            details.tasks.filter { !it.done && it.dueDate != null && it.dueDate in days }
                .map { DueItem(plan.name, plan.currency, it.title, it.dueDate!!) } +
                details.costs.filter { it.owed > 0 && it.dueDate != null && it.dueDate in days }
                    .map { DueItem(plan.name, plan.currency, it.name, it.dueDate!!, it.owed) }
        }.sortedBy { it.date }
    }
}
