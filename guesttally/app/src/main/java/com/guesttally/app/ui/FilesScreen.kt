package com.guesttally.app.ui

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Intent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.guesttally.app.R
import com.guesttally.app.domain.GuestCsvException.Reason
import com.guesttally.app.domain.GuestImport
import com.guesttally.app.domain.PlanDetails
import com.guesttally.app.files.FileKind
import com.guesttally.app.files.GuestFiles
import com.guesttally.app.ui.components.LinkRow
import com.guesttally.app.ui.components.Muted
import com.guesttally.app.ui.components.Note
import com.guesttally.app.ui.components.PlainScreen
import com.guesttally.app.ui.components.SectionTitle
import com.guesttally.app.ui.components.Sheet
import com.guesttally.app.ui.components.rememberFormatter
import com.guesttally.app.ui.theme.extraColors

/** Without Pro the list can be seen, and choosing anything opens the Pro page. */
@Composable
fun FilesScreen(
    details: PlanDetails, pro: Boolean, vm: FilesViewModel, onPro: () -> Unit, say: (String) -> Unit, onBack: () -> Unit, snackbar: @Composable () -> Unit,
) {
    val context = LocalContext.current
    val resources = LocalResources.current
    val format = rememberFormatter()
    val state by vm.state.collectAsStateWithLifecycle()
    var chosen by rememberSaveable { mutableStateOf<FileKind?>(null) }
    var saving by rememberSaveable { mutableStateOf<FileKind?>(null) }
    val savePdf = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")) { uri ->
        saving?.let { if (uri != null) vm.save(context, it, details, uri) }
    }
    val saveCsv = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/csv")) { uri ->
        if (uri != null) vm.save(context, FileKind.SPREADSHEET, details, uri)
    }
    val open = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri -> if (uri != null) vm.read(context, details, uri) }
    fun launch(block: () -> Unit) {
        try {
            block()
        } catch (_: ActivityNotFoundException) {
            say(resources.getString(R.string.no_app))
        }
    }
    LaunchedEffect(state.result) {
        when (val result = state.result) {
            FileResult.Saved -> say(resources.getString(R.string.file_saved))
            FileResult.Failed -> say(resources.getString(R.string.file_failed))
            is FileResult.Imported -> say(resources.getQuantityString(R.plurals.families_added, result.families, format.number(result.families)))
            is FileResult.Share -> launch {
                val send = Intent(Intent.ACTION_SEND).setType(result.kind.type).putExtra(Intent.EXTRA_STREAM, result.uri)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                send.clipData = ClipData.newRawUri(null, result.uri)
                context.startActivity(Intent.createChooser(send, null))
            }
            // These stay in a dialog until they are answered.
            is FileResult.Preview, is FileResult.BadFile, null -> return@LaunchedEffect
        }
        vm.resultShown()
    }
    val pick = { kind: FileKind -> if (pro) chosen = kind else onPro() }
    PlainScreen(stringResource(R.string.files), onBack, snackbar = snackbar) {
        if (!pro) LinkRow(stringResource(R.string.pro), onPro, subtitle = stringResource(R.string.files_need_pro))
        SectionTitle(stringResource(R.string.files_pdf))
        LinkRow(stringResource(R.string.guest_list), { pick(FileKind.GUESTS) }, subtitle = stringResource(R.string.guest_list_text))
        LinkRow(stringResource(R.string.seating_list), { pick(FileKind.SEATING) }, subtitle = stringResource(R.string.seating_list_text))
        LinkRow(stringResource(R.string.budget), { pick(FileKind.BUDGET) }, subtitle = stringResource(R.string.budget_text))
        SectionTitle(stringResource(R.string.files_csv))
        LinkRow(stringResource(R.string.export_guests), { pick(FileKind.SPREADSHEET) }, subtitle = stringResource(R.string.export_guests_text))
        LinkRow(
            // Phones describe CSV files in many ways, so allow any and check the contents.
            stringResource(R.string.import_guests), { if (pro) launch { open.launch(arrayOf("*/*")) } else onPro() },
            subtitle = stringResource(R.string.import_guests_text),
        )
        if (state.busy) {
            LinearProgressIndicator(Modifier.fillMaxWidth().padding(top = 24.dp, bottom = 6.dp))
            Text(stringResource(R.string.working))
        }
    }
    chosen?.let { kind ->
        Sheet(stringResource(if (kind == FileKind.SPREADSHEET) R.string.export_guests else kind.title), { chosen = null }) {
            Note(
                stringResource(if (kind == FileKind.SPREADSHEET) R.string.csv_warning else R.string.pdf_warning),
                extraColors.turmeric, R.drawable.ic_warn, Modifier.padding(vertical = 8.dp),
            )
            Button({ chosen = null; vm.share(context, kind, details) }, Modifier.fillMaxWidth().heightIn(min = 52.dp), enabled = !state.busy) {
                Text(stringResource(R.string.share))
            }
            OutlinedButton(
                {
                    chosen = null
                    saving = kind
                    val name = GuestFiles.fileName(context, kind, details.plan.name)
                    launch { if (kind == FileKind.SPREADSHEET) saveCsv.launch(name) else savePdf.launch(name) }
                },
                Modifier.fillMaxWidth().padding(top = 8.dp).heightIn(min = 52.dp), enabled = !state.busy,
            ) { Text(stringResource(R.string.save_to_phone)) }
        }
    }
    when (val result = state.result) {
        is FileResult.Preview -> ImportDialog(result.import, { vm.add(result) }, vm::resultShown)
        is FileResult.BadFile -> MessageDialog(
            stringResource(R.string.csv_bad_title),
            stringResource(
                when (result.reason) {
                    Reason.NO_NAME_COLUMN -> R.string.csv_no_name
                    Reason.NOT_TEXT -> R.string.csv_not_text
                    Reason.TOO_LARGE -> R.string.csv_too_large
                    null -> R.string.csv_not_opened
                },
            ),
            vm::resultShown,
        )
        else -> Unit
    }
}

@Composable
private fun ImportDialog(import: GuestImport, onAdd: () -> Unit, onClose: () -> Unit) {
    val format = rememberFormatter()
    val count = import.households.size
    AlertDialog(
        onDismissRequest = onClose,
        title = {
            Text(if (count == 0) stringResource(R.string.csv_nothing) else pluralStringResource(R.plurals.add_families, count, format.number(count)))
        },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                if (count > 0) {
                    Text(pluralStringResource(R.plurals.people, import.people, format.number(import.people)))
                    Muted(stringResource(if (import.matchedFunctions) R.string.csv_functions else R.string.csv_all_functions), Modifier.padding(top = 8.dp))
                }
                if (import.alreadyThere > 0) {
                    Muted(pluralStringResource(R.plurals.csv_there, import.alreadyThere, format.number(import.alreadyThere)), Modifier.padding(top = 8.dp))
                }
                if (import.badRows.isNotEmpty()) {
                    val rows = import.badRows.take(10).joinToString { format.number(it) } + if (import.badRows.size > 10) "…" else ""
                    Text(stringResource(R.string.csv_bad_rows, rows), Modifier.padding(top = 8.dp))
                }
            }
        },
        confirmButton = {
            if (count > 0) TextButton(onAdd) { Text(stringResource(R.string.add)) } else TextButton(onClose) { Text(stringResource(R.string.ok)) }
        },
        dismissButton = if (count > 0) ({ TextButton(onClose) { Text(stringResource(R.string.cancel)) } }) else null,
    )
}
