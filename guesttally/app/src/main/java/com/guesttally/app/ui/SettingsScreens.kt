package com.guesttally.app.ui

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import androidx.activity.compose.LocalActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.res.colorResource
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.guesttally.app.AppLanguage
import com.guesttally.app.BuildConfig
import com.guesttally.app.R
import com.guesttally.app.domain.BackupException.Reason
import com.guesttally.app.domain.Numbers
import com.guesttally.app.domain.Plan
import com.guesttally.app.domain.Settings
import com.guesttally.app.domain.ThemeMode
import com.guesttally.app.ui.components.ChoiceDialog
import com.guesttally.app.ui.components.ConfirmDialog
import com.guesttally.app.ui.components.LinkRow
import com.guesttally.app.ui.components.Muted
import com.guesttally.app.ui.components.Note
import com.guesttally.app.ui.components.PlainScreen
import com.guesttally.app.ui.components.SectionTitle
import com.guesttally.app.ui.components.WideButton
import com.guesttally.app.ui.components.label
import com.guesttally.app.ui.components.rememberFormatter
import com.guesttally.app.ui.theme.extraColors
import java.time.LocalDate
import java.util.Currency
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class SettingsLinks(
    val onBack: () -> Unit,
    val onEvent: () -> Unit,
    val onReminders: () -> Unit,
    val onFiles: () -> Unit,
    val onBackup: () -> Unit,
    val onHelp: () -> Unit,
    val onPrivacy: () -> Unit,
    val onAbout: () -> Unit,
)

@Composable
fun SettingsScreen(settings: Settings, plan: Plan?, onTheme: (ThemeMode) -> Unit, onCurrency: (String) -> Unit, links: SettingsLinks) {
    val activity = LocalActivity.current
    var dialog by rememberSaveable { mutableStateOf("") }
    val language = activity?.let(AppLanguage::current)
    val currency = plan?.currency ?: settings.currency
    PlainScreen(stringResource(R.string.settings), links.onBack) {
        SectionTitle(stringResource(R.string.appearance))
        LinkRow(stringResource(R.string.language), { dialog = "language" }, subtitle = languageName(language))
        LinkRow(stringResource(R.string.theme), { dialog = "theme" }, subtitle = stringResource(settings.theme.label))
        SectionTitle(stringResource(R.string.your_event))
        if (plan != null) LinkRow(stringResource(R.string.event_and_functions), links.onEvent, subtitle = plan.name)
        LinkRow(stringResource(R.string.currency), { dialog = "currency" }, subtitle = currencyName(currency))
        LinkRow(
            stringResource(R.string.reminders), links.onReminders,
            subtitle = settings.reminderHour?.let { stringResource(R.string.reminders_at, rememberFormatter().time(it * 60)) } ?: stringResource(R.string.off),
        )
        SectionTitle(stringResource(R.string.data))
        LinkRow(stringResource(R.string.backup_restore), links.onBackup, subtitle = lastBackupText(settings.lastBackup))
        if (plan != null) LinkRow(stringResource(R.string.files), links.onFiles, subtitle = stringResource(R.string.files_text))
        SectionTitle(stringResource(R.string.more))
        LinkRow(stringResource(R.string.help), links.onHelp)
        LinkRow(stringResource(R.string.privacy), links.onPrivacy)
        LinkRow(stringResource(R.string.about), links.onAbout)
    }
    when (dialog) {
        "language" -> ChoiceDialog(stringResource(R.string.language), listOf(null, "en", "bn"), language, { languageName(it) }, {
            dialog = ""
            activity?.let { a: Activity -> AppLanguage.set(a, it) }
        }) { dialog = "" }
        "theme" -> ChoiceDialog(stringResource(R.string.theme), ThemeMode.entries, settings.theme, { stringResource(it.label) }, { dialog = ""; onTheme(it) }) { dialog = "" }
        "currency" -> ChoiceDialog(stringResource(R.string.currency), Numbers.CURRENCIES, currency, { currencyName(it) }, { dialog = ""; onCurrency(it) }) { dialog = "" }
    }
}

@Composable
private fun languageName(tag: String?) = stringResource(
    when (tag) {
        "en" -> R.string.english
        "bn" -> R.string.bangla
        else -> R.string.language_phone
    },
)

@Composable
private fun currencyName(code: String): String =
    Currency.getInstance(code).getDisplayName(rememberFormatter().locale) + " (" + Numbers.symbol(code).trim() + ")"

