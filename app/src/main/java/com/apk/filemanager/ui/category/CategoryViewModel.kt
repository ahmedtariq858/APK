package com.apk.filemanager.ui.category

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.apk.filemanager.FileManagerApp
import com.apk.filemanager.data.Category
import com.apk.filemanager.data.FileItem
import com.apk.filemanager.data.SortBy
import com.apk.filemanager.data.sortedWith
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class CategoryState(
    val items: List<FileItem> = emptyList(),
    val loading: Boolean = true,
    val sortBy: SortBy = SortBy.DATE,
    val ascending: Boolean = false,
    val grid: Boolean = false,
    val filter: String = "",
) {
    val visible: List<FileItem>
        get() = if (filter.isBlank()) items else items.filter { it.name.contains(filter.trim(), ignoreCase = true) }
}

class CategoryViewModel(app: Application, val category: Category) : AndroidViewModel(app) {
    private val container = (app as FileManagerApp).container
    private val _state = MutableStateFlow(
        CategoryState(grid = category == Category.IMAGES || category == Category.VIDEOS)
    )
    val state: StateFlow<CategoryState> = _state.asStateFlow()

    private val _messages = Channel<String>(Channel.BUFFERED)
    val messages = _messages.receiveAsFlow()

    private var job: Job? = null
    private var raw: List<FileItem> = emptyList()

    fun refresh() {
        job?.cancel()
        job = viewModelScope.launch {
            raw = runCatching { container.mediaRepository.query(category) }.getOrDefault(emptyList())
            applySort()
        }
    }

    private fun applySort() = _state.update {
        it.copy(items = raw.sortedWith(it.sortBy, it.ascending, foldersFirst = true), loading = false)
    }

    fun setSort(by: SortBy, asc: Boolean) {
        _state.update { it.copy(sortBy = by, ascending = asc) }
        applySort()
    }

    fun toggleGrid() = _state.update { it.copy(grid = !it.grid) }
    fun setFilter(q: String) = _state.update { it.copy(filter = q) }

    fun delete(item: FileItem) = viewModelScope.launch {
        val msg = runCatching { container.fileRepository.delete(listOf(item.path)) }
            .fold({ "Deleted ${item.name}" }, { it.message ?: "Delete failed" })
        raw = raw.filterNot { it.path == item.path }
        applySort()
        _messages.send(msg)
    }

    fun copy(item: FileItem) {
        container.clipboard.set(listOf(item.path), cut = false)
        _messages.trySend("Copied. Open a folder and tap Paste.")
    }

    suspend fun folderStats(path: String) = container.fileRepository.folderStats(path)
}
