package com.guesttally.app.ui.components

import androidx.activity.compose.BackHandler
import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedIconButton
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.guesttally.app.R
import com.guesttally.app.ui.theme.ColorPair

@Composable
fun IconAction(@DrawableRes icon: Int, label: String, modifier: Modifier = Modifier, onClick: () -> Unit) {
    IconButton(onClick, modifier) { Icon(painterResource(icon), label) }
}

@Composable
fun BackArrow(onBack: () -> Unit) = IconAction(R.drawable.ic_back, stringResource(R.string.back), onClick = onBack)

/** Stops lines becoming too long on tablets and in landscape. */
fun Modifier.readableWidth() = this.widthIn(max = 640.dp).fillMaxWidth()

/** A screen with a title, a back arrow and scrolling content. */
@Composable
fun PlainScreen(
    title: String,
    onBack: () -> Unit,
    actions: @Composable RowScope.() -> Unit = {},
    bottom: (@Composable ColumnScope.() -> Unit)? = null,
    snackbar: @Composable () -> Unit = {},
    content: @Composable ColumnScope.() -> Unit,
) {
    Scaffold(
        topBar = { TopAppBar({ Text(title) }, navigationIcon = { BackArrow(onBack) }, actions = actions) },
        bottomBar = { if (bottom != null) BottomActions(bottom) },
        snackbarHost = snackbar,
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.TopCenter) {
            Column(
                Modifier.readableWidth().verticalScroll(rememberScrollState()).padding(16.dp, 4.dp, 16.dp, 32.dp),
                content = content,
            )
        }
    }
}

/** A form with a close button that asks before throwing away what was typed. */
@Composable
fun FormScreen(
    title: String,
    dirty: Boolean,
    onClose: () -> Unit,
    actions: @Composable RowScope.() -> Unit = {},
    bottom: @Composable ColumnScope.() -> Unit,
    snackbar: @Composable () -> Unit = {},
    showClose: Boolean = true,
    content: @Composable ColumnScope.() -> Unit,
) {
    val asking = rememberSaveable { mutableStateOf(false) }
    val close = { if (dirty) asking.value = true else onClose() }
    BackHandler(showClose, close)
    Scaffold(
        Modifier.imePadding(),
        topBar = {
            TopAppBar(
                { Text(title) },
                navigationIcon = { if (showClose) IconAction(R.drawable.ic_close, stringResource(R.string.close), onClick = close) },
                actions = actions,
            )
        },
        bottomBar = { BottomActions(bottom) },
        snackbarHost = snackbar,
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.TopCenter) {
            Column(
                Modifier.readableWidth().verticalScroll(rememberScrollState()).padding(16.dp, 4.dp, 16.dp, 24.dp),
                content = content,
            )
        }
    }
    if (asking.value) {
        ConfirmDialog(
            stringResource(R.string.discard_title), stringResource(R.string.discard_text), stringResource(R.string.discard),
            onConfirm = { asking.value = false; onClose() },
            onDismiss = { asking.value = false },
            dismiss = stringResource(R.string.keep_editing),
        )
    }
}

@Composable
private fun BottomActions(content: @Composable ColumnScope.() -> Unit) {
    Surface(Modifier.fillMaxWidth(), color = MaterialTheme.colorScheme.background) {
        Box(Modifier.navigationBarsPadding(), contentAlignment = Alignment.Center) {
            Column(
                Modifier.readableWidth().padding(16.dp, 8.dp, 16.dp, 12.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                content = content,
            )
        }
    }
}

@Composable
fun WideButton(text: String, enabled: Boolean = true, @DrawableRes icon: Int? = null, onClick: () -> Unit) {
    Button(onClick, Modifier.fillMaxWidth().heightIn(min = 52.dp), enabled = enabled) {
        if (icon != null) Icon(painterResource(icon), null, Modifier.padding(end = 8.dp))
        Text(text, style = MaterialTheme.typography.titleMedium)
    }
}

@Composable
fun SectionTitle(text: String, modifier: Modifier = Modifier) {
    Text(text, modifier.padding(top = 20.dp, bottom = 6.dp).semantics { heading() }, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold))
}

