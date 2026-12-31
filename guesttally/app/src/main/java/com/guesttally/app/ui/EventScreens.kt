package com.guesttally.app.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.guesttally.app.R
import com.guesttally.app.domain.EventFunction
import com.guesttally.app.domain.PlanDetails
import com.guesttally.app.domain.PlanType
import com.guesttally.app.domain.Problem
import com.guesttally.app.ui.components.Alpona
import com.guesttally.app.ui.components.CancelAndConfirm
import com.guesttally.app.ui.components.CheckRow
import com.guesttally.app.ui.components.ChoiceChips
import com.guesttally.app.ui.components.ConfirmDialog
import com.guesttally.app.ui.components.DateField
import com.guesttally.app.ui.components.ErrorText
import com.guesttally.app.ui.components.FormScreen
import com.guesttally.app.ui.components.IconAction
import com.guesttally.app.ui.components.Muted
import com.guesttally.app.ui.components.Panel
import com.guesttally.app.ui.components.PlainScreen
import com.guesttally.app.ui.components.SectionTitle
import com.guesttally.app.ui.components.Sheet
import com.guesttally.app.ui.components.TableArt
import com.guesttally.app.ui.components.TextInput
import com.guesttally.app.ui.components.TimeField
import com.guesttally.app.ui.components.WideButton
import com.guesttally.app.ui.theme.functionColors

@Composable
fun OnboardingScreen(onDone: () -> Unit) {
    var second by rememberSaveable { mutableStateOf(false) }
    BackHandler(second) { second = false }
    Column(Modifier.fillMaxSize().safeDrawingPadding().padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        TextButton(onDone, Modifier.align(Alignment.End).heightIn(min = 48.dp)) { Text(stringResource(R.string.skip)) }
        Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
            Column(
                Modifier.widthIn(max = 420.dp).verticalScroll(rememberScrollState()),
                Arrangement.spacedBy(14.dp), Alignment.CenterHorizontally,
            ) {
                if (second) {
                    Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                        TableArt(9, 10, Modifier.size(120.dp))
                        TableArt(6, 8, Modifier.size(120.dp))
                    }
                } else {
                    Alpona(Modifier.size(250.dp))
                }
                Text(
                    stringResource(if (second) R.string.welcome2_title else R.string.welcome1_title), Modifier.semantics { heading() },
                    style = MaterialTheme.typography.headlineMedium, textAlign = TextAlign.Center,
                )
                Text(
                    stringResource(if (second) R.string.welcome2_text else R.string.welcome1_text), color = MaterialTheme.colorScheme.onSurfaceVariant,
                    style = MaterialTheme.typography.bodyLarge, textAlign = TextAlign.Center,
                )
            }
        }
        Box(Modifier.widthIn(max = 420.dp).padding(top = 12.dp)) {
            WideButton(stringResource(if (second) R.string.start_planning else R.string.next)) { if (second) onDone() else second = true }
        }
    }
}

private fun templates(type: PlanType) = when (type) {
    PlanType.WEDDING -> listOf(R.string.fn_holud, R.string.fn_wedding, R.string.fn_boubhat)
    PlanType.BIRTHDAY -> listOf(R.string.fn_birthday)
    PlanType.OTHER -> listOf(R.string.fn_main)
}

/** [first] is true when there is no event yet, so there is nothing to close and go back to. */
@Composable
fun CreatePlanScreen(vm: CreatePlanViewModel, first: Boolean, onClose: () -> Unit, onRestore: () -> Unit, onSaved: (Long) -> Unit) {
    val d = vm.draft ?: return
    val names = templates(d.type).map { stringResource(it) }
    FormScreen(
        stringResource(R.string.new_event), vm.dirty, onClose, showClose = !first,
        bottom = {
            WideButton(stringResource(R.string.create_event), !vm.saving) { vm.save(names, onSaved) }
            if (first) TextButton(onRestore, Modifier.heightIn(min = 48.dp)) { Text(stringResource(R.string.have_backup)) }
        },
    ) {
        SectionTitle(stringResource(R.string.what_planning))
        ChoiceChips(
            PlanType.entries, d.type,
            { stringResource(when (it) { PlanType.WEDDING -> R.string.type_wedding; PlanType.BIRTHDAY -> R.string.type_birthday; PlanType.OTHER -> R.string.other }) },
            vm::chooseType,
        )
        TextInput(
            d.name, stringResource(R.string.name), { v -> vm.edit { it?.copy(name = v) } },
            placeholder = if (d.type == PlanType.WEDDING) stringResource(R.string.name_example) else null,
            error = if (Problem.NO_NAME in vm.problems) stringResource(R.string.enter_name) else null,
        )
        SectionTitle(stringResource(R.string.functions))
        ErrorText(if (Problem.NO_FUNCTION in vm.problems) stringResource(R.string.choose_function) else null)
        names.forEachIndexed { i, name ->
            CheckRow(name, i in d.chosen) { on -> vm.edit { it?.copy(chosen = if (on) it.chosen + i else it.chosen - i) } }
            if (i in d.chosen) {
                DateField(
                    d.days[i], stringResource(R.string.date_of, name),
                    { day -> vm.edit { it?.copy(days = if (day == null) it.days - i else it.days + (i to day)) } },
                )
            }
        }
        Muted(stringResource(R.string.functions_later), Modifier.padding(top = 10.dp))
    }
    SaveFailedDialog(vm.saveFailed) { vm.saveFailed = false }
}

