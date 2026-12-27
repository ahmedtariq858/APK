package io.github.ahmedtariq858.coverdate.ui.home

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import io.github.ahmedtariq858.coverdate.domain.Category
import io.github.ahmedtariq858.coverdate.domain.Item
import io.github.ahmedtariq858.coverdate.domain.ItemFilter
import io.github.ahmedtariq858.coverdate.domain.ItemRepository
import io.github.ahmedtariq858.coverdate.domain.ItemStatus
import io.github.ahmedtariq858.coverdate.domain.SortOrder
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import java.time.LocalDate

data class HomeState(
    val loading: Boolean = true,
    val today: LocalDate = LocalDate.now(),
    val hasItems: Boolean = false,
    val next: Item? = null,
    val counts: Map<ItemStatus, Int> = emptyMap(),
    val filter: ItemFilter = ItemFilter(),
    val items: List<Item> = emptyList(),
)

class HomeViewModel(
    repository: ItemRepository,
    private val saved: SavedStateHandle,
    private val clock: () -> LocalDate = LocalDate::now,
) : ViewModel() {
    private val today = MutableStateFlow(clock())
    private val filter = MutableStateFlow(
        ItemFilter(
            query = saved["query"] ?: "",
            status = saved.get<String>("status")?.let(ItemStatus::valueOf),
            category = saved.get<String>("category")?.let(Category::valueOf),
            sort = saved.get<String>("sort")?.let(SortOrder::valueOf) ?: SortOrder.EXPIRY,
        ),
    )

    val state: StateFlow<HomeState> = combine(repository.observeAll(), today, filter) { items, today, filter ->
        HomeState(
            loading = false,
            today = today,
            hasItems = items.isNotEmpty(),
            next = items.filter { it.daysLeft(today) >= 0 }.minByOrNull { it.expiryDate },
            counts = items.groupingBy { it.status(today) }.eachCount(),
            filter = filter,
            items = filter.apply(items, today),
        )
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), HomeState())

    /** What the search box shows. Changes at once, so fast typing never loses letters. */
    var searchText by mutableStateOf(filter.value.query)
        private set

    /** Called when the screen returns to the front, in case midnight has passed. */
    fun refreshToday() {
        today.value = clock()
    }

    fun setQuery(query: String) = change { it.copy(query = query) }
    fun toggleStatus(status: ItemStatus) = change { it.copy(status = status.takeIf { s -> s != it.status }) }
    fun setCategory(category: Category?) = change { it.copy(category = category) }
    fun setSort(sort: SortOrder) = change { it.copy(sort = sort) }
    fun clearFilters() = change { ItemFilter(sort = it.sort) }

    private fun change(block: (ItemFilter) -> ItemFilter) {
        val new = block(filter.value)
        filter.value = new
        searchText = new.query
        saved["query"] = new.query
        saved["status"] = new.status?.name
        saved["category"] = new.category?.name
        saved["sort"] = new.sort.name
    }
}
