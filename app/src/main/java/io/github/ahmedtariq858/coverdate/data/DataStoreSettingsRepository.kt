package io.github.ahmedtariq858.coverdate.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.core.handlers.ReplaceFileCorruptionHandler
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.PreferenceDataStoreFactory
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.emptyPreferences
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.core.stringSetPreferencesKey
import androidx.datastore.preferences.preferencesDataStoreFile
import io.github.ahmedtariq858.coverdate.domain.Money
import io.github.ahmedtariq858.coverdate.domain.Settings
import io.github.ahmedtariq858.coverdate.domain.SettingsRepository
import io.github.ahmedtariq858.coverdate.domain.ThemeMode
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map
import java.io.IOException
import java.time.LocalDate

class DataStoreSettingsRepository(private val store: DataStore<Preferences>) : SettingsRepository {
    constructor(context: Context) : this(
        PreferenceDataStoreFactory.create(
            corruptionHandler = ReplaceFileCorruptionHandler { emptyPreferences() },
        ) { context.preferencesDataStoreFile("settings") },
    )

    override val settings: Flow<Settings> = store.data
        .catch { if (it is IOException) emit(emptyPreferences()) else throw it }
        .map { it.toSettings() }

    /** If the phone is full the old settings simply stay, which is better than closing the app. */
    override suspend fun update(change: (Settings) -> Settings) {
        try {
            write(change)
        } catch (_: IOException) {
        }
    }

    private suspend fun write(change: (Settings) -> Settings) {
        store.edit { prefs ->
            val new = change(prefs.toSettings())
            prefs[THEME] = new.theme.name
            prefs[HOUR] = new.reminderHour
            prefs[REMINDERS] = new.defaultReminders.map { it.toString() }.toSet()
            prefs[CURRENCY] = new.currency
            prefs[ONBOARDED] = new.onboarded
            prefs[ASKED] = new.askedForNotifications
            prefs[APP_LOCK] = new.appLock
            new.lastBackup?.let { prefs[LAST_BACKUP] = it.toEpochDay() } ?: prefs.remove(LAST_BACKUP)
        }
    }

    private fun Preferences.toSettings(): Settings {
        val defaults = Settings()
        return Settings(
            theme = ThemeMode.entries.find { it.name == this[THEME] } ?: defaults.theme,
            reminderHour = this[HOUR]?.coerceIn(0, 23) ?: defaults.reminderHour,
            defaultReminders = this[REMINDERS]?.mapNotNull { it.toIntOrNull() }?.toSet() ?: defaults.defaultReminders,
            currency = this[CURRENCY] ?: Money.defaultCurrency(),
            onboarded = this[ONBOARDED] ?: false,
            askedForNotifications = this[ASKED] ?: false,
            lastBackup = this[LAST_BACKUP]?.let(LocalDate::ofEpochDay),
            appLock = this[APP_LOCK] ?: false,
        )
    }

    private companion object {
        val THEME = stringPreferencesKey("theme")
        val HOUR = intPreferencesKey("reminder_hour")
        val REMINDERS = stringSetPreferencesKey("default_reminders")
        val CURRENCY = stringPreferencesKey("currency")
        val ONBOARDED = booleanPreferencesKey("onboarded")
        val ASKED = booleanPreferencesKey("asked_for_notifications")
        val APP_LOCK = booleanPreferencesKey("app_lock")
        val LAST_BACKUP = longPreferencesKey("last_backup")
    }
}
