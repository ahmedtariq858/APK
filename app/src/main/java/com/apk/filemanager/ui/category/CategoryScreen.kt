package com.apk.filemanager.ui.category

import android.app.Application
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.Crossfade
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.OpenInNew
import androidx.compose.material.icons.automirrored.filled.Sort
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.FilterList
import androidx.compose.material.icons.filled.Folder
import androidx.compose.material.icons.filled.FolderOpen
import androidx.compose.material.icons.filled.GridView
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.SearchOff
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.automirrored.filled.ViewList
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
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
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.apk.filemanager.data.Category
import com.apk.filemanager.data.FileItem
import com.apk.filemanager.data.SortBy
import com.apk.filemanager.ui.components.ConfirmDialog
import com.apk.filemanager.ui.components.EmptyState
import com.apk.filemanager.ui.components.FileActionSheet
import com.apk.filemanager.ui.components.FileGridItem
import com.apk.filemanager.ui.components.FileListItem
import com.apk.filemanager.ui.components.PropertiesDialog
import com.apk.filemanager.ui.components.SheetAction
import com.apk.filemanager.util.FileActions

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CategoryScreen(
    category: Category,
    onBack: () -> Unit,
    onOpenFolder: (String) -> Unit,
) {
    val vm: CategoryViewModel = viewModel(
        factory = viewModelFactory {
            initializer {
                CategoryViewModel(this[ViewModelProvider.AndroidViewModelFactory.APPLICATION_KEY] as Application, category)
            }
        }
    )
    val state by vm.state.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val snackbar = remember { SnackbarHostState() }
    var sheetItem by remember { mutableStateOf<FileItem?>(null) }
    var deleteItem by remember { mutableStateOf<FileItem?>(null) }
    var propsItem by remember { mutableStateOf<FileItem?>(null) }
    var sortOpen by remember { mutableStateOf(false) }
    var filterOpen by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) { vm.messages.collect { snackbar.showSnackbar(it) } }
    val lifecycleOwner = LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, e -> if (e == Lifecycle.Event.ON_RESUME) vm.refresh() }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    fun open(item: FileItem) {
        if (item.isDirectory) onOpenFolder(item.path) else FileActions.open(context, item.file)
    }

    val scrollBehavior = TopAppBarDefaults.pinnedScrollBehavior()
    Scaffold(
        modifier = Modifier.nestedScroll(scrollBehavior.nestedScrollConnection),
        snackbarHost = { SnackbarHost(snackbar) },
        topBar = {
            Column {
                TopAppBar(
                    title = {
                        Column {
                            Text(category.title)
                            if (!state.loading) {
                                Text("${state.visible.size} items", style = androidx.compose.material3.MaterialTheme.typography.bodySmall)
                            }
                        }
                    },
                    navigationIcon = {
                        IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back") }
                    },
                    actions = {
                        IconButton(onClick = { filterOpen = !filterOpen; if (!filterOpen) vm.setFilter("") }) {
                            Icon(if (filterOpen) Icons.Filled.Close else Icons.Filled.FilterList, contentDescription = "Filter")
                        }
                        IconButton(onClick = vm::toggleGrid) {
                            Icon(if (state.grid) Icons.AutoMirrored.Filled.ViewList else Icons.Filled.GridView, contentDescription = "Toggle view")
                        }
                        Box {
                            IconButton(onClick = { sortOpen = true }) { Icon(Icons.AutoMirrored.Filled.Sort, contentDescription = "Sort") }
                            DropdownMenu(expanded = sortOpen, onDismissRequest = { sortOpen = false }) {
                                listOf(SortBy.NAME to "Name", SortBy.DATE to "Date", SortBy.SIZE to "Size", SortBy.TYPE to "Type")
                                    .forEach { (by, label) ->
                                        DropdownMenuItem(
                                            text = { Text(label) },
                                            leadingIcon = { RadioButton(selected = state.sortBy == by, onClick = null) },
                                            onClick = { vm.setSort(by, state.ascending); sortOpen = false },
                                        )
                                    }
                                HorizontalDivider()
                                DropdownMenuItem(
                                    text = { Text(if (state.ascending) "Ascending ✓" else "Ascending") },
                                    onClick = { vm.setSort(state.sortBy, true); sortOpen = false },
                                )
                                DropdownMenuItem(
                                    text = { Text(if (!state.ascending) "Descending ✓" else "Descending") },
                                    onClick = { vm.setSort(state.sortBy, false); sortOpen = false },
                                )
                            }
                        }
                    },
                    scrollBehavior = scrollBehavior,
                )
                AnimatedVisibility(filterOpen, enter = expandVertically() + fadeIn(), exit = shrinkVertically() + fadeOut()) {
                    OutlinedTextField(
                        value = state.filter,
                        onValueChange = vm::setFilter,
                        placeholder = { Text("Filter by name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp),
                    )
                }
            }
        },
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding)) {
            when {
                state.loading -> CircularProgressIndicator(Modifier.align(Alignment.Center))
                state.visible.isEmpty() -> EmptyState(
                    icon = if (state.filter.isBlank()) Icons.Filled.FolderOpen else Icons.Filled.SearchOff,
                    title = if (state.filter.isBlank()) "Nothing here yet" else "No matches",
                    message = if (state.filter.isBlank()) "No ${category.title.lowercase()} were found on this device." else "Try a different name.",
                    modifier = Modifier.align(Alignment.Center),
                )
                else -> Crossfade(targetState = state.grid, label = "layout") { grid ->
                    if (grid) {
                        LazyVerticalGrid(
                            columns = GridCells.Adaptive(110.dp),
                            contentPadding = PaddingValues(8.dp),
                            modifier = Modifier.fillMaxSize(),
                        ) {
                            items(state.visible, key = { it.path }) { item ->
                                FileGridItem(
                                    item = item, selected = false, dimmed = false,
                                    onClick = { open(item) }, onLongClick = { sheetItem = item },
                                    modifier = Modifier.animateItem(),
                                )
                            }
                        }
                    } else {
                        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(vertical = 4.dp)) {
                            items(state.visible, key = { it.path }) { item ->
                                FileListItem(
                                    item = item, selected = false, selectionMode = false, dimmed = false,
                                    onClick = { open(item) }, onLongClick = { sheetItem = item }, onMore = { sheetItem = item },
                                    modifier = Modifier.animateItem(),
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    sheetItem?.let { item ->
        FileActionSheet(
            item = item,
            onDismiss = { sheetItem = null },
            actions = buildList {
                if (!item.isDirectory) {
                    add(SheetAction("Open with", Icons.AutoMirrored.Filled.OpenInNew) { FileActions.open(context, item.file, forceChooser = true) })
                    add(SheetAction("Share", Icons.Filled.Share) { FileActions.share(context, listOf(item.file)) })
                }
                add(SheetAction("Show in folder", Icons.Filled.Folder) { item.file.parent?.let(onOpenFolder) })
                add(SheetAction("Copy", Icons.Filled.ContentCopy) { vm.copy(item) })
                add(SheetAction("Properties", Icons.Filled.Info) { propsItem = item })
                add(SheetAction("Delete", Icons.Filled.Delete, destructive = true) { deleteItem = item })
            },
        )
    }
    deleteItem?.let { item ->
        ConfirmDialog(
            title = "Delete \"${item.name}\"?",
            message = "This permanently deletes the file. This can't be undone.",
            confirmLabel = "Delete",
            onDismiss = { deleteItem = null },
            onConfirm = { vm.delete(item); deleteItem = null },
        )
    }
    propsItem?.let { PropertiesDialog(it, vm::folderStats) { propsItem = null } }
}
