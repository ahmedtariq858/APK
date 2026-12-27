package io.github.ahmedtariq858.coverdate.domain

import kotlinx.coroutines.flow.Flow
import java.io.InputStream
import java.io.OutputStream
import java.time.LocalDate

interface ItemRepository {
    fun observeAll(): Flow<List<Item>>
    fun observe(id: Long): Flow<Item?>
    suspend fun get(id: Long): Item?

    /** Adds the item when its id is 0, otherwise updates it. Returns the id. */
    suspend fun save(item: Item): Long

    /** Moves the end date later and keeps the old one in the item's history. */
    suspend fun renew(id: Long, newExpiry: LocalDate)
    suspend fun delete(id: Long)
    suspend fun dueReminders(today: LocalDate): List<DueReminder>
    suspend fun markNotified(due: DueReminder)
}

enum class ThemeMode { SYSTEM, LIGHT, DARK }

data class Settings(
    val theme: ThemeMode = ThemeMode.SYSTEM,
    val reminderHour: Int = 9,
    val defaultReminders: Set<Int> = setOf(30, 7),
    val currency: String = Money.defaultCurrency(),
    val onboarded: Boolean = false,
    val askedForNotifications: Boolean = false,
    val lastBackup: LocalDate? = null,
    val appLock: Boolean = false,
)

interface SettingsRepository {
    val settings: Flow<Settings>
    suspend fun update(change: (Settings) -> Settings)
}

class BackupException(val reason: Reason, cause: Throwable? = null) : Exception(reason.name, cause) {
    enum class Reason { NOT_A_BACKUP, DAMAGED, TOO_NEW, TOO_LARGE }
}

interface BackupRepository {
    /** Returns the number of items written. */
    suspend fun export(open: () -> OutputStream): Int

    /** Replaces all items, or throws [BackupException] and changes nothing. */
    suspend fun restore(open: () -> InputStream): Int

    suspend fun removeLeftovers()
}
