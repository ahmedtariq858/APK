package com.guesttally.app.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.core.handlers.ReplaceFileCorruptionHandler
import androidx.datastore.preferences.core.PreferenceDataStoreFactory
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.emptyPreferences
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStoreFile
import com.guesttally.app.domain.Numbers
import com.guesttally.app.domain.Settings
import com.guesttally.app.domain.SettingsRepository
import com.guesttally.app.domain.ThemeMode
import java.io.IOException
import java.time.LocalDate
import java.util.Currency
import java.util.Locale
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map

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
            store.edit { prefs ->
                val new = change(prefs.toSettings())
                prefs[THEME] = new.theme.name
                prefs[CURRENCY] = new.currency
                prefs[ONBOARDED] = new.onboarded
                new.selectedPlan?.let { prefs[PLAN] = it } ?: prefs.remove(PLAN)
                new.lastBackup?.let { prefs[LAST_BACKUP] = it.toEpochDay() } ?: prefs.remove(LAST_BACKUP)
                new.reminderHour?.let { prefs[REMINDER_HOUR] = it } ?: prefs.remove(REMINDER_HOUR)
                new.lastReminder?.let { prefs[LAST_REMINDER] = it.toEpochDay() } ?: prefs.remove(LAST_REMINDER)
                prefs[PRO] = new.pro
                prefs[PRO_UNSETTLED] = new.proUnsettled
            }
        } catch (_: IOException) {
        }
    }

    private fun Preferences.toSettings() = Settings(
        theme = ThemeMode.entries.find { it.name == this[THEME] } ?: ThemeMode.SYSTEM,
        currency = this[CURRENCY] ?: phoneCurrency(),
        selectedPlan = this[PLAN],
        onboarded = this[ONBOARDED] ?: false,
        lastBackup = this[LAST_BACKUP]?.let(LocalDate::ofEpochDay),
        reminderHour = this[REMINDER_HOUR],
        lastReminder = this[LAST_REMINDER]?.let(LocalDate::ofEpochDay),
        pro = this[PRO] ?: false,
        proUnsettled = this[PRO_UNSETTLED] ?: false,
    )

    private fun phoneCurrency(): String =
        runCatching { Currency.getInstance(Locale.getDefault())?.currencyCode }.getOrNull()?.takeIf { it in Numbers.CURRENCIES } ?: "BDT"

    private companion object {
        val THEME = stringPreferencesKey("theme")
        val CURRENCY = stringPreferencesKey("currency")
        val PLAN = longPreferencesKey("selected_plan")
        val ONBOARDED = booleanPreferencesKey("onboarded")
        val LAST_BACKUP = longPreferencesKey("last_backup")
        val REMINDER_HOUR = intPreferencesKey("reminder_hour")
        val LAST_REMINDER = longPreferencesKey("last_reminder")
        val PRO = booleanPreferencesKey("pro")
        val PRO_UNSETTLED = booleanPreferencesKey("pro_unsettled")
    }
}
