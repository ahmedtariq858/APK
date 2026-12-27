package io.github.ahmedtariq858.coverdate.ui.edit

import android.content.ActivityNotFoundException
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.PressInteraction
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExposedDropdownMenu
import androidx.compose.material3.ExposedDropdownMenuAnchorType
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import io.github.ahmedtariq858.coverdate.R
import io.github.ahmedtariq858.coverdate.data.PhotoStore
import io.github.ahmedtariq858.coverdate.domain.Category
import io.github.ahmedtariq858.coverdate.domain.DurationUnit
import io.github.ahmedtariq858.coverdate.domain.Item
import io.github.ahmedtariq858.coverdate.ui.components.ConfirmDialog
import io.github.ahmedtariq858.coverdate.ui.components.DateLeaf
import io.github.ahmedtariq858.coverdate.ui.components.IconAction
import io.github.ahmedtariq858.coverdate.ui.components.InfoBox
import io.github.ahmedtariq858.coverdate.ui.components.ReminderChips
import io.github.ahmedtariq858.coverdate.ui.components.SectionTitle
import io.github.ahmedtariq858.coverdate.ui.components.StoredPhoto
import io.github.ahmedtariq858.coverdate.ui.components.formatDate
import io.github.ahmedtariq858.coverdate.ui.components.label
import io.github.ahmedtariq858.coverdate.ui.components.photoShape
import io.github.ahmedtariq858.coverdate.ui.components.readableWidth
import kotlinx.coroutines.launch
import java.time.LocalDate

private const val DAY_MILLIS = 86_400_000L

@Composable
fun EditScreen(state: EditState, viewModel: EditViewModel, photoStore: PhotoStore, today: LocalDate, onClose: () -> Unit) {
    val draft = state.draft
    val snackbar = remember { SnackbarHostState() }
    var askDiscard by rememberSaveable { mutableStateOf(false) }
    val photoFailed = stringResource(R.string.photo_failed)

    val leave = {
        if (state.changed) {
            askDiscard = true
        } else {
            onClose()
        }
    }
    BackHandler(enabled = state.changed && state.savedId == null) { askDiscard = true }
    LaunchedEffect(state.photoFailed) {
        if (state.photoFailed) {
            snackbar.showSnackbar(photoFailed)
            viewModel.photoMessageShown()
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(if (draft?.id == 0L) R.string.add_item else R.string.edit_item)) },
                navigationIcon = { IconAction(R.drawable.ic_close, R.string.close, onClick = leave) },
                actions = {
                    Button(viewModel::save, Modifier.padding(end = 8.dp), enabled = draft != null && !state.busy) {
                        Text(stringResource(R.string.save))
                    }
                },
            )
        },
        snackbarHost = { SnackbarHost(snackbar) },
    ) { padding ->
        Box(
            Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding).imePadding(),
            contentAlignment = Alignment.TopCenter,
        ) {
            if (draft != null) {
                val scroll = rememberScrollState()
                // The name and dates are near the top, so bring their messages into view.
                LaunchedEffect(state.problems.isNotEmpty(), state.saveFailed) {
                    val top = state.saveFailed || state.problems.any { it != Problem.PRICE }
                    if (top) scroll.animateScrollTo(0)
                }
                Column(
                    Modifier.readableWidth().verticalScroll(scroll).padding(16.dp, 4.dp, 16.dp, 40.dp),
                    Arrangement.spacedBy(12.dp),
                ) {
                    if (state.saveFailed) {
                        InfoBox(
                            stringResource(R.string.save_failed_text),
                            Modifier.semantics { liveRegion = LiveRegionMode.Assertive },
                            stringResource(R.string.save_failed_title),
                            MaterialTheme.colorScheme.errorContainer,
                            MaterialTheme.colorScheme.onErrorContainer,
                        )
                    }
                    Form(state, draft, viewModel, photoStore, today) { scopeMessage -> snackbar.showSnackbar(scopeMessage) }
                }
            }
        }
    }

    if (askDiscard) {
        ConfirmDialog(
            title = stringResource(R.string.discard_title),
            text = stringResource(R.string.discard_text),
            confirm = stringResource(R.string.discard),
            dismiss = stringResource(R.string.keep_editing),
            onConfirm = {
                askDiscard = false
                viewModel.discard()
                onClose()
            },
            onDismiss = { askDiscard = false },
        )
    }
}

