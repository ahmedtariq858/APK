package io.github.ahmedtariq858.coverdate.ui.components

import android.content.res.Resources
import androidx.annotation.StringRes
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalResources
import io.github.ahmedtariq858.coverdate.R
import io.github.ahmedtariq858.coverdate.domain.Category
import io.github.ahmedtariq858.coverdate.domain.TimeLeft
import java.time.LocalDate
import java.time.LocalTime
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle

fun formatDate(date: LocalDate): String = DateTimeFormatter.ofLocalizedDate(FormatStyle.MEDIUM).format(date)

fun formatHour(hour: Int): String = DateTimeFormatter.ofLocalizedTime(FormatStyle.SHORT).format(LocalTime.of(hour, 0))

fun TimeLeft.text(res: Resources): String = when (this) {
    is TimeLeft.ExpiredDaysAgo -> res.getQuantityString(R.plurals.expired_days_ago, days, days)
    TimeLeft.EndsToday -> res.getString(R.string.ends_today)
    is TimeLeft.Days -> res.getQuantityString(R.plurals.days_left, days, days)
    is TimeLeft.Months -> res.getQuantityString(R.plurals.months_left, months, months)
    is TimeLeft.Years -> res.getQuantityString(R.plurals.years_left, years, years)
}

@Composable
fun timeLeftText(expiry: LocalDate, today: LocalDate): String = TimeLeft.of(expiry, today).text(LocalResources.current)

@get:StringRes
val Category.label: Int
    get() = when (this) {
        Category.ELECTRONICS -> R.string.category_electronics
        Category.APPLIANCES -> R.string.category_appliances
        Category.VEHICLE -> R.string.category_vehicle
        Category.INSURANCE -> R.string.category_insurance
        Category.ID_TRAVEL -> R.string.category_id_travel
        Category.HOME -> R.string.category_home
        Category.OTHER -> R.string.category_other
    }

@StringRes
fun reminderLabel(daysBefore: Int): Int = when (daysBefore) {
    30 -> R.string.remind_30
    7 -> R.string.remind_7
    1 -> R.string.remind_1
    else -> R.string.remind_0
}
