package com.apk.filemanager.ui.browser

import android.app.Application
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.DriveFileMove
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.automirrored.filled.Sort
import androidx.compose.material.icons.filled.Archive
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.BookmarkBorder
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.ContentCut
import androidx.compose.material.icons.filled.ContentPaste
import androidx.compose.material.icons.filled.CreateNewFolder
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.DriveFileRenameOutline
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.FolderOff
import androidx.compose.material.icons.filled.GridView
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.automirrored.filled.NoteAdd
import androidx.compose.material.icons.filled.PhoneAndroid
import androidx.compose.material.icons.filled.SdCard
import androidx.compose.material.icons.filled.Usb
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.SelectAll
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Unarchive
import androidx.compose.material.icons.automirrored.filled.ViewList
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.Button
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import androidx.lifecycle.ViewModelProvider
import com.apk.filemanager.data.FileItem
import com.apk.filemanager.data.FileType
import com.apk.filemanager.data.SortBy
import com.apk.filemanager.data.StorageVolumeInfo
import com.apk.filemanager.data.StorageVolumes
import com.apk.filemanager.data.VolumeKind
import com.apk.filemanager.util.formatSize
import com.apk.filemanager.ui.components.ConfirmDialog
import com.apk.filemanager.ui.components.EmptyState
import com.apk.filemanager.ui.components.FileActionSheet
import com.apk.filemanager.ui.components.FileGridItem
import com.apk.filemanager.ui.components.FileListItem
import com.apk.filemanager.ui.components.ProgressDialog
import com.apk.filemanager.ui.components.PropertiesDialog
import com.apk.filemanager.ui.components.SheetAction
import com.apk.filemanager.ui.components.TextInputDialog
import com.apk.filemanager.util.FileActions
import java.io.File

