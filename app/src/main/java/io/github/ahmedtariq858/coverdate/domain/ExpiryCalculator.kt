package io.github.ahmedtariq858.coverdate.domain

import java.time.LocalDate

enum class DurationUnit { MONTHS, YEARS }

object ExpiryCalculator {
    const val MAX_LENGTH = 100

    /**
     * Last day of cover: 12 months from 10 March ends on 9 March of the next year.
     * Short months are handled by [LocalDate.plusMonths], so 31 January + 1 month becomes
     * 28 (or 29) February before the final day is taken away.
     */
    fun lastDay(start: LocalDate, length: Int, unit: DurationUnit): LocalDate {
        require(length in 1..MAX_LENGTH)
        val end = when (unit) {
            DurationUnit.MONTHS -> start.plusMonths(length.toLong())
            DurationUnit.YEARS -> start.plusYears(length.toLong())
        }
        return end.minusDays(1)
    }
}
