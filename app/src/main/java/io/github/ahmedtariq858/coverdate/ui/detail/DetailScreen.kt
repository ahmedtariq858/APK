package io.github.ahmedtariq858.coverdate.ui.detail

import android.content.ClipData
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChanged
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.ClipEntry
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import io.github.ahmedtariq858.coverdate.R
import io.github.ahmedtariq858.coverdate.data.PhotoStore
import io.github.ahmedtariq858.coverdate.domain.Item
import io.github.ahmedtariq858.coverdate.domain.ItemRepository
import io.github.ahmedtariq858.coverdate.domain.ItemStatus
import io.github.ahmedtariq858.coverdate.domain.Money
import io.github.ahmedtariq858.coverdate.domain.ReminderRules
import io.github.ahmedtariq858.coverdate.ui.components.ActionButton
import io.github.ahmedtariq858.coverdate.ui.components.ConfirmDialog
import io.github.ahmedtariq858.coverdate.ui.components.DateButton
import io.github.ahmedtariq858.coverdate.ui.components.IconAction
import io.github.ahmedtariq858.coverdate.ui.components.InfoBox
import io.github.ahmedtariq858.coverdate.ui.components.SectionTitle
import io.github.ahmedtariq858.coverdate.ui.components.StoredPhoto
import io.github.ahmedtariq858.coverdate.ui.components.formatDate
import io.github.ahmedtariq858.coverdate.ui.components.label
import io.github.ahmedtariq858.coverdate.ui.components.photoShape
import io.github.ahmedtariq858.coverdate.ui.components.readableWidth
import io.github.ahmedtariq858.coverdate.ui.components.reminderLabel
import io.github.ahmedtariq858.coverdate.ui.components.timeLeftText
import io.github.ahmedtariq858.coverdate.ui.theme.statusColors
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.time.LocalDate

sealed interface DetailState {
    data object Loading : DetailState
    data object Missing : DetailState
    data class Ready(val item: Item) : DetailState
}

class DetailViewModel(private val id: Long, private val items: ItemRepository) : ViewModel() {
    val state: StateFlow<DetailState> = items.observe(id)
        .map { if (it == null) DetailState.Missing else DetailState.Ready(it) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), DetailState.Loading)

    fun delete(onFailed: () -> Unit, onDone: () -> Unit) = change(onFailed, onDone) { items.delete(id) }

    fun renew(until: LocalDate, onFailed: () -> Unit, onDone: () -> Unit) =
        change(onFailed, onDone) { items.renew(id, until) }

    private fun change(onFailed: () -> Unit, onDone: () -> Unit, block: suspend () -> Unit) {
        viewModelScope.launch {
            try {
                block()
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                onFailed()
                return@launch
            }
            onDone()
        }
    }
}

@Composable
fun DetailScreen(
    state: DetailState,
    today: LocalDate,
    photoStore: PhotoStore,
    notificationsOff: Boolean,
    onBack: () -> Unit,
    onEdit: () -> Unit,
    onRenew: (LocalDate) -> Unit,
    onClaim: () -> Unit,
    onDelete: () -> Unit,
    onPhoto: (Int) -> Unit,
    onTurnOnNotifications: () -> Unit,
    snackbar: @Composable () -> Unit = {},
) {
    var confirmDelete by rememberSaveable { mutableStateOf(false) }
    var renewing by rememberSaveable { mutableStateOf(false) }
    val item = (state as? DetailState.Ready)?.item
    Scaffold(
        topBar = {
            TopAppBar(
                title = { },
                navigationIcon = { IconAction(R.drawable.ic_back, R.string.back, onClick = onBack) },
                actions = {
                    if (item != null) {
                        IconAction(R.drawable.ic_edit, R.string.edit, onClick = onEdit)
                        IconAction(R.drawable.ic_delete, R.string.delete) { confirmDelete = true }
                    }
                },
            )
        },
        snackbarHost = snackbar,
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.TopCenter) {
            if (state is DetailState.Missing) {
                Text(stringResource(R.string.item_missing), Modifier.padding(32.dp))
            }
            if (item != null) {
                Column(
                    Modifier.readableWidth().verticalScroll(rememberScrollState()).padding(16.dp, 0.dp, 16.dp, 32.dp),
                ) {
                    Text(
                        item.name,
                        Modifier.semantics { heading() },
                        style = MaterialTheme.typography.headlineMedium,
                    )
                    Text(stringResource(item.category.label))
                    StatusPanel(item, today)
                    Row(Modifier.padding(bottom = 6.dp), Arrangement.spacedBy(10.dp)) {
                        ActionButton(R.drawable.ic_renew, R.string.renew, Modifier.weight(1f)) { renewing = true }
                        ActionButton(R.drawable.ic_file, R.string.claim_pack, Modifier.weight(1f), onClick = onClaim)
                    }
                    if (notificationsOff && item.reminders.isNotEmpty() && item.daysLeft(today) >= 0) {
                        InfoBox(stringResource(R.string.reminders_blocked)) {
                            TextButton(onTurnOnNotifications) { Text(stringResource(R.string.turn_on)) }
                        }
                    }
                    if (item.photos.isNotEmpty()) Photos(item, photoStore, onPhoto)
                    Details(item)
                    if (item.renewals.isNotEmpty()) {
                        SectionTitle(stringResource(R.string.renewal_history))
                        item.renewals.forEach { DetailRow(R.string.previously_ended, formatDate(it.previousExpiry)) }
                    }
                }
            }
        }
    }
    if (renewing && item != null) {
        RenewDialog(
            item,
            today,
            onRenew = {
                renewing = false
                onRenew(it)
            },
            onDismiss = { renewing = false },
        )
    }
    if (confirmDelete && item != null) {
        ConfirmDialog(
            title = stringResource(R.string.delete_title),
            text = stringResource(R.string.delete_text, item.name),
            confirm = stringResource(R.string.delete),
            onConfirm = {
                confirmDelete = false
                onDelete()
            },
            onDismiss = { confirmDelete = false },
        )
    }
}

