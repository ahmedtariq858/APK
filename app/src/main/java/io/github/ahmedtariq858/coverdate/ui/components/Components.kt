package io.github.ahmedtariq858.coverdate.ui.components

import android.graphics.Bitmap
import android.util.LruCache
import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalLocale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import io.github.ahmedtariq858.coverdate.R
import io.github.ahmedtariq858.coverdate.data.PhotoStore
import io.github.ahmedtariq858.coverdate.domain.ItemStatus
import io.github.ahmedtariq858.coverdate.domain.ReminderRules
import io.github.ahmedtariq858.coverdate.ui.theme.statusColors
import java.time.LocalDate
import java.time.format.DateTimeFormatter

@Composable
fun IconAction(@DrawableRes icon: Int, @StringRes label: Int, modifier: Modifier = Modifier, onClick: () -> Unit) {
    IconButton(onClick, modifier) { Icon(painterResource(icon), stringResource(label)) }
}

/** A titled screen with a back arrow and scrolling content, used by the simple screens. */
@Composable
fun PlainScreen(@StringRes title: Int, onBack: () -> Unit, content: @Composable ColumnScope.() -> Unit) {
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(title)) },
                navigationIcon = { IconAction(R.drawable.ic_back, R.string.back, onClick = onBack) },
            )
        },
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.TopCenter) {
            Column(
                Modifier.readableWidth().verticalScroll(rememberScrollState()).padding(16.dp, 4.dp, 16.dp, 32.dp),
                content = content,
            )
        }
    }
}

/** Stops lines becoming too long on tablets and in landscape. */
fun Modifier.readableWidth() = this.widthIn(max = 640.dp).fillMaxWidth()

@Composable
fun SectionTitle(text: String, modifier: Modifier = Modifier) {
    Text(
        text,
        modifier.padding(top = 18.dp, bottom = 6.dp).semantics { heading() },
        style = MaterialTheme.typography.titleSmall,
    )
}

/**
 * The tear-off calendar leaf. Screen readers skip it because the same date is always written
 * next to it or described by the time left.
 */
@Composable
fun DateLeaf(date: LocalDate, status: ItemStatus, modifier: Modifier = Modifier, large: Boolean = false) {
    val colors = statusColors(status)
    val month = DateTimeFormatter.ofPattern("MMM", LocalLocale.current.platformLocale).format(date)
    val shape = RoundedCornerShape(if (large) 12.dp else 9.dp)
    Surface(
        modifier.width(if (large) 78.dp else 54.dp).clearAndSetSemantics { },
        shape = shape,
        color = if (large) Color.White else MaterialTheme.colorScheme.surface,
        contentColor = if (large) Color(0xFF14161F) else MaterialTheme.colorScheme.onSurface,
        border = if (large) null else BorderStroke(1.5.dp, colors.strong),
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            val type = MaterialTheme.typography
            Text(
                month,
                Modifier.fillMaxWidth().background(colors.strong).padding(vertical = 3.dp),
                color = colors.onStrong,
                style = (if (large) type.labelLarge else type.labelMedium).copy(fontWeight = FontWeight.Bold),
                textAlign = TextAlign.Center,
                maxLines = 1,
            )
            Text(
                date.dayOfMonth.toString(),
                style = (if (large) type.headlineLarge else type.titleLarge).copy(fontWeight = FontWeight.ExtraBold),
                maxLines = 1,
            )
            Text(date.year.toString(), Modifier.padding(bottom = 4.dp), style = type.labelSmall, maxLines = 1)
        }
    }
}

@Composable
fun LinkRow(title: String, onClick: () -> Unit, modifier: Modifier = Modifier, subtitle: String? = null) {
    Column(modifier.fillMaxWidth().clickable(role = Role.Button, onClick = onClick)) {
        Row(
            Modifier.heightIn(min = 64.dp).padding(vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleMedium)
                if (subtitle != null) {
                    Text(
                        subtitle,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        style = MaterialTheme.typography.bodyMedium,
                    )
                }
            }
            Icon(painterResource(R.drawable.ic_next), null)
        }
        HorizontalDivider()
    }
}