@Composable
private fun lastBackupText(date: LocalDate?) =
    if (date == null) stringResource(R.string.last_backup_never) else stringResource(R.string.last_backup, rememberFormatter().fullDate(date))

@Composable
fun BackupScreen(
    state: BackupState,
    lastBackup: LocalDate?,
    hasPlans: Boolean,
    vm: SettingsViewModel,
    snackbar: SnackbarHostState,
    snackbarHost: @Composable () -> Unit,
    onBack: () -> Unit,
    onRestored: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    val resources = LocalResources.current
    var chosen by rememberSaveable { mutableStateOf<Uri?>(null) }
    val create = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/zip")) { if (it != null) vm.export(it) }
    val open = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) {
        // Ask first only when there is something to lose.
        if (it != null) if (hasPlans) chosen = it else vm.restore(it)
    }
    fun launch(block: () -> Unit) {
        try {
            block()
        } catch (_: ActivityNotFoundException) {
            scope.launch { snackbar.showSnackbar(resources.getString(R.string.no_app)) }
        }
    }
    LaunchedEffect(state.result) {
        when (state.result) {
            BackupResult.Saved -> snackbar.showSnackbar(resources.getString(R.string.backup_done))
            BackupResult.SaveFailed -> snackbar.showSnackbar(resources.getString(R.string.backup_failed))
            BackupResult.Restored -> onRestored()
            // This one stays in a dialog until it is read.
            is BackupResult.RestoreFailed, null -> return@LaunchedEffect
        }
        vm.resultShown()
    }
    PlainScreen(stringResource(R.string.backup_restore), onBack, snackbar = snackbarHost) {
        if (hasPlans) {
            SectionTitle(stringResource(R.string.backup))
            Text(stringResource(R.string.backup_text))
            Note(stringResource(R.string.backup_warning), extraColors.turmeric, R.drawable.ic_warn, Modifier.padding(vertical = 14.dp))
            WideButton(stringResource(R.string.backup_save), !state.busy) { launch { create.launch("GuestTally-${LocalDate.now()}.zip") } }
            Muted(lastBackupText(lastBackup), Modifier.padding(top = 10.dp, bottom = 12.dp))
        }
        SectionTitle(stringResource(R.string.restore))
        Text(stringResource(R.string.restore_text), Modifier.padding(bottom = 12.dp))
        FilledTonalButton(
            // Some file apps give ZIP files another type, so allow any and check the contents.
            { launch { open.launch(arrayOf("*/*")) } }, Modifier.fillMaxWidth().heightIn(min = 52.dp), enabled = !state.busy,
        ) { Text(stringResource(R.string.restore_choose), style = MaterialTheme.typography.titleMedium) }
        if (state.busy) {
            LinearProgressIndicator(Modifier.fillMaxWidth().padding(top = 24.dp, bottom = 6.dp))
            Text(stringResource(R.string.working))
        }
    }
    chosen?.let { uri ->
        ConfirmDialog(
            stringResource(R.string.restore_title), stringResource(R.string.restore_confirm), stringResource(R.string.replace),
            onConfirm = { chosen = null; vm.restore(uri) },
            onDismiss = { chosen = null },
        )
    }
    (state.result as? BackupResult.RestoreFailed)?.let { failed ->
        MessageDialog(
            stringResource(R.string.bad_file_title),
            stringResource(
                when (failed.reason) {
                    Reason.NOT_A_BACKUP, Reason.DAMAGED -> R.string.bad_file_text
                    Reason.TOO_NEW -> R.string.new_file_text
                    Reason.TOO_LARGE -> R.string.big_file_text
                    null -> R.string.restore_failed_text
                },
            ),
            vm::resultShown,
        )
    }
}

@Composable
fun MessageDialog(title: String, text: String, onClose: () -> Unit) {
    AlertDialog(
        onDismissRequest = onClose,
        title = { Text(title) },
        text = { Text(text) },
        confirmButton = { TextButton(onClose) { Text(stringResource(R.string.ok)) } },
    )
}

@Composable
fun SaveFailedDialog(show: Boolean, onClose: () -> Unit) {
    if (show) MessageDialog(stringResource(R.string.save_failed_title), stringResource(R.string.save_failed_text), onClose)
}

