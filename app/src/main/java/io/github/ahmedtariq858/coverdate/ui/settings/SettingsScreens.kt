package io.github.ahmedtariq858.coverdate.ui.settings

import android.content.ActivityNotFoundException
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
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
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import io.github.ahmedtariq858.coverdate.R
import io.github.ahmedtariq858.coverdate.domain.BackupException.Reason
import io.github.ahmedtariq858.coverdate.domain.Settings
import io.github.ahmedtariq858.coverdate.domain.ThemeMode
import io.github.ahmedtariq858.coverdate.ui.components.ChoiceDialog
import io.github.ahmedtariq858.coverdate.ui.components.ConfirmDialog
import io.github.ahmedtariq858.coverdate.ui.components.IconAction
import io.github.ahmedtariq858.coverdate.ui.components.InfoBox
import io.github.ahmedtariq858.coverdate.ui.components.LinkRow
import io.github.ahmedtariq858.coverdate.ui.components.PlainScreen
import io.github.ahmedtariq858.coverdate.ui.components.ReminderChips
import io.github.ahmedtariq858.coverdate.ui.components.SectionTitle
import io.github.ahmedtariq858.coverdate.ui.components.formatDate
import io.github.ahmedtariq858.coverdate.ui.components.formatHour
import io.github.ahmedtariq858.coverdate.ui.components.readableWidth
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.util.Currency

data class SettingsLinks(
    val onNotifications: () -> Unit = {},
    val onAppLock: () -> Unit = {},
    val onBackup: () -> Unit = {},
    val onHelp: () -> Unit = {},
    val onPrivacy: () -> Unit = {},
    val onAbout: () -> Unit = {},
)

private enum class Dialog { HOUR, CURRENCY }

@Composable
fun SettingsScreen(
    settings: Settings,
    notificationsOn: Boolean,
    update: ((Settings) -> Settings) -> Unit,
    onHour: (Int) -> Unit,
    links: SettingsLinks,
    onBack: () -> Unit,
) {
    var dialog by rememberSaveable { mutableStateOf<Dialog?>(null) }

    PlainScreen(R.string.settings, onBack) {
        SectionTitle(stringResource(R.string.appearance))
        SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
            ThemeMode.entries.forEachIndexed { index, mode ->
                SegmentedButton(
                    selected = settings.theme == mode,
                    onClick = { update { it.copy(theme = mode) } },
                    shape = SegmentedButtonDefaults.itemShape(index, ThemeMode.entries.size),
                    icon = { },
                ) {
                    Text(
                        stringResource(
                            when (mode) {
                                ThemeMode.SYSTEM -> R.string.theme_system
                                ThemeMode.LIGHT -> R.string.theme_light
                                ThemeMode.DARK -> R.string.theme_dark
                            },
                        ),
                    )
                }
            }
        }

        SectionTitle(stringResource(R.string.reminders))
        LinkRow(
            stringResource(R.string.time_of_day),
            { dialog = Dialog.HOUR },
            subtitle = stringResource(R.string.around_time, formatHour(settings.reminderHour)),
        )
        Text(
            stringResource(R.string.default_reminders),
            Modifier.padding(top = 12.dp),
            style = MaterialTheme.typography.titleMedium,
        )
        ReminderChips(settings.defaultReminders) { chosen -> update { it.copy(defaultReminders = chosen) } }
        LinkRow(
            stringResource(R.string.notifications),
            links.onNotifications,
            subtitle = stringResource(if (notificationsOn) R.string.notifications_on else R.string.notifications_off),
        )

        SectionTitle(stringResource(R.string.your_data))
        LinkRow(
            stringResource(R.string.currency_new),
            { dialog = Dialog.CURRENCY },
            subtitle = settings.currency,
        )
        LinkRow(
            stringResource(R.string.backup_restore),
            links.onBackup,
            subtitle = lastBackupText(settings.lastBackup),
        )

        LinkRow(
            stringResource(R.string.app_lock),
            links.onAppLock,
            subtitle = stringResource(if (settings.appLock) R.string.app_lock_on else R.string.app_lock_off),
        )

        SectionTitle(stringResource(R.string.information))
        LinkRow(stringResource(R.string.help), links.onHelp)
        LinkRow(stringResource(R.string.privacy), links.onPrivacy)
        LinkRow(stringResource(R.string.about), links.onAbout)
    }

    when (dialog) {
        Dialog.HOUR -> ChoiceDialog(
            stringResource(R.string.time_of_day),
            (0..23).toList(),
            settings.reminderHour,
            { formatHour(it) },
            {
                onHour(it)
                dialog = null
            },
            { dialog = null },
        )
        Dialog.CURRENCY -> {
            val currencies = remember {
                Currency.getAvailableCurrencies().filter { it.defaultFractionDigits >= 0 }.map { it.currencyCode }.sorted()
            }
            ChoiceDialog(
                stringResource(R.string.currency_new),
                currencies,
                settings.currency,
                { stringResource(R.string.currency_item, it, Currency.getInstance(it).displayName) },
                { choice ->
                    update { it.copy(currency = choice) }
                    dialog = null
                },
                { dialog = null },
            )
        }
        null -> Unit
    }
}

