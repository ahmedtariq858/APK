package com.apk.filemanager.ui.home

import android.app.Application
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import androidx.core.content.ContextCompat
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.apk.filemanager.FileManagerApp
import com.apk.filemanager.data.Category
import com.apk.filemanager.data.FileItem
import com.apk.filemanager.data.StorageVolumeInfo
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
    val volumes: List<StorageVolumeInfo> = emptyList(),
    /** Category breakdown per volume path. */
    val categorySizes: Map<String, Map<Category, Long>> = emptyMap(),
    val recent: List<FileItem> = emptyList(),
    val loaded: Boolean = false,
)

class HomeViewModel(app: Application) : AndroidViewModel(app) {
    private val container = (app as FileManagerApp).container

    private val _state = MutableStateFlow(HomeState())
    val state: StateFlow<HomeState> = _state.asStateFlow()

    val bookmarks: StateFlow<List<FileItem>> = container.settingsRepository.settings
        .map { s ->
            withContext(Dispatchers.IO) {
                s.bookmarks.map(::File).filter { it.exists() }.map { FileItem.from(it) }.sortedBy { it.name.lowercase() }
            }
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    /** Refresh as soon as a memory card or USB drive is inserted, removed or ejected. */
    private val mountReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) = refresh()
    }

    init {
        val filter = IntentFilter().apply {
            addAction(Intent.ACTION_MEDIA_MOUNTED)
            addAction(Intent.ACTION_MEDIA_UNMOUNTED)
            addAction(Intent.ACTION_MEDIA_REMOVED)
            addAction(Intent.ACTION_MEDIA_EJECT)
            addAction(Intent.ACTION_MEDIA_BAD_REMOVAL)
            addDataScheme("file")
        }
        ContextCompat.registerReceiver(app, mountReceiver, filter, ContextCompat.RECEIVER_EXPORTED)
    }

    override fun onCleared() {
        runCatching { getApplication<Application>().unregisterReceiver(mountReceiver) }
    }

    fun refresh() {
        viewModelScope.launch {
            val volumes = withContext(Dispatchers.IO) { container.volumes() }
            _state.update { it.copy(volumes = volumes) }
            val sizes = volumes.map { v ->
                async {
                    v.path to runCatching { container.mediaRepository.categorySizes(v.path) }.getOrDefault(emptyMap())
                }
            }
            val recent = async {
                runCatching { container.mediaRepository.query(Category.RECENT, limit = 15) }.getOrDefault(emptyList())
            }
            _state.update {
                it.copy(categorySizes = sizes.map { d -> d.await() }.toMap(), recent = recent.await(), loaded = true)
            }
        }
    }

    fun volumeLabelFor(path: String): String {
        val vols = _state.value.volumes
        val v = com.apk.filemanager.data.StorageVolumes.volumeFor(path, vols) ?: return path
        val rel = path.removePrefix(v.path).ifEmpty { "/" }
        return if (vols.size > 1) "${v.label}$rel" else rel
    }

    fun removeBookmark(path: String) = viewModelScope.launch { container.settingsRepository.toggleBookmark(path) }
}
