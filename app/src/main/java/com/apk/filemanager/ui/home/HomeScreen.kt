package com.apk.filemanager.ui.home

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Android
import androidx.compose.material.icons.filled.AudioFile
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.FolderZip
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.PhoneAndroid
import androidx.compose.material.icons.filled.SdCard
import androidx.compose.material.icons.filled.Usb
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.VideoLibrary
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LargeTopAppBar
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.apk.filemanager.data.Category
import com.apk.filemanager.data.FileItem
import com.apk.filemanager.data.StorageVolumeInfo
import com.apk.filemanager.data.VolumeKind
import com.apk.filemanager.ui.components.FileIcon
import com.apk.filemanager.ui.components.TypeBadge
import com.apk.filemanager.ui.theme.FileColors
import com.apk.filemanager.util.FileActions
import com.apk.filemanager.util.formatSize

private data class CategoryTile(val category: Category, val icon: ImageVector, val color: Color)

private val tiles = listOf(
    CategoryTile(Category.IMAGES, Icons.Filled.Image, FileColors.Image),
    CategoryTile(Category.VIDEOS, Icons.Filled.VideoLibrary, FileColors.Video),
    CategoryTile(Category.AUDIO, Icons.Filled.AudioFile, FileColors.Audio),
    CategoryTile(Category.DOCUMENTS, Icons.Filled.Description, FileColors.Document),
    CategoryTile(Category.DOWNLOADS, Icons.Filled.Download, FileColors.Download),
    CategoryTile(Category.APKS, Icons.Filled.Android, FileColors.Apk),
    CategoryTile(Category.ARCHIVES, Icons.Filled.FolderZip, FileColors.Archive),
    CategoryTile(Category.RECENT, Icons.Filled.History, FileColors.Recent),
)

