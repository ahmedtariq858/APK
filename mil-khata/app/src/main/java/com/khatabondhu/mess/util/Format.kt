package com.khatabondhu.mess.util

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import java.math.BigDecimal
import java.math.RoundingMode
import java.util.Calendar
import kotlin.math.abs

/**
 * Formatting helpers. Amounts are stored as Long "poisha" (1 taka = 100 poisha)
 * so that there are never floating-point rounding errors in the ledger.
 */
object Fmt {
    /** Snapshot state: Compose recomposes automatically when the user toggles it. */
    var bangla by mutableStateOf(true)

    private val bnMonths = arrayOf(
        "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
        "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"
    )
    private val enMonths = arrayOf(
        "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    )
    private val bnDays = arrayOf("রবি", "সোম", "মঙ্গল", "বুধ", "বৃহস্পতি", "শুক্র", "শনি")

    fun digits(s: String): String = if (!bangla) s else buildString(s.length) {
        for (c in s) append(if (c in '0'..'9') '০' + (c - '0') else c)
    }

    fun num(n: Long): String = digits(group(abs(n)).let { if (n < 0) "-$it" else it })
    fun num(n: Int): String = num(n.toLong())

    /** Indian/Bangladeshi digit grouping: 12,34,567 */
    private fun group(n: Long): String {
        val s = n.toString()
        if (s.length <= 3) return s
        val last3 = s.takeLast(3)
        var rest = s.dropLast(3)
        val parts = ArrayList<String>()
        while (rest.length > 2) {
            parts.add(0, rest.takeLast(2)); rest = rest.dropLast(2)
        }
        if (rest.isNotEmpty()) parts.add(0, rest)
        return parts.joinToString(",") + "," + last3
    }

    /** ৳ 1,250 or ৳ 1,250.50 – always positive; caller decides colour/label. */
    fun money(poisha: Long, withSymbol: Boolean = true): String {
        val a = abs(poisha)
        val taka = a / 100
        val p = a % 100
        val body = group(taka) + if (p != 0L) "." + p.toString().padStart(2, '0') else ""
        return (if (withSymbol) "৳ " else "") + digits(body)
    }

    /** Short money for chart labels: 1.2হা, 3.4লা */
    fun moneyShort(poisha: Long): String {
        val t = abs(poisha) / 100.0
        val txt = when {
            t >= 1_00_00_000 -> trim(t / 1_00_00_000) + if (bangla) " কো" else "Cr"
            t >= 1_00_000 -> trim(t / 1_00_000) + if (bangla) " লা" else "L"
            t >= 1_000 -> trim(t / 1_000) + if (bangla) " হা" else "K"
            else -> t.toLong().toString()
        }
        return digits(txt)
    }

    private fun trim(d: Double): String {
        val r = BigDecimal(d).setScale(1, RoundingMode.HALF_UP).stripTrailingZeros()
        return r.toPlainString()
    }

    /** Meals from half-units: 5 -> "২.৫", 4 -> "২" */
    fun meals(halves: Int): String = digits(if (halves % 2 == 0) (halves / 2).toString() else "${halves / 2}.5")

    /** Meal rate (poisha, fractional) -> "৳ ৫২.৩৭" */
    fun rate(poisha: Double): String {
        val r = BigDecimal(poisha / 100.0).setScale(2, RoundingMode.HALF_UP)
        val whole = r.toBigInteger().toLong()
        val frac = r.subtract(BigDecimal(whole)).movePointRight(2).toInt()
        return "৳ " + digits(group(whole) + "." + frac.toString().padStart(2, '0'))
    }

    fun date(ms: Long): String {
        val c = cal(ms)
        val m = if (bangla) bnMonths[c.get(Calendar.MONTH)] else enMonths[c.get(Calendar.MONTH)]
        return digits("${c.get(Calendar.DAY_OF_MONTH)} $m ${c.get(Calendar.YEAR)}")
    }

    fun dateShort(ms: Long): String {
        val c = cal(ms)
        val m = if (bangla) bnMonths[c.get(Calendar.MONTH)] else enMonths[c.get(Calendar.MONTH)]
        return digits("${c.get(Calendar.DAY_OF_MONTH)} $m")
    }

    fun monthYear(ms: Long): String {
        val c = cal(ms)
        val m = if (bangla) bnMonths[c.get(Calendar.MONTH)] else enMonths[c.get(Calendar.MONTH)]
        return digits("$m ${c.get(Calendar.YEAR)}")
    }

    private val bnDaysShort = arrayOf("রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি")
    private val enDaysShort = arrayOf("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat")

    fun weekday(ms: Long): String = bnDays[cal(ms).get(Calendar.DAY_OF_WEEK) - 1]
    fun weekdayShort(ms: Long): String =
        (if (bangla) bnDaysShort else enDaysShort)[cal(ms).get(Calendar.DAY_OF_WEEK) - 1]

    fun time(ms: Long): String {
        val c = cal(ms)
        val h = c.get(Calendar.HOUR_OF_DAY)
        val m = c.get(Calendar.MINUTE)
        val h12 = if (h % 12 == 0) 12 else h % 12
        val period = when (h) {
            in 4..5 -> "ভোর"
            in 6..11 -> "সকাল"
            in 12..14 -> "দুপুর"
            in 15..17 -> "বিকাল"
            in 18..19 -> "সন্ধ্যা"
            else -> "রাত"
        }
        return digits("$period $h12:${m.toString().padStart(2, '0')}")
    }

    /** আজ / গতকাল / 12 ডিসেম্বর */
    fun relativeDay(ms: Long, now: Long = System.currentTimeMillis()): String {
        val today = Dates.startOfDay(now)
        val d = Dates.startOfDay(ms)
        return when (d) {
            today -> "আজ"
            today - Dates.DAY -> "গতকাল"
            else -> if (cal(ms).get(Calendar.YEAR) == cal(now).get(Calendar.YEAR)) dateShort(ms) else date(ms)
        }
    }

    fun dateTime(ms: Long): String = relativeDay(ms) + ", " + time(ms)

    private fun cal(ms: Long) = Calendar.getInstance().apply { timeInMillis = ms }

    /** Parse user input ("১,২৫০.৫" or "1250.5") into poisha. Returns null if invalid. */
    fun parseAmount(input: String): Long? {
        val ascii = input.trim().map { c ->
            if (c in '০'..'৯') '0' + (c - '০') else c
        }.joinToString("").replace(",", "").replace("৳", "").trim()
        if (ascii.isEmpty()) return null
        return try {
            val bd = BigDecimal(ascii)
            if (bd.signum() <= 0) return null
            val p = bd.setScale(2, RoundingMode.HALF_UP).movePointRight(2).longValueExact()
            if (p > 99_999_999_999L) null else p
        } catch (e: Exception) {
            null
        }
    }

    /** Plain editable text for an amount (ASCII digits, no grouping) */
    fun amountForEdit(poisha: Long): String {
        val t = poisha / 100
        val p = poisha % 100
        return if (p == 0L) t.toString() else "$t.${p.toString().padStart(2, '0')}"
    }
}

object Dates {
    const val DAY = 24L * 60 * 60 * 1000

    fun startOfDay(ms: Long): Long = Calendar.getInstance().apply {
        timeInMillis = ms
        set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0)
        set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
    }.timeInMillis

    fun endOfDay(ms: Long): Long = startOfDay(ms) + DAY - 1

    fun addDays(ms: Long, days: Int): Long = Calendar.getInstance().apply {
        timeInMillis = ms; add(Calendar.DAY_OF_YEAR, days)
    }.timeInMillis

    fun startOfMonth(ms: Long): Long = Calendar.getInstance().apply {
        timeInMillis = startOfDay(ms); set(Calendar.DAY_OF_MONTH, 1)
    }.timeInMillis

    fun addMonths(ms: Long, months: Int): Long = Calendar.getInstance().apply {
        timeInMillis = ms; add(Calendar.MONTH, months)
    }.timeInMillis

    /** Keep the chosen calendar day but use the current clock time (so ordering inside a day is natural). */
    fun withCurrentTime(dayMs: Long, now: Long = System.currentTimeMillis()): Long =
        startOfDay(dayMs) + (now - startOfDay(now))
}