@Composable
fun ReminderChips(selected: Set<Int>, onChange: (Set<Int>) -> Unit) {
    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        ReminderRules.CHOICES.forEach { days ->
            val on = days in selected
            FilterChip(
                selected = on,
                onClick = { onChange(if (on) selected - days else selected + days) },
                label = { Text(stringResource(reminderLabel(days))) },
            )
        }
    }
}

@Composable
fun ConfirmDialog(
    title: String,
    text: String,
    confirm: String,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
    dismiss: String = stringResource(R.string.cancel),
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = { Text(text) },
        confirmButton = {
            TextButton(onConfirm) { Text(confirm, color = MaterialTheme.colorScheme.error) }
        },
        dismissButton = { TextButton(onDismiss) { Text(dismiss) } },
    )
}

/** A dialog with one choice from a list. */
@Composable
fun <T> ChoiceDialog(
    title: String,
    options: List<T>,
    selected: T,
    label: @Composable (T) -> String,
    onSelect: (T) -> Unit,
    onDismiss: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            val start = (options.indexOf(selected) - 2).coerceAtLeast(0)
            val state = androidx.compose.foundation.lazy.rememberLazyListState(start)
            androidx.compose.foundation.lazy.LazyColumn(state = state) {
                items(options.size) { index ->
                    val option = options[index]
                    Row(
                        Modifier.fillMaxWidth().heightIn(min = 48.dp)
                            .selectable(option == selected, role = Role.RadioButton) { onSelect(option) },
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        RadioButton(option == selected, null)
                        Text(label(option), style = MaterialTheme.typography.bodyLarge)
                    }
                }
            }
        },
        confirmButton = { TextButton(onDismiss) { Text(stringResource(R.string.cancel)) } },
    )
}

private val thumbnails = object : LruCache<String, Bitmap>(16 * 1024 * 1024) {
    override fun sizeOf(key: String, value: Bitmap) = value.allocationByteCount
}

private sealed interface PhotoState {
    data object Loading : PhotoState
    data object Missing : PhotoState
    data class Ready(val bitmap: Bitmap) : PhotoState
}

/** Shows a stored photo, or a placeholder when the file is missing. */
@Composable
fun StoredPhoto(
    store: PhotoStore,
    name: String,
    description: String?,
    modifier: Modifier = Modifier,
    maxSide: Int = 400,
    contentScale: ContentScale = ContentScale.Crop,
) {
    val key = "$name@$maxSide"
    val state by produceState(thumbnails[key]?.let(PhotoState::Ready) ?: PhotoState.Loading, key) {
        if (value !is PhotoState.Ready) {
            val bitmap = store.load(name, maxSide)
            if (bitmap != null && maxSide <= 400) thumbnails.put(key, bitmap)
            value = if (bitmap == null) PhotoState.Missing else PhotoState.Ready(bitmap)
        }
    }
    when (val s = state) {
        is PhotoState.Ready -> Image(s.bitmap.asImageBitmap(), description, modifier, contentScale = contentScale)
        PhotoState.Loading -> Box(modifier.background(MaterialTheme.colorScheme.surfaceVariant))
        PhotoState.Missing -> Column(
            modifier.background(MaterialTheme.colorScheme.surfaceVariant).padding(6.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Icon(painterResource(R.drawable.ic_image), null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(
                stringResource(R.string.photo_missing),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                style = MaterialTheme.typography.labelSmall,
                textAlign = TextAlign.Center,
            )
        }
    }
}

/** A soft box for a message inside a screen. */
@Composable
fun InfoBox(
    text: String,
    modifier: Modifier = Modifier,
    title: String? = null,
    color: Color = MaterialTheme.colorScheme.surfaceVariant,
    contentColor: Color = MaterialTheme.colorScheme.onSurface,
    action: (@Composable () -> Unit)? = null,
) {
    Surface(modifier.fillMaxWidth(), RoundedCornerShape(16.dp), color, contentColor) {
        Column(Modifier.padding(PaddingValues(14.dp))) {
            if (title != null) Text(title, fontWeight = FontWeight.Bold)
            Text(text, style = MaterialTheme.typography.bodyMedium)
            action?.invoke()
        }
    }
}

fun Modifier.photoShape() = clip(RoundedCornerShape(12.dp))
