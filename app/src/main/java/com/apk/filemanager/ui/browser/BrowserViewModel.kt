package com.apk.filemanager.ui.browser

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.apk.filemanager.FileManagerApp
import com.apk.filemanager.data.AppSettings
import com.apk.filemanager.data.ClipContent
import com.apk.filemanager.data.FileItem
import com.apk.filemanager.data.FileRepository
import com.apk.filemanager.data.OperationProgress
import com.apk.filemanager.data.SortBy
import com.apk.filemanager.data.StorageVolumeInfo
import com.apk.filemanager.data.sortedWith
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.conflate
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.io.File

/** Items of one folder. Kept together with its path so the UI animates between folders. */
data class Listing(val path: String, val items: List<FileItem>, val error: String? = null)

data class BrowserState(
    val listing: Listing? = null,
    val loading: Boolean = true,
    val selected: Set<String> = emptySet(),
    val settings: AppSettings = AppSettings(),
    val clip: ClipContent? = null,
    val progress: OperationProgress? = null,
    /** True when the last navigation went deeper, used to pick the slide direction. */
    val forward: Boolean = true,
) {
    val path: String get() = listing?.path.orEmpty()
    val selectionMode: Boolean get() = selected.isNotEmpty()
    val selectedItems: List<FileItem> get() = listing?.items.orEmpty().filter { it.path in selected }
}

class BrowserViewModel(app: Application, startPath: String?) : AndroidViewModel(app) {

    private val container = (app as FileManagerApp).container
    private val repo = container.fileRepository
    private val settingsRepo = container.settingsRepository
    private val clipboard = container.clipboard

    val rootPath: String = repo.rootPath

    /** All mounted storages (internal, memory card, USB), used for breadcrumbs and the volume switcher. */
    private val _volumes = MutableStateFlow<List<StorageVolumeInfo>>(emptyList())
    val volumes: StateFlow<List<StorageVolumeInfo>> = _volumes.asStateFlow()

    fun refreshVolumes() {
        viewModelScope.launch { _volumes.value = withContext(Dispatchers.IO) { container.volumes() } }
    }

    private val _state = MutableStateFlow(BrowserState())
    val state: StateFlow<BrowserState> = _state.asStateFlow()

    private val _messages = Channel<String>(Channel.BUFFERED)
    val messages: Flow<String> = _messages.receiveAsFlow()

    private val history = ArrayDeque<String>()
    private var currentPath: String = startPath?.takeIf { File(it).isDirectory } ?: rootPath
    private var rawItems: List<FileItem> = emptyList()
    private var loadJob: Job? = null
    private var operationJob: Job? = null

    /** Saved scroll positions so returning to a folder lands where the user left it. */
    val scrollPositions = HashMap<String, Pair<Int, Int>>()

    init {
        refreshVolumes()
        viewModelScope.launch {
            var first = true
            settingsRepo.settings.collectLatest { s ->
                val prev = _state.value.settings
                _state.update { it.copy(settings = s) }
                when {
                    first -> { first = false; load(currentPath) }
                    prev.showHidden != s.showHidden -> load(currentPath)
                    else -> publish(currentPath, _state.value.listing?.error)
                }
            }
        }
        viewModelScope.launch { clipboard.content.collect { c -> _state.update { it.copy(clip = c) } } }
    }

    // ---- Navigation -------------------------------------------------------------------------

    fun open(path: String) {
        if (path == currentPath) return
        history.addLast(currentPath)
        currentPath = path
        _state.update { it.copy(selected = emptySet(), forward = true) }
        load(path)
    }

    /** Jump to an ancestor from the breadcrumb bar. */
    fun jumpTo(path: String) {
        if (path == currentPath) return
        history.addLast(currentPath)
        currentPath = path
        _state.update { it.copy(selected = emptySet(), forward = path.length > (history.lastOrNull()?.length ?: 0)) }
        load(path)
    }

    /** @return false when there is nowhere left to go back to. */
    fun back(): Boolean {
        val prev = history.removeLastOrNull() ?: return false
        currentPath = prev
        _state.update { it.copy(selected = emptySet(), forward = false) }
        load(prev)
        return true
    }

    fun refresh() {
        refreshVolumes()
        load(currentPath, showSpinner = true)
    }

    private fun load(path: String, showSpinner: Boolean = false) {
        loadJob?.cancel()
        loadJob = viewModelScope.launch {
            // Only flash a spinner for slow folders, avoiding flicker on fast ones.
            val spinner = launch {
                if (!showSpinner) delay(150)
                _state.update { it.copy(loading = true) }
            }
            val result = runCatching { repo.listFiles(path, _state.value.settings.showHidden) }
            spinner.cancel()
            result.exceptionOrNull()?.let { if (it is CancellationException) throw it }
            rawItems = result.getOrDefault(emptyList())
            publish(path, result.exceptionOrNull()?.let { "Can't open this folder" })
        }
    }

