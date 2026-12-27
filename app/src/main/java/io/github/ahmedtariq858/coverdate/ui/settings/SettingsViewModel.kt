package io.github.ahmedtariq858.coverdate.ui.settings

import android.content.ContentResolver
import android.net.Uri
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import io.github.ahmedtariq858.coverdate.domain.BackupException
import io.github.ahmedtariq858.coverdate.domain.BackupRepository
import io.github.ahmedtariq858.coverdate.domain.ItemRepository
import io.github.ahmedtariq858.coverdate.domain.Settings
import io.github.ahmedtariq858.coverdate.domain.SettingsRepository
import io.github.ahmedtariq858.coverdate.reminders.ReminderScheduler
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.io.IOException
import java.time.LocalDate

sealed interface BackupMessage {
    data class Saved(val count: Int) : BackupMessage
    data class Restored(val count: Int) : BackupMessage
    data object SaveFailed : BackupMessage
    data class RestoreFailed(val reason: BackupException.Reason?) : BackupMessage
}

data class BackupState(val busy: Boolean = false, val message: BackupMessage? = null)

class SettingsViewModel(
    private val settingsRepository: SettingsRepository,
    private val backup: BackupRepository,
    items: ItemRepository,
    private val resolver: ContentResolver,
    private val scheduler: ReminderScheduler,
    private val appScope: CoroutineScope,
) : ViewModel() {
    val settings: StateFlow<Settings?> =
        settingsRepository.settings.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    val itemCount: StateFlow<Int> =
        items.observeAll().map { it.size }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), 0)

    private val _backupState = MutableStateFlow(BackupState())
    val backupState: StateFlow<BackupState> = _backupState

    fun update(change: (Settings) -> Settings) {
        viewModelScope.launch { settingsRepository.update(change) }
    }

    fun setReminderHour(hour: Int) {
        viewModelScope.launch {
            settingsRepository.update { it.copy(reminderHour = hour) }
            scheduler.reschedule(hour)
        }
    }

    fun export(uri: Uri) = run({ BackupMessage.SaveFailed }) {
        val count = backup.export { resolver.openOutputStream(uri, "wt") ?: throw IOException("Cannot open file") }
        settingsRepository.update { it.copy(lastBackup = LocalDate.now()) }
        BackupMessage.Saved(count)
    }

    fun restore(uri: Uri) = run({ BackupMessage.RestoreFailed((it as? BackupException)?.reason) }) {
        BackupMessage.Restored(
            backup.restore { resolver.openInputStream(uri) ?: throw IOException("Cannot open file") },
        )
    }

    fun messageShown() = _backupState.update { it.copy(message = null) }

    private fun run(onError: (Exception) -> BackupMessage, block: suspend () -> BackupMessage) {
        if (_backupState.value.busy) return
        _backupState.value = BackupState(busy = true)
        // Runs in the app scope so leaving the screen cannot cut a backup file in half.
        val job = appScope.async {
            try {
                block()
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                onError(e)
            }
        }
        viewModelScope.launch { _backupState.value = BackupState(message = job.await()) }
    }
}
