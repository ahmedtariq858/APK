package com.apk.filemanager.util

import java.text.DateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.log10
import kotlin.math.pow

fun Long.formatSize(): String {
    if (this <= 0) return "0 B"
    val units = arrayOf("B", "KB", "MB", "GB", "TB")
    val group = (log10(this.toDouble()) / log10(1024.0)).toInt().coerceIn(0, units.lastIndex)
    val value = this / 1024.0.pow(group)
    return if (group == 0) "$this B" else String.format(Locale.getDefault(), "%.1f %s", value, units[group])
}

private val dateFormat: DateFormat = DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT)
private val shortDateFormat: DateFormat = DateFormat.getDateInstance(DateFormat.MEDIUM)

fun Long.formatDateTime(): String = dateFormat.format(Date(this))
fun Long.formatDate(): String = shortDateFormat.format(Date(this))

fun Int.itemsLabel(): String = if (this == 1) "1 item" else "$this items"
