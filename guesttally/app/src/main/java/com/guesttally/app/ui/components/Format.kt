package com.guesttally.app.ui.components

import android.content.Context
import android.text.format.DateFormat
import androidx.annotation.StringRes
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import com.guesttally.app.R
import com.guesttally.app.domain.CostCategory
import com.guesttally.app.domain.Group
import com.guesttally.app.domain.Numbers
import com.guesttally.app.domain.Reply
import com.guesttally.app.domain.Side
import com.guesttally.app.domain.ThemeMode
import java.time.LocalDate
import java.time.LocalTime
import java.time.format.DateTimeFormatter
import java.util.Locale

/** Writes numbers, money, dates and times the way the app's current language does. */
class Formatter(val locale: Locale, private val hours24: Boolean) {
    val bangla = locale.language == "bn"

    fun number(value: Int) = Numbers.format(value.toLong(), bangla)
    fun money(minor: Long, currency: String) = Numbers.money(minor, currency, bangla)
    fun input(minor: Long?) = Numbers.toInput(minor, bangla)

    fun shortDate(date: LocalDate) = date(date, if (date.year == LocalDate.now().year) "dMMM" else "dMMMyyyy")
    fun dayDate(date: LocalDate) = date(date, "EEEdMMM")
    fun fullDate(date: LocalDate) = date(date, "dMMMyyyy")

    private fun date(date: LocalDate, parts: String) =
        digits(DateTimeFormatter.ofPattern(DateFormat.getBestDateTimePattern(locale, parts), locale).format(date))

    fun time(minuteOfDay: Int): String {
        val time = LocalTime.of(minuteOfDay / 60, minuteOfDay % 60)
        if (hours24) return digits("%02d:%02d".format(Locale.ROOT, time.hour, time.minute))
        val clock = "%d:%02d".format(Locale.ROOT, if (time.hour % 12 == 0) 12 else time.hour % 12, time.minute)
        // Bangla says which part of the day it is instead of AM or PM.
        return if (bangla) partOfDay(time.hour) + " " + digits(clock) else clock + if (time.hour < 12) " am" else " pm"
    }

    private fun partOfDay(hour: Int) = when (hour) {
        in 4..5 -> "ভোর"
        in 6..11 -> "সকাল"
        in 12..14 -> "দুপুর"
        in 15..17 -> "বিকাল"
        in 18..19 -> "সন্ধ্যা"
        else -> "রাত"
    }

    private fun digits(text: String) = if (bangla) Numbers.toBangla(text) else text

    companion object {
        fun of(context: Context) =
            Formatter(localeFor(context), DateFormat.is24HourFormat(context))

        /** Follows the language of the text on screen, which is English when the phone uses neither of the app's languages. */
        private fun localeFor(context: Context): Locale {
            val phone = context.resources.configuration.locales[0]
            return when {
                context.getString(R.string.language_code) == "bn" -> Locale.forLanguageTag("bn-BD")
                phone.language == "en" && phone.country.isNotEmpty() -> phone
                else -> Locale.UK
            }
        }
    }
}

@Composable
fun rememberFormatter(): Formatter {
    val context = LocalContext.current
    return remember(context, LocalConfiguration.current) { Formatter.of(context) }
}

@get:StringRes
val Reply.label
    get() = when (this) {
        Reply.NOT_SENT -> R.string.reply_not_sent
        Reply.INVITED -> R.string.reply_waiting
        Reply.COMING -> R.string.reply_coming
        Reply.DECLINED -> R.string.reply_declined
    }
val Reply.icon
    get() = when (this) {
        Reply.NOT_SENT -> R.drawable.ic_mail
        Reply.INVITED -> R.drawable.ic_wait
        Reply.COMING -> R.drawable.ic_check
        Reply.DECLINED -> R.drawable.ic_close
    }

@get:StringRes
val Group.label
    get() = when (this) {
        Group.FAMILY -> R.string.group_family
        Group.FRIENDS -> R.string.group_friends
        Group.NEIGHBOURS -> R.string.group_neighbours
        Group.WORK -> R.string.group_work
        Group.OTHER -> R.string.other
    }

@get:StringRes
val Side.label
    get() = when (this) {
        Side.BRIDE -> R.string.side_bride
        Side.GROOM -> R.string.side_groom
        Side.BOTH -> R.string.side_both
    }

@get:StringRes
val CostCategory.label
    get() = when (this) {
        CostCategory.VENUE -> R.string.cost_venue
        CostCategory.FOOD -> R.string.cost_food
        CostCategory.CLOTHING -> R.string.cost_clothing
        CostCategory.DECORATION -> R.string.cost_decoration
        CostCategory.PHOTOGRAPHY -> R.string.cost_photography
        CostCategory.TRANSPORT -> R.string.cost_transport
        CostCategory.GIFTS -> R.string.cost_gifts
        CostCategory.OTHER -> R.string.other
    }

@get:StringRes
val ThemeMode.label
    get() = when (this) {
        ThemeMode.SYSTEM -> R.string.theme_system
        ThemeMode.LIGHT -> R.string.theme_light
        ThemeMode.DARK -> R.string.theme_dark
    }