private sealed interface BrowserDialog {
    data object NewFolder : BrowserDialog
    data object NewFile : BrowserDialog
    data class Rename(val item: FileItem) : BrowserDialog
    data class Delete(val paths: List<String>) : BrowserDialog
    data class Properties(val item: FileItem) : BrowserDialog
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BrowserScreen(
    startPath: String?,
    onBack: () -> Unit,
    onSearch: (String) -> Unit,
) {
    val vm: BrowserViewModel = viewModel(
        factory = viewModelFactory {
            initializer {
                BrowserViewModel(this[ViewModelProvider.AndroidViewModelFactory.APPLICATION_KEY] as Application, startPath)
            }
        }
    )
    val state by vm.state.collectAsStateWithLifecycle()
    val volumes by vm.volumes.collectAsStateWithLifecycle()
    val volume = remember(state.path, volumes) { StorageVolumes.volumeFor(state.path, volumes) }
    val context = LocalContext.current
    val snackbar = remember { SnackbarHostState() }
    var dialog by remember { mutableStateOf<BrowserDialog?>(null) }
    var sheetItem by remember { mutableStateOf<FileItem?>(null) }

    LaunchedEffect(Unit) { vm.messages.collect { snackbar.showSnackbar(it) } }

    // Pick up changes made by other apps when returning to the screen.
    val lifecycleOwner = LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner) {
        var started = false
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                if (started) vm.refresh() else started = true
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    BackHandler {
        when {
            state.selectionMode -> vm.clearSelection()
            !vm.back() -> onBack()
        }
    }

    fun openItem(item: FileItem) {
        when {
            state.selectionMode -> vm.toggleSelection(item)
            item.isDirectory -> vm.open(item.path)
            else -> FileActions.open(context, item.file)
        }
    }

    val confirmDelete = state.settings.confirmDelete
    fun requestDelete(paths: List<String>) {
        if (confirmDelete) dialog = BrowserDialog.Delete(paths) else vm.delete(paths)
    }

    val scrollBehavior = TopAppBarDefaults.pinnedScrollBehavior()

    Scaffold(
        modifier = Modifier.nestedScroll(scrollBehavior.nestedScrollConnection),
        topBar = {
            Column {
                if (state.selectionMode) {
                    SelectionTopBar(
                        count = state.selected.size,
                        total = state.listing?.items?.size ?: 0,
                        onClose = vm::clearSelection,
                        onSelectAll = vm::selectAll,
                        onCopy = { vm.copy() },
                        onCut = { vm.cut() },
                        onShare = { FileActions.share(context, state.selectedItems.map { it.file }); vm.clearSelection() },
                        onDelete = { requestDelete(state.selected.toList()) },
                        onCompress = { vm.compress() },
                        onRename = state.selectedItems.singleOrNull()?.let { { dialog = BrowserDialog.Rename(it) } },
                        onProperties = state.selectedItems.singleOrNull()?.let { { dialog = BrowserDialog.Properties(it) } },
                    )
                } else {
                    BrowserTopBar(
                        title = folderTitle(state.path, volume),
                        state = state,
                        isBookmarked = state.path in state.settings.bookmarks,
                        onBack = { if (!vm.back()) onBack() },
                        onSearch = { onSearch(state.path) },
                        onToggleGrid = vm::toggleGrid,
                        onSort = vm::setSort,
                        onNewFolder = { dialog = BrowserDialog.NewFolder },
                        onNewFile = { dialog = BrowserDialog.NewFile },
                        onToggleHidden = vm::toggleHidden,
                        onBookmark = { vm.toggleBookmark() },
                        onRefresh = vm::refresh,
                        scrollBehavior = scrollBehavior,
                    )
                }
                Breadcrumbs(path = state.path, volume = volume, volumes = volumes, onClick = vm::jumpTo)
                Box(Modifier.fillMaxWidth().height(2.dp)) {
                    if (state.loading) LinearProgressIndicator(Modifier.fillMaxWidth())
                }
            }
        },
        snackbarHost = { SnackbarHost(snackbar) },
        floatingActionButton = {
            AnimatedVisibility(
                visible = state.clip == null && !state.selectionMode,
                enter = fadeIn() + slideInVertically { it },
                exit = fadeOut() + slideOutVertically { it },
            ) {
                FloatingActionButton(onClick = { dialog = BrowserDialog.NewFolder }) {
                    Icon(Icons.Filled.Add, contentDescription = "New folder")
                }
            }
        },
        bottomBar = {
            AnimatedVisibility(
                visible = state.clip != null,
                enter = slideInVertically { it } + fadeIn(),
                exit = slideOutVertically { it } + fadeOut(),
            ) {
                val clip = state.clip
                Surface(tonalElevation = 3.dp, shadowElevation = 8.dp) {
                    Row(
                        Modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = 16.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            if (clip == null) "" else "${clip.paths.size} item(s) to ${if (clip.cut) "move" else "copy"}",
                            style = MaterialTheme.typography.bodyMedium,
                            modifier = Modifier.weight(1f),
                        )
                        TextButton(onClick = vm::clearClipboard) { Text("Cancel") }
                        Spacer(Modifier.width(8.dp))
                        Button(onClick = vm::paste) {
                            Icon(Icons.Filled.ContentPaste, contentDescription = null)
                            Spacer(Modifier.width(8.dp))
                            Text(if (clip?.cut == true) "Move here" else "Paste here")
                        }
                    }
                }
            }
        },
    ) { padding ->
        PullToRefreshBox(
            isRefreshing = false,
            onRefresh = vm::refresh,
            modifier = Modifier.fillMaxSize().padding(padding),
        ) {
            val listing = state.listing
            if (listing != null) {
                AnimatedContent(
                    targetState = listing,
                    contentKey = { it.path },
                    transitionSpec = {
                        val dir = if (state.forward) 1 else -1
                        (slideInHorizontally(tween(260)) { w -> dir * w / 5 } + fadeIn(tween(220)))
                            .togetherWith(slideOutHorizontally(tween(260)) { w -> -dir * w / 5 } + fadeOut(tween(160)))
                    },
                    label = "folder",
                ) { current ->
                    FolderContent(
                        listing = current,
                        state = state,
                        vm = vm,
                        onOpen = ::openItem,
                        onMore = { sheetItem = it },
                    )
                }
            }
        }
    }

