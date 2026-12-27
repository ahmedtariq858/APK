package io.github.ahmedtariq858.coverdate.domain

import java.time.LocalDate

enum class SortOrder { EXPIRY, NAME, NEWEST }

data class ItemFilter(
    val query: String = "",
    val status: ItemStatus? = null,
    val category: Category? = null,
    val sort: SortOrder = SortOrder.EXPIRY,
) {
    fun apply(items: List<Item>, today: LocalDate): List<Item> {
        val words = query.trim().lowercase().split(Regex("\\s+")).filter { it.isNotEmpty() }
        val matches = items.filter { item ->
            val text = listOf(item.name, item.brand, item.shop, item.serialNumber, item.notes)
                .joinToString("\n").lowercase()
            (status == null || item.status(today) == status) &&
                (category == null || item.category == category) &&
                words.all { it in text }
        }
        return when (sort) {
            SortOrder.EXPIRY -> matches.sortedWith(compareBy({ it.expiryDate }, { it.id }))
            SortOrder.NAME -> matches.sortedWith(compareBy(String.CASE_INSENSITIVE_ORDER) { it.name })
            SortOrder.NEWEST -> matches.sortedByDescending { it.id }
        }
    }
}