private fun Category.color(): Color = tiles.firstOrNull { it.category == this }?.color ?: FileColors.Other

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(
    onOpenFolder: (String) -> Unit,
    onOpenCategory: (Category) -> Unit,
    onSearch: () -> Unit,
    onSettings: () -> Unit,
    vm: HomeViewModel = viewModel(),
) {
    val state by vm.state.collectAsStateWithLifecycle()
    val bookmarks by vm.bookmarks.collectAsStateWithLifecycle()
    val context = LocalContext.current

    val lifecycleOwner = LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, e -> if (e == Lifecycle.Event.ON_RESUME) vm.refresh() }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val scrollBehavior = TopAppBarDefaults.exitUntilCollapsedScrollBehavior()
    Scaffold(
        modifier = Modifier.nestedScroll(scrollBehavior.nestedScrollConnection),
        topBar = {
            LargeTopAppBar(
                title = { Text("Files") },
                actions = {
                    IconButton(onClick = onSearch) { Icon(Icons.Filled.Search, contentDescription = "Search") }
                    IconButton(onClick = onSettings) { Icon(Icons.Filled.Settings, contentDescription = "Settings") }
                },
                scrollBehavior = scrollBehavior,
            )
        },
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(
                top = padding.calculateTopPadding(),
                bottom = padding.calculateBottomPadding() + 24.dp,
            ),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            if (state.volumes.isEmpty()) {
                item(key = "storage_placeholder") { StorageCard(null, emptyMap(), onClick = {}) }
            }
            items(state.volumes, key = { "vol:" + it.path }) { vol ->
                StorageCard(
                    volume = vol,
                    sizes = state.categorySizes[vol.path].orEmpty(),
                    onClick = { onOpenFolder(vol.path) },
                    modifier = Modifier.animateItem(),
                )
            }
            item(key = "categories_title") { SectionTitle("Categories") }
            item(key = "categories") { CategoryGrid(onOpenCategory) }

            if (bookmarks.isNotEmpty()) {
                item(key = "bookmarks_title") { SectionTitle("Bookmarks") }
                items(bookmarks, key = { "bm:" + it.path }) { bm ->
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .animateItem()
                            .clickable { onOpenFolder(bm.path) }
                            .padding(horizontal = 20.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        TypeBadge(bm.type, 40.dp)
                        Spacer(Modifier.width(16.dp))
                        Column(Modifier.weight(1f)) {
                            Text(bm.name, style = MaterialTheme.typography.bodyLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(
                                vm.volumeLabelFor(bm.path),
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1, overflow = TextOverflow.Ellipsis,
                            )
                        }
                        IconButton(onClick = { vm.removeBookmark(bm.path) }) {
                            Icon(Icons.Filled.Close, contentDescription = "Remove bookmark", tint = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
            }

            if (state.recent.isNotEmpty()) {
                item(key = "recent_title") {
                    Row(
                        Modifier.fillMaxWidth().padding(start = 20.dp, end = 8.dp, top = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("Recent files", style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                        TextButton(onClick = { onOpenCategory(Category.RECENT) }) { Text("See all") }
                    }
                }
                item(key = "recent") {
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        items(state.recent, key = { it.path }) { f ->
                            RecentCard(f) { FileActions.open(context, f.file) }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SectionTitle(text: String) {
    Text(
        text,
        style = MaterialTheme.typography.titleMedium,
        modifier = Modifier.padding(start = 20.dp, top = 12.dp, bottom = 4.dp),
    )
}

@Composable
private fun StorageCard(
    volume: StorageVolumeInfo?,
    sizes: Map<Category, Long>,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val target = volume?.usedFraction ?: 0f
    val anim = remember { Animatable(0f) }
    LaunchedEffect(target) { anim.animateTo(target, tween(900, easing = FastOutSlowInEasing)) }
    val internal = volume == null || volume.kind == VolumeKind.INTERNAL

    Card(
        onClick = onClick,
        modifier = modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp),
        colors = CardDefaults.cardColors(
            containerColor = if (internal) MaterialTheme.colorScheme.primaryContainer
            else MaterialTheme.colorScheme.tertiaryContainer,
        ),
        shape = MaterialTheme.shapes.large,
    ) {
        val accent = if (internal) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.tertiary
        val onContainer = if (internal) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onTertiaryContainer
        Column(Modifier.padding(20.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    Modifier.size(44.dp).clip(CircleShape).background(accent),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        when (volume?.kind) {
                            VolumeKind.SD_CARD -> Icons.Filled.SdCard
                            VolumeKind.USB -> Icons.Filled.Usb
                            else -> Icons.Filled.PhoneAndroid
                        },
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.surface,
                    )
                }
                Spacer(Modifier.width(14.dp))
                Column(Modifier.weight(1f)) {
                    Text(
                        (volume?.label ?: "Internal storage") + if (volume?.readOnly == true) " (read-only)" else "",
                        style = MaterialTheme.typography.titleMedium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        if (volume == null) "Calculating…"
                        else "${volume.used.formatSize()} used of ${volume.total.formatSize()}",
                        style = MaterialTheme.typography.bodyMedium,
                        color = onContainer.copy(alpha = 0.8f),
                    )
                }
                Text(
                    "${(anim.value * 100).toInt()}%",
                    style = MaterialTheme.typography.headlineSmall,
                    color = accent,
                )
            }
            Spacer(Modifier.height(16.dp))

            // Segmented bar: one colour per category, then "other" for the rest of used space.
            val segments = remember(sizes, volume) {
                if (volume == null || volume.total == 0L) emptyList()
                else {
                    val cats = sizes.filterValues { it > 0 }.map { (c, s) -> c.color() to s.toFloat() / volume.total }
                    val catSum = cats.sumOf { it.second.toDouble() }.toFloat()
                    cats + (FileColors.Other to (volume.usedFraction - catSum).coerceAtLeast(0f))
                }
            }
            val track = MaterialTheme.colorScheme.surface.copy(alpha = 0.6f)
            Canvas(Modifier.fillMaxWidth().height(12.dp)) {
                val r = CornerRadius(size.height / 2)
                drawRoundRect(track, cornerRadius = r)
                if (segments.size <= 1) {
                    drawRoundRect(accent, size = Size(size.width * anim.value, size.height), cornerRadius = r)
                } else {
                    val scale = if (target == 0f) 0f else anim.value / target
                    var x = 0f
                    segments.forEach { (color, frac) ->
                        val w = size.width * frac * scale
                        if (w > 0f) drawRect(color, topLeft = Offset(x, 0f), size = Size(w, size.height))
                        x += w
                    }
                }
            }
            if (sizes.values.any { it > 0 }) {
                Spacer(Modifier.height(12.dp))
                Legend(sizes, onContainer)
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Legend(sizes: Map<Category, Long>, textColor: Color) {
    FlowRow(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        sizes.filterValues { it > 0 }.forEach { (cat, size) ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(8.dp).clip(CircleShape).background(cat.color()))
                Spacer(Modifier.width(4.dp))
                Text(
                    "${cat.title} ${size.formatSize()}",
                    style = MaterialTheme.typography.labelSmall,
                    color = textColor.copy(alpha = 0.85f),
                )
            }
        }
    }
}

@Composable
private fun CategoryGrid(onOpen: (Category) -> Unit) {
    Column(Modifier.padding(horizontal = 12.dp)) {
        tiles.chunked(4).forEach { row ->
            Row(Modifier.fillMaxWidth()) {
                row.forEach { tile ->
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .clip(MaterialTheme.shapes.medium)
                            .clickable { onOpen(tile.category) }
                            .padding(vertical = 12.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Box(
                            Modifier
                                .size(52.dp)
                                .clip(RoundedCornerShape(16.dp))
                                .background(tile.color.copy(alpha = 0.15f)),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(tile.icon, contentDescription = null, tint = tile.color, modifier = Modifier.size(28.dp))
                        }
                        Spacer(Modifier.height(6.dp))
                        Text(tile.category.title, style = MaterialTheme.typography.labelMedium)
                    }
                }
            }
        }
    }
}

@Composable
private fun RecentCard(item: FileItem, onClick: () -> Unit) {
    Card(
        onClick = onClick,
        modifier = Modifier.width(132.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainer),
    ) {
        Box(Modifier.fillMaxWidth().height(100.dp), contentAlignment = Alignment.Center) {
            if (item.type.hasThumbnail) FileIcon(item, 132.dp, Modifier.fillMaxSize())
            else TypeBadge(item.type, 52.dp)
        }
        Text(
            item.name,
            style = MaterialTheme.typography.labelMedium,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
        )
    }
}