@Composable
fun EventScreen(
    details: PlanDetails, onBack: () -> Unit, onRename: (String) -> Unit, onFunction: (Long) -> Unit, onDelete: () -> Unit, snackbar: @Composable () -> Unit,
) {
    var renaming by rememberSaveable { mutableStateOf(false) }
    var deleting by rememberSaveable { mutableStateOf(false) }
    PlainScreen(stringResource(R.string.event_details), onBack, snackbar = snackbar) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(details.plan.name, Modifier.weight(1f), style = MaterialTheme.typography.headlineSmall)
            IconAction(R.drawable.ic_edit, stringResource(R.string.event_name)) { renaming = true }
        }
        SectionTitle(stringResource(R.string.functions))
        details.functions.forEach { FunctionRow(it) { onFunction(it.id) } }
        FilledTonalButton({ onFunction(0) }, Modifier.heightIn(min = 48.dp)) {
            Icon(painterResource(R.drawable.ic_add), null, Modifier.padding(end = 8.dp))
            Text(stringResource(R.string.add_function))
        }
        TextButton({ deleting = true }, Modifier.padding(top = 32.dp).heightIn(min = 48.dp).align(Alignment.CenterHorizontally)) {
            Text(stringResource(R.string.delete_event), color = MaterialTheme.colorScheme.error)
        }
    }
    if (renaming) RenameSheet(details.plan.name, { renaming = false }) { onRename(it); renaming = false }
    if (deleting) {
        ConfirmDialog(
            stringResource(R.string.delete_event_title), stringResource(R.string.delete_event_text), stringResource(R.string.delete),
            { deleting = false; onDelete() }, { deleting = false },
        )
    }
}

@Composable
private fun FunctionRow(function: EventFunction, onClick: () -> Unit) {
    Panel(functionColors(function.position), Modifier.padding(bottom = 10.dp), onClick) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(function.name, style = MaterialTheme.typography.titleLarge)
                Text(whenText(function), style = MaterialTheme.typography.bodyMedium)
                Text(function.venue.ifEmpty { stringResource(R.string.no_venue) }, style = MaterialTheme.typography.bodyMedium)
            }
            Icon(painterResource(R.drawable.ic_edit), stringResource(R.string.edit))
        }
    }
}

@Composable
private fun RenameSheet(name: String, onClose: () -> Unit, onSave: (String) -> Unit) {
    var text by rememberSaveable { mutableStateOf(name) }
    var checked by rememberSaveable { mutableStateOf(false) }
    Sheet(
        stringResource(R.string.event_name), onClose,
        actions = { CancelAndConfirm(stringResource(R.string.save), onClose) { if (text.isBlank()) checked = true else onSave(text) } },
    ) {
        TextInput(
            text, stringResource(R.string.name), { text = it },
            error = if (checked && text.isBlank()) stringResource(R.string.enter_name) else null,
        )
    }
}

@Composable
fun FunctionFormScreen(vm: FunctionFormViewModel, canDelete: Boolean, onClose: () -> Unit, onDelete: () -> Unit, onSaved: () -> Unit) {
    val d = vm.draft ?: return LoadingScreen()
    var deleting by rememberSaveable { mutableStateOf(false) }
    FormScreen(
        stringResource(if (d.id == 0L) R.string.add_function else R.string.edit_function), vm.dirty, onClose,
        actions = {
            if (d.id != 0L && canDelete) IconAction(R.drawable.ic_delete, stringResource(R.string.delete)) { deleting = true }
        },
        bottom = { WideButton(stringResource(R.string.save), !vm.saving) { vm.save(onSaved) } },
    ) {
        TextInput(
            d.name, stringResource(R.string.name), { v -> vm.edit { it?.copy(name = v) } },
            error = if (Problem.NO_NAME in vm.problems) stringResource(R.string.enter_name) else null,
        )
        DateField(d.day, stringResource(R.string.date_optional), { v -> vm.edit { it?.copy(day = v) } })
        TimeField(d.minute, stringResource(R.string.time_optional)) { v -> vm.edit { it?.copy(minute = v) } }
        TextInput(d.venue, stringResource(R.string.venue_optional), { v -> vm.edit { it?.copy(venue = v) } })
    }
    if (deleting) {
        ConfirmDialog(
            stringResource(R.string.delete_function_title), stringResource(R.string.delete_function_text), stringResource(R.string.delete),
            { deleting = false; onDelete() }, { deleting = false },
        )
    }
    SaveFailedDialog(vm.saveFailed) { vm.saveFailed = false }
}
