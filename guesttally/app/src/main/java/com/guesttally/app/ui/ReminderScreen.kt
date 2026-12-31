package com.guesttally.app.ui

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Intent
import android.os.Build
import android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS
import android.provider.Settings.EXTRA_APP_PACKAGE
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleResumeEffect
import com.guesttally.app.R
import com.guesttally.app.reminders.Notifier
import com.guesttally.app.reminders.ReminderScheduler
import com.guesttally.app.ui.components.CheckRow
import com.guesttally.app.ui.components.ChoiceDialog
import com.guesttally.app.ui.components.LinkRow
import com.guesttally.app.ui.components.Muted
import com.guesttally.app.ui.components.Note
import com.guesttally.app.ui.components.PlainScreen
import com.guesttally.app.ui.components.rememberFormatter
import com.guesttally.app.ui.theme.extraColors

/** [hour] is null while reminders are off. Android's permission question appears only when they are turned on. */
@Composable
fun ReminderScreen(hour: Int?, notifier: Notifier, onHour: (Int?) -> Unit, onNoApp: () -> Unit, onBack: () -> Unit, snackbar: @Composable () -> Unit) {
    val context = LocalContext.current
    val format = rememberFormatter()
    var choosing by rememberSaveable { mutableStateOf(false) }
    var refused by rememberSaveable { mutableStateOf(false) }
    var allowed by remember { mutableStateOf(notifier.canNotify()) }
    LifecycleResumeEffect(Unit) {
        allowed = notifier.canNotify()
        onPauseOrDispose { }
    }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        allowed = notifier.canNotify()
        refused = !granted
        if (granted) onHour(ReminderScheduler.DEFAULT_HOUR)
    }
    PlainScreen(stringResource(R.string.reminders), onBack, snackbar = snackbar) {
        Text(stringResource(R.string.reminders_text), Modifier.padding(bottom = 8.dp), style = MaterialTheme.typography.bodyLarge)
        CheckRow(stringResource(R.string.reminders_on), hour != null) { on ->
            when {
                !on -> onHour(null)
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !notifier.hasPermission() -> ask.launch(Manifest.permission.POST_NOTIFICATIONS)
                else -> onHour(ReminderScheduler.DEFAULT_HOUR)
            }
        }
        if (hour != null) LinkRow(stringResource(R.string.reminder_time), { choosing = true }, subtitle = format.time(hour * 60))
        if (!allowed && (hour != null || refused)) {
            Note(stringResource(R.string.notifications_blocked), extraColors.turmeric, R.drawable.ic_warn, Modifier.padding(top = 16.dp, bottom = 10.dp))
            FilledTonalButton(
                {
                    try {
                        context.startActivity(Intent(ACTION_APP_NOTIFICATION_SETTINGS).putExtra(EXTRA_APP_PACKAGE, context.packageName))
                    } catch (_: ActivityNotFoundException) {
                        onNoApp()
                    }
                },
                Modifier.fillMaxWidth().heightIn(min = 48.dp),
            ) { Text(stringResource(R.string.open_phone_settings)) }
        }
        Muted(stringResource(R.string.reminders_late), Modifier.padding(top = 16.dp))
    }
    if (choosing && hour != null) {
        ChoiceDialog(stringResource(R.string.reminder_time), (6..22).toList(), hour, { format.time(it * 60) }, { choosing = false; onHour(it) }) { choosing = false }
    }
}
