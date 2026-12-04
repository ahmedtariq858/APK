package com.apk.filemanager.ui.home

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.apk.filemanager.FileManagerApp
import com.apk.filemanager.data.Category
import com.apk.filemanager.data.FileItem
import com.apk.filemanager.data.StorageInfo
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

data class HomeState(
    val storage: StorageInfo? = null,
    val categorySizes: Map<Category, Long> = emptyMap(),
    val recent: List<FileItem> = emptyList(),
    val loaded: Boolean = false,
)

class HomeViewModel(app: Application) : AndroidViewModel(app) {
    private val container = (app as FileManagerApp).container

    private val _state = MutableStateFlow(HomeState())
    val state: StateFlow<HomeState> = _state.asStateFlow()

    val rootPath: String = container.fileRepository.rootPath

    val bookmarks: StateFlow<List<FileItem>> = container.settingsRepository.settings
        .map { s ->
            withContext(Dispatchers.IO) {
                s.bookmarks.map(::File).filter { it.exists() }.map { FileItem.from(it) }.sortedBy { it.name.lowercase() }
            }
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    fun refresh() {
        viewModelScope.launch {
            val storage = withContext(Dispatchers.IO) { container.fileRepository.storageInfo() }
            _state.update { it.copy(storage = storage) }
            val sizes = async { runCatching { container.mediaRepository.categorySizes() }.getOrDefault(emptyMap()) }
            val recent = async {
                runCatching { container.mediaRepository.query(Category.RECENT, limit = 15) }.getOrDefault(emptyList())
            }
            _state.update { it.copy(categorySizes = sizes.await(), recent = recent.await(), loaded = true) }
        }
    }

    fun removeBookmark(path: String) = viewModelScope.launch { container.settingsRepository.toggleBookmark(path) }
}