    private fun publish(path: String, error: String?) {
        val s = _state.value.settings
        val sorted = rawItems.sortedWith(s.sortBy, s.sortAscending, s.foldersFirst)
        _state.update { st ->
            st.copy(
                listing = Listing(path, sorted, error),
                loading = false,
                selected = st.selected.filterTo(HashSet()) { sel -> sorted.any { it.path == sel } },
            )
        }
    }

    // ---- Selection --------------------------------------------------------------------------

    fun toggleSelection(item: FileItem) = _state.update {
        it.copy(selected = if (item.path in it.selected) it.selected - item.path else it.selected + item.path)
    }

    fun selectAll() = _state.update { st ->
        val all = st.listing?.items.orEmpty().map { it.path }.toSet()
        st.copy(selected = if (st.selected.size == all.size) emptySet() else all)
    }

    fun clearSelection() = _state.update { it.copy(selected = emptySet()) }

    private fun takeTargets(paths: List<String>?): List<String> {
        val targets = paths ?: _state.value.selected.toList()
        clearSelection()
        return targets
    }

    // ---- Settings shortcuts -----------------------------------------------------------------

    fun setSort(sortBy: SortBy, ascending: Boolean) = viewModelScope.launch { settingsRepo.setSort(sortBy, ascending) }
    fun toggleGrid() = viewModelScope.launch { settingsRepo.setGridView(!_state.value.settings.gridView) }
    fun toggleHidden() = viewModelScope.launch { settingsRepo.setShowHidden(!_state.value.settings.showHidden) }
    fun toggleBookmark(path: String = currentPath) = viewModelScope.launch {
        val had = path in _state.value.settings.bookmarks
        settingsRepo.toggleBookmark(path)
        _messages.send(if (had) "Removed from bookmarks" else "Added to bookmarks")
    }

    // ---- File operations --------------------------------------------------------------------

    fun copy(paths: List<String>? = null) {
        val t = takeTargets(paths)
        clipboard.set(t, cut = false)
        _messages.trySend("${t.size} item(s) copied. Open a folder and tap Paste.")
    }

    fun cut(paths: List<String>? = null) {
        val t = takeTargets(paths)
        clipboard.set(t, cut = true)
        _messages.trySend("${t.size} item(s) ready to move")
    }

    fun clearClipboard() = clipboard.clear()

    fun paste() {
        val clip = clipboard.content.value ?: return
        runOperation(repo.transfer(clip.paths, currentPath, clip.cut)) {
            if (clip.cut) clipboard.clear()
            if (clip.cut) "Moved ${clip.paths.size} item(s)" else "Copied ${clip.paths.size} item(s)"
        }
    }

    fun compress(paths: List<String>? = null) {
        val t = takeTargets(paths)
        if (t.isEmpty()) return
        val baseName = if (t.size == 1) File(t.first()).nameWithoutExtension.ifEmpty { File(t.first()).name } else "Archive"
        val zip = FileRepository.uniqueTarget(File(currentPath), "$baseName.zip")
        runOperation(repo.compress(t, zip.absolutePath)) { "Created ${zip.name}" }
    }

    fun extract(path: String) {
        runOperation(repo.extract(path, currentPath)) { "Extracted ${File(path).name}" }
    }

    fun delete(paths: List<String>? = null) {
        val t = takeTargets(paths)
        viewModelScope.launch {
            val msg = runCatching { repo.delete(t) }
                .fold({ "Deleted $it item(s)" }, { it.message ?: "Delete failed" })
            _messages.send(msg)
            load(currentPath)
        }
    }

    fun rename(path: String, newName: String) = simpleOp { repo.rename(path, newName); "Renamed to $newName" }
    fun createFolder(name: String) = simpleOp { repo.createFolder(currentPath, name); "Folder created" }
    fun createFile(name: String) = simpleOp { repo.createFile(currentPath, name); "File created" }

    suspend fun folderStats(path: String) = repo.folderStats(path)

    fun cancelOperation() {
        operationJob?.cancel()
    }

    private fun simpleOp(block: suspend () -> String) {
        clearSelection()
        viewModelScope.launch {
            val msg = runCatching { block() }.getOrElse { it.message ?: "Operation failed" }
            _messages.send(msg)
            load(currentPath)
        }
    }

    private fun runOperation(flow: Flow<OperationProgress>, onSuccess: () -> String) {
        operationJob?.cancel()
        operationJob = viewModelScope.launch {
            try {
                flow.conflate().collect { p ->
                    _state.update { it.copy(progress = p) }
                    delay(16) // cap UI updates at roughly one per frame
                }
                _messages.send(onSuccess())
            } catch (e: CancellationException) {
                _messages.trySend("Operation cancelled")
            } catch (e: Exception) {
                _messages.send(e.message ?: "Operation failed")
            } finally {
                _state.update { it.copy(progress = null) }
                load(currentPath)
            }
        }
    }
}