@Composable
fun Muted(text: String, modifier: Modifier = Modifier) {
    Text(text, modifier, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
}

@Composable
fun ErrorText(text: String?) {
    if (text == null) return
    Text(
        text, Modifier.padding(top = 4.dp).semantics { liveRegion = LiveRegionMode.Polite },
        color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium,
    )
}

/** A row that opens something. */
@Composable
fun LinkRow(
    title: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    subtitleColor: Color = MaterialTheme.colorScheme.onSurfaceVariant,
    @DrawableRes leading: Int? = null,
    trailing: @Composable () -> Unit = { Icon(painterResource(R.drawable.ic_next), null) },
) {
    Column(modifier.fillMaxWidth().clickable(role = Role.Button, onClick = onClick)) {
        Row(
            Modifier.heightIn(min = 60.dp).padding(vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (leading != null) Icon(painterResource(leading), null)
            Column(Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleMedium)
                if (subtitle != null) Text(subtitle, color = subtitleColor, style = MaterialTheme.typography.bodyMedium)
            }
            trailing()
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
    }
}

@Composable
fun CheckRow(text: String, checked: Boolean, subtitle: String? = null, onChange: (Boolean) -> Unit) {
    Column(Modifier.fillMaxWidth().toggleable(checked, role = Role.Checkbox, onValueChange = onChange)) {
        Row(Modifier.heightIn(min = 56.dp), horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
            Checkbox(checked, null)
            Column(Modifier.weight(1f).padding(vertical = 8.dp)) {
                Text(text, style = MaterialTheme.typography.titleMedium)
                if (subtitle != null) Muted(subtitle)
            }
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
    }
}

/** A label with minus and plus buttons. */
@Composable
fun Stepper(
    label: String,
    value: Int,
    modifier: Modifier = Modifier,
    range: IntRange = 0..Int.MAX_VALUE,
    onChange: (Int) -> Unit,
) {
    val format = rememberFormatter()
    FlowRow(
        modifier.fillMaxWidth().padding(vertical = 4.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        itemVerticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, Modifier.padding(end = 12.dp), style = MaterialTheme.typography.bodyLarge)
        Row(verticalAlignment = Alignment.CenterVertically) {
            RoundButton(R.drawable.ic_minus, stringResource(R.string.fewer, label), value > range.first) { onChange(-1) }
            Text(
                format.number(value),
                Modifier.widthIn(min = 52.dp).semantics { liveRegion = LiveRegionMode.Polite },
                style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center,
            )
            RoundButton(R.drawable.ic_add, stringResource(R.string.more_of, label), value < range.last) { onChange(1) }
        }
    }
}

@Composable
private fun RoundButton(icon: Int, label: String, enabled: Boolean, onClick: () -> Unit) {
    val color = LocalContentColor.current
    OutlinedIconButton(
        onClick, Modifier.size(48.dp), enabled = enabled, shape = CircleShape,
        border = BorderStroke(1.5.dp, color.copy(alpha = if (enabled) .7f else .25f)),
    ) { Icon(painterResource(icon), label) }
}

@Composable
fun <T> ChoiceChips(options: List<T>, selected: T, label: @Composable (T) -> String, onSelect: (T) -> Unit) {
    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        options.forEach { option ->
            Chip(label(option), option == selected) { onSelect(option) }
        }
    }
}

@Composable
fun Chip(text: String, selected: Boolean, onClick: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    FilterChip(
        selected, onClick, { Text(text, Modifier.padding(vertical = 6.dp), style = MaterialTheme.typography.labelLarge) },
        shape = RoundedCornerShape(12.dp),
        colors = FilterChipDefaults.filterChipColors(
            selectedContainerColor = colors.primary, selectedLabelColor = colors.onPrimary, labelColor = colors.onSurface,
        ),
    )
}

/** Fills with colour as [part] approaches [whole]. The numbers are always written nearby as well. */
@Composable
fun Meter(part: Float, modifier: Modifier = Modifier) {
    val color = LocalContentColor.current
    Box(modifier.fillMaxWidth().heightIn(min = 9.dp).clip(CircleShape).background(color.copy(alpha = .2f))) {
        Box(Modifier.fillMaxWidth(part.coerceIn(0f, 1f)).heightIn(min = 9.dp).clip(CircleShape).background(color))
    }
}

/** A coloured panel. Pass [onClick] to make the whole panel a button. */
@Composable
fun Panel(colors: ColorPair, modifier: Modifier = Modifier, onClick: (() -> Unit)? = null, content: @Composable ColumnScope.() -> Unit) {
    val shape = RoundedCornerShape(22.dp)
    val body: @Composable () -> Unit = { Column(Modifier.padding(18.dp, 14.dp), content = content) }
    if (onClick == null) {
        Surface(modifier.fillMaxWidth(), shape, colors.container, colors.content, content = body)
    } else {
        Surface(onClick, modifier.fillMaxWidth(), shape = shape, color = colors.container, contentColor = colors.content, content = body)
    }
}

@Composable
fun Note(text: String, colors: ColorPair, @DrawableRes icon: Int, modifier: Modifier = Modifier) {
    Surface(modifier.fillMaxWidth(), RoundedCornerShape(14.dp), colors.container, colors.content) {
        Row(Modifier.padding(14.dp, 12.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
            Icon(painterResource(icon), null)
            Text(text, style = MaterialTheme.typography.bodyLarge)
        }
    }
}

@Composable
fun Empty(@StringRes title: Int, @StringRes text: Int, modifier: Modifier = Modifier, action: @Composable () -> Unit = {}) {
    Column(
        modifier.fillMaxWidth().padding(12.dp, 28.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Alpona(Modifier.size(170.dp))
        Text(stringResource(title), Modifier.semantics { heading() }, style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center)
        Text(
            stringResource(text), Modifier.widthIn(max = 300.dp), MaterialTheme.colorScheme.onSurfaceVariant,
            style = MaterialTheme.typography.bodyLarge, textAlign = TextAlign.Center,
        )
        action()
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
    danger: Boolean = true,
    onDismissRequest: () -> Unit = onDismiss,
) {
    AlertDialog(
        onDismissRequest = onDismissRequest,
        title = { Text(title) },
        text = { Text(text) },
        confirmButton = {
            TextButton(onConfirm) { Text(confirm, color = if (danger) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary) }
        },
        dismissButton = { TextButton(onDismiss) { Text(dismiss) } },
    )
}

/** One choice from a list. */
@Composable
fun <T> ChoiceDialog(
    title: String, options: List<T>, selected: T, label: @Composable (T) -> String, onSelect: (T) -> Unit, onDismiss: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            LazyColumn {
                items(options.size) { index ->
                    val option = options[index]
                    Row(
                        Modifier.fillMaxWidth().heightIn(min = 48.dp)
                            .selectable(option == selected, role = Role.RadioButton) { onSelect(option) },
                        Arrangement.spacedBy(12.dp), Alignment.CenterVertically,
                    ) {
                        RadioButton(option == selected, null)
                        Text(label(option), Modifier.padding(vertical = 6.dp), style = MaterialTheme.typography.bodyLarge)
                    }
                }
            }
        },
        confirmButton = { TextButton(onDismiss) { Text(stringResource(R.string.cancel)) } },
    )
}

fun Modifier.label(text: String) = semantics { contentDescription = text }
