package com.guesttally.app.domain

import java.math.BigDecimal

/** Writes and reads numbers in English or Bangla digits, with lakh grouping where people expect it. */
object Numbers {
    /** ৳1,000,000,000 in hundredths. Far above any event, and safe to add up. */
    const val MAX_MINOR = 100_000_000_000L
    private val LAKH_CURRENCIES = setOf("BDT", "INR", "PKR", "NPR")
    private val SYMBOLS = mapOf(
        "BDT" to "৳", "INR" to "₹", "PKR" to "Rs ", "NPR" to "Rs ", "LKR" to "Rs ", "USD" to "$", "EUR" to "€",
        "GBP" to "£", "AED" to "AED ", "SAR" to "SAR ", "QAR" to "QAR ", "MYR" to "RM", "SGD" to "S$", "CAD" to "C$", "AUD" to "A$",
    )
    val CURRENCIES: List<String> = SYMBOLS.keys.toList()

    fun symbol(currency: String) = SYMBOLS[currency] ?: "$currency "

    fun toAscii(text: String): String =
        buildString(text.length) { text.forEach { append(if (it.isDigit()) '0' + it.digitToInt() else it) } }

    fun toBangla(text: String): String =
        buildString(text.length) { text.forEach { append(if (it in '0'..'9') '০' + (it - '0') else it) } }

    fun format(value: Long, bangla: Boolean, lakh: Boolean = bangla): String {
        val text = group(value.toString(), lakh)
        return if (bangla) toBangla(text) else text
    }

    fun money(minor: Long, currency: String, bangla: Boolean): String {
        val lakh = bangla || currency in LAKH_CURRENCIES
        val cents = (minor % 100).toInt()
        val text = group((minor / 100).toString(), lakh) + if (cents == 0) "" else "." + cents.toString().padStart(2, '0')
        return symbol(currency) + if (bangla) toBangla(text) else text
    }

    /** Plain number for an edit field, such as "1500" or "1500.50". */
    fun toInput(minor: Long?, bangla: Boolean): String {
        if (minor == null) return ""
        val text = BigDecimal(minor).movePointLeft(2).let { if (minor % 100 == 0L) it.setScale(0) else it }.toPlainString()
        return if (bangla) toBangla(text) else text
    }

    /**
     * Reads "1500", "1,50,000", "১৫০০" or "1500.50" into hundredths. Returns null when it is not
     * clearly an amount: "49,99" is refused rather than guessed.
     */
    fun parseMoney(text: String): Long? {
        val clean = toAscii(text).trim().removePrefix("৳").trim()
        val plain = Regex("[0-9]+(\\.[0-9]{1,2})?")
        val grouped = Regex("[0-9]{1,3}(,[0-9]{2,3})*,[0-9]{3}(\\.[0-9]{1,2})?")
        if (!plain.matches(clean) && !grouped.matches(clean)) return null
        val value = clean.replace(",", "").toBigDecimalOrNull()?.movePointRight(2) ?: return null
        return if (value <= BigDecimal(MAX_MINOR)) value.toLong() else null
    }

    private fun group(digits: String, lakh: Boolean): String {
        if (digits.length <= 3) return digits
        val head = digits.dropLast(3).reversed().chunked(if (lakh) 2 else 3).joinToString(",").reversed()
        return head + "," + digits.takeLast(3)
    }
}
