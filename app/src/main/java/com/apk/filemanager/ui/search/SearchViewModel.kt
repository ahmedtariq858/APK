package com.apk.filemanager.ui.search

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.apk.filemanager.FileManagerApp
import com.apk.filemanager.data.FileItem
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.FlowPreview
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.debounce
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.flatMapConcat
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class SearchState(
    val query: String = "",
    val results: List<FileItem> = emptyList(),
    val searching: Boolean = false,
)

class SearchViewModel(app: Application, private val root: String?) : AndroidViewModel(app) {
    private val container = (app as FileManagerApp).container
    val searchRoot: String = root ?: container.fileRepository.rootPath

    /** With no folder given, search every storage: internal, memory card and USB. */
    private val searchRoots: List<String> by lazy { if (root != null) listOf(root) else container.volumes().map { it.path } }

    private val query = MutableStateFlow("")
    private val _state = MutableStateFlow(SearchState())
    val state: StateFlow<SearchState> = _state.asStateFlow()

    init {
        @OptIn(FlowPreview::class, ExperimentalCoroutinesApi::class)
        viewModelScope.launch {
            query.debounce(300).collectLatest { q ->
                if (q.isBlank()) {
                    _state.update { it.copy(results = emptyList(), searching = false) }
                    return@collectLatest
                }
                _state.update { it.copy(results = emptyList(), searching = true) }
                val showHidden = container.settingsRepository.settings.first().showHidden
                val buffer = ArrayList<FileItem>()
                var lastPush = 0L
                val roots = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) { searchRoots }
                kotlinx.coroutines.flow.flowOf(*roots.toTypedArray())
                    .flatMapConcat { container.fileRepository.search(it, q, showHidden) }
                    .collect { item ->
                    buffer += item
                    val now = System.currentTimeMillis()
                    // Batch UI updates so huge result sets stay smooth.
                    if (now - lastPush > 120) {
                        lastPush = now
                        val snapshot = buffer.toList()
                        _state.update { it.copy(results = snapshot) }
                    }
                }
                _state.update { it.copy(results = buffer.toList(), searching = false) }
            }
        }
    }

    fun setQuery(q: String) {
        _state.update { it.copy(query = q) }
        query.value = q
    }
}