    // ---- Bottom sheet & dialogs ---------------------------------------------------------------

    sheetItem?.let { item ->
        val bookmarked = item.path in state.settings.bookmarks
        val actions = buildList {
            if (!item.isDirectory) {
                add(SheetAction("Open with", Icons.AutoMirrored.Filled.OpenInNew) { FileActions.open(context, item.file, forceChooser = true) })
                add(SheetAction("Share", Icons.Filled.Share) { FileActions.share(context, listOf(item.file)) })
            }
            add(SheetAction("Copy", Icons.Filled.ContentCopy) { vm.copy(listOf(item.path)) })
            add(SheetAction("Move", Icons.AutoMirrored.Filled.DriveFileMove) { vm.cut(listOf(item.path)) })
            add(SheetAction("Rename", Icons.Filled.DriveFileRenameOutline) { dialog = BrowserDialog.Rename(item) })
            if (item.type == FileType.ARCHIVE && item.extension in setOf("zip", "jar")) {
                add(SheetAction("Extract here", Icons.Filled.Unarchive) { vm.extract(item.path) })
            }
            add(SheetAction("Compress", Icons.Filled.Archive) { vm.compress(listOf(item.path)) })
            if (item.isDirectory) {
                add(
                    SheetAction(
                        if (bookmarked) "Remove bookmark" else "Add to bookmarks",
                        if (bookmarked) Icons.Filled.Bookmark else Icons.Filled.BookmarkBorder,
                    ) { vm.toggleBookmark(item.path) }
                )
            }
            add(SheetAction("Properties", Icons.Filled.Info) { dialog = BrowserDialog.Properties(item) })
            add(SheetAction("Delete", Icons.Filled.Delete, destructive = true) { requestDelete(listOf(item.path)) })
        }
        FileActionSheet(item = item, actions = actions, onDismiss = { sheetItem = null })
    }

    when (val d = dialog) {
        BrowserDialog.NewFolder -> TextInputDialog(
            title = "New folder", initial = "New folder", confirmLabel = "Create",
            onDismiss = { dialog = null },
            onConfirm = { vm.createFolder(it); dialog = null },
        )
        BrowserDialog.NewFile -> TextInputDialog(
            title = "New file", initial = "New file.txt", confirmLabel = "Create", selectBaseName = true,
            onDismiss = { dialog = null },
            onConfirm = { vm.createFile(it); dialog = null },
        )
        is BrowserDialog.Rename -> TextInputDialog(
            title = "Rename", initial = d.item.name, confirmLabel = "Rename", selectBaseName = !d.item.isDirectory,
            onDismiss = { dialog = null },
            onConfirm = { vm.rename(d.item.path, it); dialog = null },
        )
        is BrowserDialog.Delete -> ConfirmDialog(
            title = "Delete ${if (d.paths.size == 1) "\"${File(d.paths.first()).name}\"" else "${d.paths.size} items"}?",
            message = "This permanently deletes the selected item(s). This can't be undone.",
            confirmLabel = "Delete",
            onDismiss = { dialog = null },
            onConfirm = { vm.delete(d.paths); dialog = null },
        )
        is BrowserDialog.Properties -> PropertiesDialog(
            item = d.item,
            loadFolderStats = vm::folderStats,
            onDismiss = { dialog = null },
        )
        null -> Unit
    }

    state.progress?.let { ProgressDialog(it, onCancel = vm::cancelOperation) }
}