@Composable
private fun Form(
    state: EditState,
    draft: Draft,
    viewModel: EditViewModel,
    photoStore: PhotoStore,
    today: LocalDate,
    showMessage: suspend (String) -> Unit,
) {
    val problems = state.problems
    TextInput(
        draft.name,
        { text -> viewModel.edit { it.copy(name = text.take(Item.MAX_NAME_LENGTH)) } },
        R.string.name,
        error = if (Problem.NAME in problems) R.string.error_name else null,
        placeholder = R.string.name_hint,
    )
    Dropdown(
        stringResource(R.string.category),
        Category.entries,
        draft.category,
        { stringResource(it.label) },
        { choice -> viewModel.edit { it.copy(category = choice) } },
    )

    SectionTitle(stringResource(R.string.when_end))
    SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
        listOf(true to R.string.know_length, false to R.string.know_date).forEachIndexed { index, (byLength, label) ->
            SegmentedButton(
                selected = draft.byLength == byLength,
                onClick = { viewModel.setByLength(byLength) },
                shape = SegmentedButtonDefaults.itemShape(index, 2),
                icon = { },
            ) { Text(stringResource(label)) }
        }
    }
    if (draft.byLength) {
        DateField(
            draft.startDay, R.string.start_date,
            if (Problem.START in problems) R.string.error_start else null,
            onChange = { day -> viewModel.edit { it.copy(startDay = day) } },
        )
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            TextInput(
                draft.length,
                { text -> viewModel.edit { it.copy(length = text.filter(Char::isDigit).take(3)) } },
                R.string.length,
                Modifier.weight(1f),
                error = if (Problem.LENGTH in problems) R.string.error_length else null,
                keyboard = KeyboardType.Number,
            )
            Dropdown(
                stringResource(R.string.unit),
                DurationUnit.entries,
                draft.unit,
                { stringResource(if (it == DurationUnit.MONTHS) R.string.months else R.string.years) },
                { choice -> viewModel.edit { it.copy(unit = choice) } },
                Modifier.weight(1f),
            )
        }
    } else {
        DateField(
            draft.endDay, R.string.end_date,
            when {
                Problem.END in problems -> R.string.error_end
                Problem.END_BEFORE_START in problems -> R.string.error_end_before_start
                else -> null
            },
            onChange = { day -> viewModel.edit { it.copy(endDay = day) } },
        )
        DateField(
            draft.startDay, R.string.start_date_optional, null,
            onChange = { day -> viewModel.edit { it.copy(startDay = day) } },
            onClear = { viewModel.edit { it.copy(startDay = null) } },
        )
    }
    EndPreview(draft, today)

    PhotoSection(state, draft, viewModel, photoStore, showMessage)

    SectionTitle(stringResource(R.string.remind_me))
    ReminderChips(draft.reminders) { chosen -> viewModel.edit { it.copy(reminders = chosen) } }

    MoreDetails(draft, problems, viewModel)
}

