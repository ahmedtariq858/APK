package com.apk.filemanager.data

import android.content.Context
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.core.stringSetPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

enum class ThemeMode { SYSTEM, LIGHT, DARK }

data class AppSettings(
    val themeMode: ThemeMode = ThemeMode.SYSTEM,
    val dynamicColor: Boolean = true,
    val showHidden: Boolean = false,
    val gridView: Boolean = false,
    val sortBy: SortBy = SortBy.NAME,
    val sortAscending: Boolean = true,
    val foldersFirst: Boolean = true,
    val confirmDelete: Boolean = true,
    val bookmarks: Set<String> = emptySet(),
)

private val Context.dataStore by preferencesDataStore(name = "settings")

class SettingsRepository(private val context: Context) {

    private object Keys {
        val THEME = stringPreferencesKey("theme")
        val DYNAMIC = booleanPreferencesKey("dynamic_color")
        val HIDDEN = booleanPreferencesKey("show_hidden")
        val GRID = booleanPreferencesKey("grid_view")
        val SORT = intPreferencesKey("sort_by")
        val ASC = booleanPreferencesKey("sort_asc")
        val FOLDERS_FIRST = booleanPreferencesKey("folders_first")
        val CONFIRM_DELETE = booleanPreferencesKey("confirm_delete")
        val BOOKMARKS = stringSetPreferencesKey("bookmarks")
    }

    val settings: Flow<AppSettings> = context.dataStore.data.map { p -> p.toSettings() }

    private fun Preferences.toSettings() = AppSettings(
        themeMode = this[Keys.THEME]?.let { runCatching { ThemeMode.valueOf(it) }.getOrNull() } ?: ThemeMode.SYSTEM,
        dynamicColor = this[Keys.DYNAMIC] ?: true,
        showHidden = this[Keys.HIDDEN] ?: false,
        gridView = this[Keys.GRID] ?: false,
        sortBy = SortBy.entries.getOrElse(this[Keys.SORT] ?: 0) { SortBy.NAME },
        sortAscending = this[Keys.ASC] ?: true,
        foldersFirst = this[Keys.FOLDERS_FIRST] ?: true,
        confirmDelete = this[Keys.CONFIRM_DELETE] ?: true,
        bookmarks = this[Keys.BOOKMARKS] ?: emptySet(),
    )

    suspend fun setTheme(mode: ThemeMode) = context.dataStore.edit { it[Keys.THEME] = mode.name }
    suspend fun setDynamicColor(v: Boolean) = context.dataStore.edit { it[Keys.DYNAMIC] = v }
    suspend fun setShowHidden(v: Boolean) = context.dataStore.edit { it[Keys.HIDDEN] = v }
    suspend fun setGridView(v: Boolean) = context.dataStore.edit { it[Keys.GRID] = v }
    suspend fun setFoldersFirst(v: Boolean) = context.dataStore.edit { it[Keys.FOLDERS_FIRST] = v }
    suspend fun setConfirmDelete(v: Boolean) = context.dataStore.edit { it[Keys.CONFIRM_DELETE] = v }
    suspend fun setSort(sortBy: SortBy, ascending: Boolean) = context.dataStore.edit {
        it[Keys.SORT] = sortBy.ordinal
        it[Keys.ASC] = ascending
    }

    suspend fun toggleBookmark(path: String) = context.dataStore.edit {
        val current = it[Keys.BOOKMARKS] ?: emptySet()
        it[Keys.BOOKMARKS] = if (path in current) current - path else current + path
    }
}
