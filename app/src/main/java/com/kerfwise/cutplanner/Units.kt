package com.kerfwise.cutplanner

import java.math.BigDecimal
import java.math.RoundingMode

/**
 * Lengths are whole numbers of 1/640 mm. That represents both 0.1 mm (64) and
 * 1/64 inch (254) exactly, so layouts never suffer from rounding drift.
 */
const val PER_MM = 640L
const val PER_INCH = 16256L

enum class LengthUnit(val label: String, val perUnit: Long) {
    MM("mm", PER_MM), CM("cm", PER_MM * 10), INCH("in", PER_INCH);

    /** Returns null when the text is not a length. Accepts 600, 60,5, 23 1/2, 3/4 and 8' 4 1/2". */
    fun parse(input: String): Long? {
        var s = input.trim().lowercase().removeSuffix("mm").removeSuffix("cm").removeSuffix("in")
            .removeSuffix("\"").trim().replace(',', '.')
        if (s.isEmpty()) return null
        var feet = BigDecimal.ZERO
        if (this == INCH && '\'' in s) {
            feet = decimal(s.substringBefore('\'').trim()) ?: return null
            s = s.substringAfter('\'').trim().trimStart('-').trim()
            if (s.isEmpty()) return toUnits(feet * BigDecimal(12))
        }
        val m = Regex("""(?:(\d{1,6})[ -]+)?(\d{1,6})\s*/\s*(\d{1,6})""").matchEntire(s)
        val value = if (m != null) {
            val den = m.groupValues[3].toLong()
            if (den == 0L) return null
            val whole = m.groupValues[1].ifEmpty { "0" }.toLong()
            BigDecimal(whole * den + m.groupValues[2].toLong()).divide(BigDecimal(den), 12, RoundingMode.HALF_UP)
        } else decimal(s) ?: return null
        return toUnits(value + feet * BigDecimal(12))
    }

    private fun decimal(s: String) =
        if (Regex("""\d{1,6}(\.\d{0,6})?|\.\d{1,6}""").matches(s)) BigDecimal(s) else null

    private fun toUnits(v: BigDecimal) =
        (v * BigDecimal(perUnit)).setScale(0, RoundingMode.HALF_UP).toLong()

    fun format(v: Long): String = if (this == INCH) {
        val sixtyFourths = (v + 127) / 254
        val whole = sixtyFourths / 64
        var n = sixtyFourths % 64
        var d = 64L
        while (n != 0L && n % 2 == 0L) { n /= 2; d /= 2 }
        when {
            n == 0L -> "$whole"
            whole == 0L -> "$n/$d"
            else -> "$whole $n/$d"
        }
    } else BigDecimal(v).divide(BigDecimal(perUnit), if (this == MM) 1 else 2, RoundingMode.HALF_UP)
        .stripTrailingZeros().toPlainString()
}