@Composable
private fun lastBackupText(date: LocalDate?): String =
    if (date == null) stringResource(R.string.no_backup) else stringResource(R.string.last_backup, formatDate(date))

@Composable
fun BackupScreen(
    state: BackupState,
    lastBackup: LocalDate?,
    itemCount: Int,
    onExport: (Uri) -> Unit,
    onRestore: (Uri) -> Unit,
    onMessageShown: () -> Unit,
    onBack: () -> Unit,
) {
    val snackbar = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()
    val resources = LocalResources.current
    val noFiles = stringResource(R.string.no_file_app)
    var chosen by rememberSaveable { mutableStateOf<Uri?>(null) }

    val create = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/zip")) { uri ->
        if (uri != null) onExport(uri)
    }
    val open = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        // Ask first only when there is something to lose.
        if (uri != null) if (itemCount > 0) chosen = uri else onRestore(uri)
    }
    fun launch(block: () -> Unit) = try {
        block()
    } catch (_: ActivityNotFoundException) {
        scope.launch { snackbar.showSnackbar(noFiles) }
        Unit
    }

    LaunchedEffect(state.message) {
        val text = when (val m = state.message) {
            null -> return@LaunchedEffect
            is BackupMessage.Saved -> resources.getQuantityString(R.plurals.backup_done, m.count, m.count)
            is BackupMessage.Restored -> resources.getQuantityString(R.plurals.restore_done, m.count, m.count)
            BackupMessage.SaveFailed -> resources.getString(R.string.backup_failed)
            is BackupMessage.RestoreFailed -> resources.getString(
                when (m.reason) {
                    Reason.NOT_A_BACKUP -> R.string.restore_not_backup
                    Reason.DAMAGED -> R.string.restore_damaged
                    Reason.TOO_NEW -> R.string.restore_too_new
                    Reason.TOO_LARGE -> R.string.restore_too_large
                    null -> R.string.restore_failed
                },
            )
        }
        snackbar.showSnackbar(text)
        onMessageShown()
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.backup_restore)) },
                navigationIcon = { IconAction(R.drawable.ic_back, R.string.back, onClick = onBack) },
            )
        },
        snackbarHost = { SnackbarHost(snackbar) },
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.TopCenter) {
            Column(Modifier.readableWidth().verticalScroll(rememberScrollState()).padding(16.dp, 4.dp, 16.dp, 32.dp)) {
                Text(stringResource(R.string.backup_text))
                InfoBox(
                    stringResource(R.string.backup_warning),
                    Modifier.padding(vertical = 12.dp),
                    stringResource(R.string.backup_warning_title),
                )
                Button(
                    { launch { create.launch("CoverDate-backup-${LocalDate.now()}.zip") } },
                    Modifier.fillMaxWidth().heightIn(min = 48.dp),
                    enabled = !state.busy && itemCount > 0,
                ) { Text(stringResource(R.string.backup_save)) }
                Text(
                    lastBackupText(lastBackup),
                    Modifier.fillMaxWidth().padding(vertical = 10.dp),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center,
                )
                SectionTitle(stringResource(R.string.restore))
                Text(stringResource(R.string.restore_text), Modifier.padding(bottom = 12.dp))
                FilledTonalButton(
                    // Some file apps give ZIP files another type, so allow any and check the contents.
                    { launch { open.launch(arrayOf("*/*")) } },
                    Modifier.fillMaxWidth().heightIn(min = 48.dp),
                    enabled = !state.busy,
                ) { Text(stringResource(R.string.restore_choose)) }
                if (state.busy) {
                    LinearProgressIndicator(Modifier.fillMaxWidth().padding(top = 24.dp, bottom = 6.dp))
                    Text(stringResource(R.string.working))
                }
            }
        }
    }

    chosen?.let { uri ->
        ConfirmDialog(
            title = stringResource(R.string.restore_title),
            text = pluralStringResource(R.plurals.restore_warning, itemCount, itemCount),
            confirm = stringResource(R.string.replace),
            onConfirm = {
                chosen = null
                onRestore(uri)
            },
            onDismiss = { chosen = null },
        )
    }
}
