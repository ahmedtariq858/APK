package io.github.ahmedtariq858.coverdate.domain

import java.time.LocalDate
import java.time.temporal.ChronoUnit

/** Stored in the database by name, so never rename a value without a migration. */
enum class Category { ELECTRONICS, APPLIANCES, VEHICLE, INSURANCE, ID_TRAVEL, HOME, OTHER }

enum class ItemStatus { EXPIRED, SOON, ACTIVE }

/** One past renewal of an item. */
data class Renewal(val previousExpiry: LocalDate, val newExpiry: LocalDate, val renewedOn: LocalDate)

data class Item(
    val id: Long = 0,
    val name: String,
    val category: Category,
    val expiryDate: LocalDate,
    val startDate: LocalDate? = null,
    val brand: String = "",
    val shop: String = "",
    val serialNumber: String = "",
    val notes: String = "",
    /** Price in the currency's smallest unit, for example cents. */
    val priceMinor: Long? = null,
    val currency: String? = null,
    /** File names inside the app's private photo folder. */
    val photos: List<String> = emptyList(),
    /** How many days before the expiry date to remind the user. 0 means on the day. */
    val reminders: Set<Int> = emptySet(),
    /** Newest first. Changed only by renewing, never by editing. */
    val renewals: List<Renewal> = emptyList(),
) {
    fun daysLeft(today: LocalDate): Long = ChronoUnit.DAYS.between(today, expiryDate)

    /** An item is still valid on its expiry date. */
    fun status(today: LocalDate): ItemStatus {
        val days = daysLeft(today)
        return when {
            days < 0 -> ItemStatus.EXPIRED
            days <= SOON_DAYS -> ItemStatus.SOON
            else -> ItemStatus.ACTIVE
        }
    }

    /** How much of the cover period has passed, from 0 to 1, or null without a start date. */
    fun progress(today: LocalDate): Float? {
        val start = startDate ?: return null
        val total = ChronoUnit.DAYS.between(start, expiryDate)
        if (total <= 0) return null
        return (ChronoUnit.DAYS.between(start, today).toFloat() / total).coerceIn(0f, 1f)
    }

    /** The next yearly end date that has not already passed. Only a suggestion the user can change. */
    fun suggestedRenewal(today: LocalDate): LocalDate {
        val years = ChronoUnit.YEARS.between(expiryDate, today).coerceAtLeast(0)
        val first = expiryDate.plusYears(years.coerceAtLeast(1))
        return if (first.isBefore(today)) expiryDate.plusYears(years + 1) else first
    }

    companion object {
        const val SOON_DAYS = 30L
        const val MAX_NAME_LENGTH = 100
        const val MAX_PHOTOS = 5
    }
}

/** A friendly description of the time left. The UI turns it into words. */
sealed interface TimeLeft {
    data class ExpiredDaysAgo(val days: Int) : TimeLeft
    data object EndsToday : TimeLeft
    data class Days(val days: Int) : TimeLeft
    data class Months(val months: Int) : TimeLeft
    data class Years(val years: Int) : TimeLeft

    companion object {
        fun of(expiry: LocalDate, today: LocalDate): TimeLeft {
            val days = ChronoUnit.DAYS.between(today, expiry)
            // The expiry date itself still counts, so cover bought today for a year has 12 months left.
            val months = ChronoUnit.MONTHS.between(today, expiry.plusDays(1))
            return when {
                days < 0 -> ExpiredDaysAgo((-days).toInt())
                days == 0L -> EndsToday
                days < 60 -> Days(days.toInt())
                months < 24 -> Months(months.toInt())
                else -> Years((months / 12).toInt())
            }
        }
    }
}