@Composable
private fun EndPreview(draft: Draft, today: LocalDate) {
    Surface(Modifier.fillMaxWidth(), RoundedCornerShape(16.dp), MaterialTheme.colorScheme.surfaceVariant) {
        val end = draft.end
        if (end == null) {
            Text(
                stringResource(R.string.end_unknown),
                Modifier.padding(14.dp),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                style = MaterialTheme.typography.bodyMedium,
            )
        } else {
            Row(Modifier.padding(12.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
                DateLeaf(end, Item(name = "", category = Category.OTHER, expiryDate = end).status(today))
                Column {
                    Text(stringResource(R.string.covered_until))
                    Text(formatDate(end), style = MaterialTheme.typography.titleMedium)
                    if (end < today) {
                        Text(stringResource(R.string.already_expired), style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }
        }
    }
}

@Composable
private fun PhotoSection(
    state: EditState,
    draft: Draft,
    viewModel: EditViewModel,
    photoStore: PhotoStore,
    showMessage: suspend (String) -> Unit,
) {
    val room = Item.MAX_PHOTOS - draft.photos.size
    val scope = rememberCoroutineScope()
    val noCamera = stringResource(R.string.no_camera)
    val noFiles = stringResource(R.string.no_file_app)
    val camera = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture(), viewModel::onCameraResult)
    // Android needs a limit of at least 2 here. The view model enforces the real limit.
    val gallery = rememberLauncherForActivityResult(
        ActivityResultContracts.PickMultipleVisualMedia(Item.MAX_PHOTOS),
    ) { if (it.isNotEmpty()) viewModel.addPhotos(it) }

    SectionTitle(stringResource(R.string.photos))
    if (draft.photos.isNotEmpty()) {
        FlowRow(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            draft.photos.forEachIndexed { index, name ->
                Box {
                    StoredPhoto(
                        photoStore, name,
                        stringResource(R.string.photo_number, index + 1, draft.photos.size),
                        Modifier.padding(top = 8.dp, end = 8.dp).size(84.dp, 104.dp).photoShape(),
                    )
                    FilledIconButton(
                        { viewModel.edit { it.copy(photos = it.photos - name) } },
                        Modifier.align(Alignment.TopEnd).size(32.dp),
                        colors = IconButtonDefaults.filledIconButtonColors(
                            MaterialTheme.colorScheme.inverseSurface,
                            MaterialTheme.colorScheme.inverseOnSurface,
                        ),
                    ) {
                        Icon(
                            painterResource(R.drawable.ic_close),
                            stringResource(R.string.remove_photo, index + 1),
                            Modifier.size(16.dp),
                        )
                    }
                }
            }
        }
    }
    if (room > 0) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            PhotoButton(R.drawable.ic_camera, R.string.camera, !state.busy, Modifier.weight(1f)) {
                try {
                    camera.launch(viewModel.newCameraPhoto())
                } catch (_: ActivityNotFoundException) {
                    viewModel.onCameraResult(false)
                    scope.launch { showMessage(noCamera) }
                }
            }
            PhotoButton(R.drawable.ic_image, R.string.gallery, !state.busy, Modifier.weight(1f)) {
                try {
                    gallery.launch(PickVisualMediaRequest(PickVisualMedia.ImageOnly))
                } catch (_: ActivityNotFoundException) {
                    scope.launch { showMessage(noFiles) }
                }
            }
        }
    } else {
        Text(stringResource(R.string.max_photos), style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
private fun PhotoButton(icon: Int, label: Int, enabled: Boolean, modifier: Modifier, onClick: () -> Unit) {
    FilledTonalButton(onClick, modifier.heightIn(min = 48.dp), enabled = enabled) {
        Icon(painterResource(icon), null)
        Text(stringResource(label), Modifier.padding(start = 8.dp))
    }
}

@Composable
private fun MoreDetails(draft: Draft, problems: Set<Problem>, viewModel: EditViewModel) {
    var open by rememberSaveable { mutableStateOf(draft.id != 0L) }
    LaunchedEffect(problems) { if (Problem.PRICE in problems) open = true }
    TextButton({ open = !open }) { Text(stringResource(R.string.more_details)) }
    if (!open) return
    TextInput(draft.brand, { text -> viewModel.edit { it.copy(brand = text.take(100)) } }, R.string.brand)
    TextInput(draft.shop, { text -> viewModel.edit { it.copy(shop = text.take(100)) } }, R.string.shop)
    TextInput(
        draft.price,
        { text -> viewModel.edit { it.copy(price = text.take(16)) } },
        R.string.price_in,
        labelText = stringResource(R.string.price_in, draft.currency),
        error = if (Problem.PRICE in problems) R.string.error_price else null,
        keyboard = KeyboardType.Decimal,
    )
    TextInput(
        draft.serial,
        { text -> viewModel.edit { it.copy(serial = text.take(100)) } },
        R.string.serial,
        capitals = KeyboardCapitalization.Characters,
    )
    TextInput(
        draft.notes,
        { text -> viewModel.edit { it.copy(notes = text.take(2000)) } },
        R.string.notes,
        singleLine = false,
    )
}

@Composable
private fun TextInput(
    value: String,
    onChange: (String) -> Unit,
    label: Int,
    modifier: Modifier = Modifier,
    labelText: String = stringResource(label),
    error: Int? = null,
    placeholder: Int? = null,
    keyboard: KeyboardType = KeyboardType.Text,
    capitals: KeyboardCapitalization = KeyboardCapitalization.Sentences,
    singleLine: Boolean = true,
) {
    OutlinedTextField(
        value,
        onChange,
        modifier.fillMaxWidth(),
        label = { Text(labelText) },
        placeholder = placeholder?.let { { Text(stringResource(it)) } },
        isError = error != null,
        supportingText = error?.let { { Text(stringResource(it)) } },
        keyboardOptions = KeyboardOptions(capitals, keyboardType = keyboard),
        singleLine = singleLine,
        minLines = if (singleLine) 1 else 3,
        shape = RoundedCornerShape(12.dp),
    )
}

@Composable
private fun <T> Dropdown(
    label: String,
    options: List<T>,
    selected: T,
    text: @Composable (T) -> String,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier,
) {
    var open by remember { mutableStateOf(false) }
    ExposedDropdownMenuBox(open, { open = it }, modifier) {
        OutlinedTextField(
            text(selected),
            { },
            Modifier.fillMaxWidth().menuAnchor(ExposedDropdownMenuAnchorType.PrimaryNotEditable),
            readOnly = true,
            label = { Text(label) },
            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(open) },
            singleLine = true,
            shape = RoundedCornerShape(12.dp),
        )
        ExposedDropdownMenu(open, { open = false }) {
            options.forEach { option ->
                DropdownMenuItem(
                    { Text(text(option)) },
                    {
                        onSelect(option)
                        open = false
                    },
                )
            }
        }
    }
}

@Composable
private fun DateField(
    day: Long?,
    label: Int,
    error: Int?,
    onChange: (Long) -> Unit,
    onClear: (() -> Unit)? = null,
) {
    var picking by rememberSaveable { mutableStateOf(false) }
    val interactions = remember { MutableInteractionSource() }
    LaunchedEffect(interactions) {
        interactions.interactions.collect { if (it is PressInteraction.Release) picking = true }
    }
    OutlinedTextField(
        day?.let { formatDate(LocalDate.ofEpochDay(it)) }.orEmpty(),
        { },
        Modifier.fillMaxWidth(),
        readOnly = true,
        label = { Text(stringResource(label)) },
        placeholder = { Text(stringResource(R.string.choose_date)) },
        trailingIcon = {
            Row {
                if (onClear != null && day != null) IconAction(R.drawable.ic_close, R.string.clear_date, onClick = onClear)
                IconAction(R.drawable.ic_calendar, R.string.choose_date) { picking = true }
            }
        },
        isError = error != null,
        supportingText = error?.let { { Text(stringResource(it)) } },
        singleLine = true,
        interactionSource = interactions,
        shape = RoundedCornerShape(12.dp),
    )
    if (picking) {
        val picker = rememberDatePickerState(
            initialSelectedDateMillis = (day ?: LocalDate.now().toEpochDay()) * DAY_MILLIS,
            yearRange = 1950..2150,
        )
        DatePickerDialog(
            onDismissRequest = { picking = false },
            confirmButton = {
                TextButton(
                    {
                        // The picker works in UTC midnights, so this is always a whole day.
                        picker.selectedDateMillis?.let { onChange(Math.floorDiv(it, DAY_MILLIS)) }
                        picking = false
                    },
                    enabled = picker.selectedDateMillis != null,
                ) { Text(stringResource(R.string.ok)) }
            },
            dismissButton = { TextButton({ picking = false }) { Text(stringResource(R.string.cancel)) } },
        ) { DatePicker(picker) }
    }
}
