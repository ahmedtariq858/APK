package com.guesttally.app.ui

import android.content.ContentResolver
import android.net.Uri
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.guesttally.app.domain.BackupException
import com.guesttally.app.domain.BackupRepository
import com.guesttally.app.domain.PlanRepository
import com.guesttally.app.domain.Settings
import com.guesttally.app.domain.SettingsRepository
import com.guesttally.app.reminders.ReminderScheduler
import java.io.FileNotFoundException
import java.time.LocalDate
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

sealed interface BackupResult {
    data object Saved : BackupResult
    data object SaveFailed : BackupResult
    data object Restored : BackupResult

    /** [reason] is null when the file could not be opened or the phone is full. */
    data class RestoreFailed(val reason: BackupException.Reason?) : BackupResult
}

data class BackupState(val busy: Boolean = false, val result: BackupResult? = null)

class SettingsViewModel(
    private val settingsRepository: SettingsRepository,
    private val plans: PlanRepository,
    private val backup: BackupRepository,
    private val files: ContentResolver,
    private val appScope: CoroutineScope,
    private val scheduler: ReminderScheduler,
) : ViewModel() {
    val settings = settingsRepository.settings.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    private val _backup = MutableStateFlow(BackupState())
    val backupState = _backup.asStateFlow()

    fun update(change: (Settings) -> Settings) {
        viewModelScope.launch { settingsRepository.update(change) }
    }

    /** Changes the open plan and becomes the starting choice for new plans. */
    fun setCurrency(planId: Long?, currency: String) {
        viewModelScope.launch {
            if (planId != null) saveSafely { plans.setCurrency(planId, currency) }
            settingsRepository.update { it.copy(currency = currency) }
        }
    }

    /** Null turns reminders off. */
    fun setReminder(hour: Int?) {
        viewModelScope.launch {
            // Turned on again, it starts fresh instead of listing old things.
            settingsRepository.update { it.copy(reminderHour = hour, lastReminder = if (it.reminderHour == null) null else it.lastReminder) }
            if (hour == null) scheduler.cancel() else scheduler.reschedule(hour)
        }
    }

    fun resultShown() = _backup.update { it.copy(result = null) }

    fun export(uri: Uri) = run {
        try {
            backup.export { files.openOutputStream(uri, "wt") ?: throw FileNotFoundException() }
            settingsRepository.update { it.copy(lastBackup = LocalDate.now()) }
            BackupResult.Saved
        } catch (_: Exception) {
            // The file may live in any app, so any kind of failure is possible here.
            BackupResult.SaveFailed
        }
    }

    fun restore(uri: Uri) = run {
        try {
            backup.restore { files.openInputStream(uri) ?: throw FileNotFoundException() }
            BackupResult.Restored
        } catch (e: BackupException) {
            BackupResult.RestoreFailed(e.reason)
        } catch (_: Exception) {
            BackupResult.RestoreFailed(null)
        }
    }

    private fun run(work: suspend () -> BackupResult) {
        if (_backup.value.busy) return
        _backup.value = BackupState(busy = true)
        appScope.launch { _backup.value = BackupState(result = work()) }
    }
}