@Composable
private fun FolderContent(
    listing: Listing,
    state: BrowserState,
    vm: BrowserViewModel,
    onOpen: (FileItem) -> Unit,
    onMore: (FileItem) -> Unit,
) {
    if (listing.error != null || listing.items.isEmpty()) {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            EmptyState(
                icon = Icons.Filled.FolderOff,
                title = listing.error ?: "This folder is empty",
                message = if (listing.error != null) "You may not have permission to view it." else "Tap + to create a folder.",
            )
        }
        return
    }
    val saved = vm.scrollPositions[listing.path]
    val cutPaths = state.clip?.takeIf { it.cut }?.paths?.toSet().orEmpty()
    val bottomPad = PaddingValues(bottom = 96.dp, top = 4.dp)

    if (state.settings.gridView) {
        val gridState = rememberLazyGridState(saved?.first ?: 0, saved?.second ?: 0)
        DisposableEffect(listing.path) {
            onDispose { vm.scrollPositions[listing.path] = gridState.firstVisibleItemIndex to gridState.firstVisibleItemScrollOffset }
        }
        LazyVerticalGrid(
            columns = GridCells.Adaptive(104.dp),
            state = gridState,
            contentPadding = PaddingValues(start = 8.dp, end = 8.dp, top = 4.dp, bottom = 96.dp),
            modifier = Modifier.fillMaxSize(),
        ) {
            items(listing.items.size, key = { listing.items[it].path }) { i ->
                val item = listing.items[i]
                FileGridItem(
                    item = item,
                    selected = item.path in state.selected,
                    dimmed = item.path in cutPaths,
                    onClick = { onOpen(item) },
                    onLongClick = { vm.toggleSelection(item) },
                    modifier = Modifier.animateItem(),
                )
            }
        }
    } else {
        val listState = rememberLazyListState(saved?.first ?: 0, saved?.second ?: 0)
        DisposableEffect(listing.path) {
            onDispose { vm.scrollPositions[listing.path] = listState.firstVisibleItemIndex to listState.firstVisibleItemScrollOffset }
        }
        LazyColumn(state = listState, contentPadding = bottomPad, modifier = Modifier.fillMaxSize()) {
            items(listing.items, key = { it.path }, contentType = { if (it.type.hasThumbnail) 1 else 0 }) { item ->
                FileListItem(
                    item = item,
                    selected = item.path in state.selected,
                    selectionMode = state.selectionMode,
                    dimmed = item.path in cutPaths,
                    onClick = { onOpen(item) },
                    onLongClick = { vm.toggleSelection(item) },
                    onMore = { onMore(item) },
                    modifier = Modifier.animateItem(),
                )
            }
        }
    }
}

private fun folderTitle(path: String, volume: StorageVolumeInfo?): String = when {
    path.isEmpty() -> ""
    volume != null && path == volume.path -> volume.label
    else -> File(path).name.ifEmpty { "/" }
}

private fun StorageVolumeInfo.icon() = when (kind) {
    VolumeKind.SD_CARD -> Icons.Filled.SdCard
    VolumeKind.USB -> Icons.Filled.Usb
    VolumeKind.INTERNAL -> Icons.Filled.PhoneAndroid
}

