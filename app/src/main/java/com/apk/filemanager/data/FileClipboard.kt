package com.apk.filemanager.data

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

data class ClipContent(val paths: List<String>, val cut: Boolean)

/** App-wide clipboard so copy/cut survives navigating between folders and screens. */
class FileClipboard {
    private val _content = MutableStateFlow<ClipContent?>(null)
    val content: StateFlow<ClipContent?> = _content.asStateFlow()

    fun set(paths: List<String>, cut: Boolean) {
        _content.value = ClipContent(paths, cut)
    }

    fun clear() {
        _content.value = null
    }
}