@Composable
fun HelpScreen(onNoApp: () -> Unit, onBack: () -> Unit, snackbar: @Composable () -> Unit) {
    val context = LocalContext.current
    val email = stringResource(R.string.support_email)
    PlainScreen(stringResource(R.string.help), onBack, snackbar = snackbar) {
        for ((question, answer) in listOf(
            R.string.help_q1 to R.string.help_a1, R.string.help_q2 to R.string.help_a2, R.string.help_q3 to R.string.help_a3,
            R.string.help_q4 to R.string.help_a4, R.string.help_q5 to R.string.help_a5, R.string.help_q6 to R.string.help_a6,
        )) {
            SectionTitle(stringResource(question))
            Text(stringResource(answer), style = MaterialTheme.typography.bodyLarge)
        }
        if (email.isNotEmpty()) {
            FilledTonalButton(
                {
                    try {
                        context.startActivity(Intent(Intent.ACTION_SENDTO, Uri.fromParts("mailto", email, null)).putExtra(Intent.EXTRA_SUBJECT, "GuestTally"))
                    } catch (_: ActivityNotFoundException) {
                        onNoApp()
                    }
                },
                Modifier.padding(top = 24.dp).heightIn(min = 48.dp),
            ) { Text(stringResource(R.string.email_support)) }
        }
    }
}

@Composable
fun PrivacyScreen(onBack: () -> Unit) {
    PlainScreen(stringResource(R.string.privacy), onBack) {
        Muted(stringResource(R.string.privacy_date))
        Text(stringResource(R.string.privacy_intro), Modifier.padding(top = 12.dp), style = MaterialTheme.typography.bodyLarge)
        for ((title, text) in listOf(
            R.string.privacy_t1 to R.string.privacy_p1, R.string.privacy_t2 to R.string.privacy_p2, R.string.privacy_t3 to R.string.privacy_p3,
            R.string.privacy_t4 to R.string.privacy_p4, R.string.privacy_t5 to R.string.privacy_p5, R.string.privacy_t6 to R.string.privacy_p6,
            R.string.privacy_t7 to R.string.privacy_p7, R.string.privacy_t8 to R.string.privacy_p8, R.string.privacy_t9 to R.string.privacy_p9,
        )) {
            SectionTitle(stringResource(title))
            Text(stringResource(text), style = MaterialTheme.typography.bodyLarge)
        }
    }
}

@Composable
fun AboutScreen(onLicences: () -> Unit, onBack: () -> Unit) {
    PlainScreen(stringResource(R.string.about), onBack) {
        Column(Modifier.fillMaxWidth().padding(vertical = 24.dp), Arrangement.spacedBy(8.dp), Alignment.CenterHorizontally) {
            Box(Modifier.size(96.dp).clip(RoundedCornerShape(26.dp)).background(colorResource(R.color.alta))) {
                Image(painterResource(R.drawable.ic_launcher_foreground), null, Modifier.size(96.dp))
            }
            Text(stringResource(R.string.app_name), style = MaterialTheme.typography.headlineSmall)
            Muted(stringResource(R.string.version, BuildConfig.VERSION_NAME))
            Muted(stringResource(R.string.company))
        }
        LinkRow(stringResource(R.string.licences), onLicences)
    }
}

private val LICENCES = listOf(
    "Android Jetpack (AndroidX), Jetpack Compose, Room, DataStore, WorkManager" to R.raw.licence_apache,
    "Kotlin, kotlinx.coroutines, kotlinx.serialization" to R.raw.licence_apache,
    "Okio, JSpecify" to R.raw.licence_apache,
    "Anek Bangla (font)" to R.raw.licence_ofl,
)

@Composable
fun LicencesScreen(onBack: () -> Unit) {
    val resources = LocalResources.current
    var open by rememberSaveable { mutableIntStateOf(-1) }
    PlainScreen(stringResource(R.string.licences), onBack) {
        Muted(stringResource(R.string.licences_text))
        LICENCES.forEachIndexed { index, (name, file) ->
            LinkRow(name, { open = if (open == index) -1 else index }, subtitle = if (file == R.raw.licence_ofl) "SIL Open Font License 1.1" else "Apache License 2.0")
            if (open == index) {
                val text by produceState("", file) {
                    value = withContext(Dispatchers.IO) { resources.openRawResource(file).bufferedReader().readText().trim('\uFEFF', ' ', '\n') }
                }
                Text(text, Modifier.padding(vertical = 12.dp), style = MaterialTheme.typography.bodySmall)
            }
        }
    }
}