@Composable
private fun RenewDialog(item: Item, today: LocalDate, onRenew: (LocalDate) -> Unit, onDismiss: () -> Unit) {
    var day by rememberSaveable { mutableLongStateOf(item.suggestedRenewal(today).toEpochDay()) }
    val date = LocalDate.ofEpochDay(day)
    val valid = date.isAfter(item.expiryDate)
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.renew_title)) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                Text(stringResource(R.string.renew_text), Modifier.padding(bottom = 12.dp))
                DateButton(
                    day,
                    R.string.new_end_date,
                    if (valid) null else stringResource(R.string.error_renew, formatDate(item.expiryDate)),
                    onChange = { day = it },
                )
            }
        },
        confirmButton = { TextButton({ onRenew(date) }, enabled = valid) { Text(stringResource(R.string.renew)) } },
        dismissButton = { TextButton(onDismiss) { Text(stringResource(R.string.cancel)) } },
    )
}

@Composable
private fun StatusPanel(item: Item, today: LocalDate) {
    val status = item.status(today)
    val colors = statusColors(status)
    Surface(
        Modifier.fillMaxWidth().padding(vertical = 14.dp),
        RoundedCornerShape(24.dp),
        colors.soft,
        colors.onSoft,
    ) {
        Column(Modifier.padding(18.dp)) {
            Text(timeLeftText(item.expiryDate, today), style = MaterialTheme.typography.headlineMedium)
            Text(
                stringResource(
                    when (status) {
                        ItemStatus.EXPIRED -> R.string.expired_panel
                        ItemStatus.SOON -> R.string.group_soon
                        ItemStatus.ACTIVE -> R.string.status_active
                    },
                ),
            )
            val progress = item.progress(today)
            if (progress != null) {
                LinearProgressIndicator(
                    progress = { progress },
                    modifier = Modifier.fillMaxWidth().padding(top = 14.dp, bottom = 8.dp).height(10.dp),
                    color = colors.onSoft,
                    trackColor = colors.onSoft.copy(alpha = 0.2f),
                    drawStopIndicator = { },
                )
            }
            FlowRow(Modifier.fillMaxWidth(), Arrangement.SpaceBetween) {
                val style = MaterialTheme.typography.bodyMedium
                item.startDate?.let {
                    Text(stringResource(R.string.started_on, formatDate(it)), Modifier.padding(end = 12.dp), style = style)
                }
                Text(stringResource(R.string.ends_on, formatDate(item.expiryDate)), style = style)
            }
        }
    }
}

@Composable
private fun Photos(item: Item, store: PhotoStore, onPhoto: (Int) -> Unit) {
    SectionTitle(stringResource(R.string.photos))
    FlowRow(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item.photos.forEachIndexed { index, name ->
            StoredPhoto(
                store,
                name,
                stringResource(R.string.photo_number, index + 1, item.photos.size),
                Modifier.size(84.dp, 104.dp).photoShape().clickable { onPhoto(index) },
            )
        }
    }
}

