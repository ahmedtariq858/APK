package io.github.ahmedtariq858.coverdate.domain

import java.math.BigDecimal
import java.text.NumberFormat
import java.util.Currency
import java.util.Locale

object Money {
    private const val MAX_MINOR = 1_000_000_000_000L

    fun fractionDigits(currency: String): Int =
        runCatching { Currency.getInstance(currency).defaultFractionDigits }.getOrDefault(2).coerceAtLeast(0)

    /**
     * Reads a typed price such as "49.99" or "49,99" into minor units.
     * Returns null when it is not clearly a price. "1,099" is refused because it could mean
     * either one thousand and ninety-nine or 1.099.
     */
    fun parse(text: String, currency: String): Long? {
        val clean = text.trim().map { c -> if (c.isDigit()) '0' + c.digitToInt() else c }.joinToString("")
        if (!clean.matches(Regex("[0-9]+([.,][0-9]+)?"))) return null
        val value = clean.replace(',', '.').toBigDecimalOrNull() ?: return null
        val digits = fractionDigits(currency)
        if (value.scale() > digits) return null
        return value.movePointRight(digits).toLong().takeIf { value <= BigDecimal(MAX_MINOR).movePointLeft(digits) }
    }

    /** Plain number for the edit field, such as "49.99". */
    fun toInput(minor: Long, currency: String): String =
        BigDecimal(minor).movePointLeft(fractionDigits(currency)).toPlainString()

    /** Formatted for display, such as "$49.99". */
    fun format(minor: Long, currency: String, locale: Locale = Locale.getDefault()): String {
        val value = BigDecimal(minor).movePointLeft(fractionDigits(currency))
        return runCatching {
            NumberFormat.getCurrencyInstance(locale).apply {
                this.currency = Currency.getInstance(currency)
                minimumFractionDigits = fractionDigits(currency)
                maximumFractionDigits = fractionDigits(currency)
            }.format(value)
        }.getOrDefault("$currency ${value.toPlainString()}")
    }

    fun defaultCurrency(locale: Locale = Locale.getDefault()): String =
        runCatching { Currency.getInstance(locale)?.currencyCode }.getOrNull() ?: "USD"
}