@Composable
private fun Breadcrumbs(
    path: String,
    volume: StorageVolumeInfo?,
    volumes: List<StorageVolumeInfo>,
    onClick: (String) -> Unit,
) {
    // First crumb is the storage root (internal / SD card / USB); the rest are the folders below it.
    val crumbs = remember(path, volume) {
        val list = mutableListOf<Pair<String, String>>()
        val rootPath = volume?.path ?: ""
        if (volume != null) list += volume.label to volume.path
        var acc = rootPath
        path.removePrefix(rootPath).trim('/').split('/').filter { it.isNotEmpty() }.forEach {
            acc = "$acc/$it"
            list += it to acc
        }
        list
    }
    var volumeMenu by remember { mutableStateOf(false) }
    val listState = rememberLazyListState()
    LaunchedEffect(crumbs.size) { if (crumbs.isNotEmpty()) listState.animateScrollToItem(crumbs.lastIndex) }
    LazyRow(
        state = listState,
        contentPadding = PaddingValues(horizontal = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier.fillMaxWidth().height(40.dp),
    ) {
        itemsIndexed(crumbs, key = { _, c -> c.second }) { i, (name, p) ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (i > 0) {
                    Icon(
                        Icons.Filled.ChevronRight, contentDescription = null,
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                val last = i == crumbs.lastIndex
                val isRoot = i == 0 && volume != null
                Box {
                    TextButton(
                        onClick = { if (isRoot && volumes.size > 1) volumeMenu = true else onClick(p) },
                        contentPadding = PaddingValues(horizontal = 8.dp),
                    ) {
                        if (isRoot) {
                            Icon(volume!!.icon(), contentDescription = null, modifier = Modifier.padding(end = 4.dp))
                        }
                        Text(
                            name,
                            maxLines = 1,
                            color = if (last) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                            style = MaterialTheme.typography.labelLarge,
                        )
                        if (isRoot && volumes.size > 1) {
                            Icon(Icons.Filled.ArrowDropDown, contentDescription = "Switch storage")
                        }
                    }
                    if (isRoot) {
                        DropdownMenu(expanded = volumeMenu, onDismissRequest = { volumeMenu = false }) {
                            volumes.forEach { v ->
                                DropdownMenuItem(
                                    text = {
                                        Column {
                                            Text(v.label)
                                            Text(
                                                "${v.free.formatSize()} free of ${v.total.formatSize()}",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            )
                                        }
                                    },
                                    leadingIcon = { Icon(v.icon(), contentDescription = null) },
                                    trailingIcon = {
                                        if (v.path == volume?.path) RadioButton(selected = true, onClick = null)
                                    },
                                    onClick = { volumeMenu = false; onClick(v.path) },
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun BrowserTopBar(
    title: String,
    state: BrowserState,
    isBookmarked: Boolean,
    onBack: () -> Unit,
    onSearch: () -> Unit,
    onToggleGrid: () -> Unit,
    onSort: (SortBy, Boolean) -> Unit,
    onNewFolder: () -> Unit,
    onNewFile: () -> Unit,
    onToggleHidden: () -> Unit,
    onBookmark: () -> Unit,
    onRefresh: () -> Unit,
    scrollBehavior: androidx.compose.material3.TopAppBarScrollBehavior,
) {
    var sortOpen by remember { mutableStateOf(false) }
    var menuOpen by remember { mutableStateOf(false) }
    TopAppBar(
        title = {
            AnimatedContent(targetState = title, label = "title", transitionSpec = { fadeIn() togetherWith fadeOut() }) {
                Text(it, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        },
        navigationIcon = {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back") }
        },
        actions = {
            IconButton(onClick = onSearch) { Icon(Icons.Filled.Search, contentDescription = "Search") }
            IconButton(onClick = onToggleGrid) {
                Icon(
                    if (state.settings.gridView) Icons.AutoMirrored.Filled.ViewList else Icons.Filled.GridView,
                    contentDescription = "Toggle view",
                )
            }
            Box {
                IconButton(onClick = { sortOpen = true }) { Icon(Icons.AutoMirrored.Filled.Sort, contentDescription = "Sort") }
                DropdownMenu(expanded = sortOpen, onDismissRequest = { sortOpen = false }) {
                    val s = state.settings
                    listOf(SortBy.NAME to "Name", SortBy.DATE to "Date modified", SortBy.SIZE to "Size", SortBy.TYPE to "Type")
                        .forEach { (by, label) ->
                            DropdownMenuItem(
                                text = { Text(label) },
                                leadingIcon = { RadioButton(selected = s.sortBy == by, onClick = null) },
                                onClick = { onSort(by, s.sortAscending); sortOpen = false },
                            )
                        }
                    HorizontalDivider()
                    DropdownMenuItem(
                        text = { Text("Ascending") },
                        leadingIcon = { RadioButton(selected = s.sortAscending, onClick = null) },
                        onClick = { onSort(s.sortBy, true); sortOpen = false },
                    )
                    DropdownMenuItem(
                        text = { Text("Descending") },
                        leadingIcon = { RadioButton(selected = !s.sortAscending, onClick = null) },
                        onClick = { onSort(s.sortBy, false); sortOpen = false },
                    )
                }
            }
            Box {
                IconButton(onClick = { menuOpen = true }) { Icon(Icons.Filled.MoreVert, contentDescription = "More") }
                DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                    DropdownMenuItem(
                        text = { Text("New folder") },
                        leadingIcon = { Icon(Icons.Filled.CreateNewFolder, null) },
                        onClick = { menuOpen = false; onNewFolder() },
                    )
                    DropdownMenuItem(
                        text = { Text("New file") },
                        leadingIcon = { Icon(Icons.AutoMirrored.Filled.NoteAdd, null) },
                        onClick = { menuOpen = false; onNewFile() },
                    )
                    DropdownMenuItem(
                        text = { Text(if (isBookmarked) "Remove bookmark" else "Bookmark folder") },
                        leadingIcon = { Icon(if (isBookmarked) Icons.Filled.Bookmark else Icons.Filled.BookmarkBorder, null) },
                        onClick = { menuOpen = false; onBookmark() },
                    )
                    DropdownMenuItem(
                        text = { Text("Show hidden files") },
                        leadingIcon = {
                            Icon(if (state.settings.showHidden) Icons.Filled.Visibility else Icons.Filled.VisibilityOff, null)
                        },
                        trailingIcon = { Checkbox(checked = state.settings.showHidden, onCheckedChange = null) },
                        onClick = { menuOpen = false; onToggleHidden() },
                    )
                    DropdownMenuItem(
                        text = { Text("Refresh") },
                        leadingIcon = { Icon(Icons.Filled.Refresh, null) },
                        onClick = { menuOpen = false; onRefresh() },
                    )
                }
            }
        },
        scrollBehavior = scrollBehavior,
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun SelectionTopBar(
    count: Int,
    total: Int,
    onClose: () -> Unit,
    onSelectAll: () -> Unit,
    onCopy: () -> Unit,
    onCut: () -> Unit,
    onShare: () -> Unit,
    onDelete: () -> Unit,
    onCompress: () -> Unit,
    onRename: (() -> Unit)?,
    onProperties: (() -> Unit)?,
) {
    var menuOpen by remember { mutableStateOf(false) }
    TopAppBar(
        colors = TopAppBarDefaults.topAppBarColors(containerColor = MaterialTheme.colorScheme.secondaryContainer),
        title = {
            AnimatedContent(targetState = count, label = "count") { Text("$it of $total") }
        },
        navigationIcon = { IconButton(onClick = onClose) { Icon(Icons.Filled.Close, contentDescription = "Clear selection") } },
        actions = {
            IconButton(onClick = onSelectAll) { Icon(Icons.Filled.SelectAll, contentDescription = "Select all") }
            IconButton(onClick = onCopy) { Icon(Icons.Filled.ContentCopy, contentDescription = "Copy") }
            IconButton(onClick = onCut) { Icon(Icons.Filled.ContentCut, contentDescription = "Cut") }
            IconButton(onClick = onDelete) { Icon(Icons.Filled.Delete, contentDescription = "Delete") }
            Box {
                IconButton(onClick = { menuOpen = true }) { Icon(Icons.Filled.MoreVert, contentDescription = "More") }
                DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                    DropdownMenuItem(
                        text = { Text("Share") }, leadingIcon = { Icon(Icons.Filled.Share, null) },
                        onClick = { menuOpen = false; onShare() },
                    )
                    DropdownMenuItem(
                        text = { Text("Compress to ZIP") }, leadingIcon = { Icon(Icons.Filled.Archive, null) },
                        onClick = { menuOpen = false; onCompress() },
                    )
                    if (onRename != null) {
                        DropdownMenuItem(
                            text = { Text("Rename") }, leadingIcon = { Icon(Icons.Filled.Edit, null) },
                            onClick = { menuOpen = false; onRename() },
                        )
                    }
                    if (onProperties != null) {
                        DropdownMenuItem(
                            text = { Text("Properties") }, leadingIcon = { Icon(Icons.Filled.Info, null) },
                            onClick = { menuOpen = false; onProperties() },
                        )
                    }
                }
            }
        },
    )
}