@Composable
private fun Details(item: Item) {
    val clipboard = LocalClipboard.current
    val scope = rememberCoroutineScope()
    SectionTitle(stringResource(R.string.details))
    DetailRow(R.string.brand, item.brand)
    DetailRow(R.string.shop, item.shop)
    val price = item.priceMinor
    if (price != null) DetailRow(R.string.price, Money.format(price, item.currency ?: Money.defaultCurrency()))
    DetailRow(R.string.serial, item.serialNumber) {
        IconButton(
            onClick = {
                scope.launch { clipboard.setClipEntry(ClipEntry(ClipData.newPlainText("serial", item.serialNumber))) }
            },
        ) { Icon(painterResource(R.drawable.ic_copy), stringResource(R.string.copy_serial)) }
    }
    val reminders = ReminderRules.CHOICES.filter { it in item.reminders }.map { stringResource(reminderLabel(it)) }
    DetailRow(R.string.reminders, reminders.joinToString(", ").ifEmpty { stringResource(R.string.reminders_off) })
    if (item.notes.isNotBlank()) {
        SectionTitle(stringResource(R.string.notes))
        SelectionContainer { Text(item.notes) }
    }
}

@Composable
private fun DetailRow(label: Int, value: String, action: (@Composable () -> Unit)? = null) {
    if (value.isBlank()) return
    Row(
        Modifier.fillMaxWidth().heightIn(min = 48.dp).padding(vertical = 6.dp),
        Arrangement.spacedBy(12.dp),
        Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(
                stringResource(label),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                style = MaterialTheme.typography.bodyMedium,
            )
            Text(value, style = MaterialTheme.typography.titleMedium)
        }
        action?.invoke()
    }
    HorizontalDivider()
}

@Composable
fun PhotoViewerScreen(photos: List<String>, start: Int, store: PhotoStore, onBack: () -> Unit) {
    Box(Modifier.fillMaxSize().background(Color.Black)) {
        if (photos.isNotEmpty()) {
            val pager = rememberPagerState(start.coerceIn(photos.indices)) { photos.size }
            HorizontalPager(pager) { page ->
                ZoomBox(active = pager.currentPage == page) {
                    StoredPhoto(
                        store,
                        photos[page],
                        stringResource(R.string.photo_number, page + 1, photos.size),
                        Modifier.fillMaxSize(),
                        maxSide = PhotoStore.MAX_SIDE,
                        contentScale = ContentScale.Fit,
                    )
                }
            }
        }
        IconButton(
            onBack,
            Modifier.safeDrawingPadding().padding(8.dp),
            colors = IconButtonDefaults.iconButtonColors(Color(0x99000000), Color.White),
        ) { Icon(painterResource(R.drawable.ic_close), stringResource(R.string.close)) }
    }
}

/** Pinch or double-tap to zoom. One finger still swipes between photos until zoomed in. */
@Composable
private fun ZoomBox(active: Boolean, content: @Composable () -> Unit) {
    var scale by remember { mutableFloatStateOf(1f) }
    var offset by remember { mutableStateOf(Offset.Zero) }
    LaunchedEffect(active) {
        if (!active) {
            scale = 1f
            offset = Offset.Zero
        }
    }
    Box(
        Modifier.fillMaxSize()
            .pointerInput(Unit) {
                detectTapGestures(
                    onDoubleTap = {
                        scale = if (scale > 1f) 1f else 2.5f
                        offset = Offset.Zero
                    },
                )
            }
            .pointerInput(Unit) {
                awaitEachGesture {
                    awaitFirstDown(requireUnconsumed = false)
                    do {
                        val event = awaitPointerEvent()
                        if (scale > 1f || event.changes.size > 1) {
                            scale = (scale * event.calculateZoom()).coerceIn(1f, 6f)
                            val limitX = size.width * (scale - 1) / 2
                            val limitY = size.height * (scale - 1) / 2
                            val moved = offset + event.calculatePan()
                            offset = Offset(moved.x.coerceIn(-limitX, limitX), moved.y.coerceIn(-limitY, limitY))
                            event.changes.forEach { if (it.positionChanged()) it.consume() }
                        }
                    } while (event.changes.any { it.pressed })
                }
            }
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
                translationX = offset.x
                translationY = offset.y
            },
    ) { content() }
}
