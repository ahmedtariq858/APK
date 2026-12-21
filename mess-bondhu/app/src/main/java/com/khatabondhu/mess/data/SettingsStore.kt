package com.khatabondhu.mess.data

import android.content.Context
import androidx.core.content.edit
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

data class AppSettings(
    val onboarded: Boolean = false,
    val messName: String = "",
    val managerName: String = "",
    val managerPhone: String = "",
    /** 0 = system, 1 = light, 2 = dark */
    val themeMode: Int = 0,
    val banglaDigits: Boolean = true,
)

class SettingsStore(context: Context) {
    private val prefs = context.getSharedPreferences("settings", Context.MODE_PRIVATE)
    private val _state = MutableStateFlow(read())
    val state: StateFlow<AppSettings> = _state.asStateFlow()
    val current get() = _state.value

    private fun read() = AppSettings(
        onboarded = prefs.getBoolean("onboarded", false),
        messName = prefs.getString("messName", "") ?: "",
        managerName = prefs.getString("managerName", "") ?: "",
        managerPhone = prefs.getString("managerPhone", "") ?: "",
        themeMode = prefs.getInt("themeMode", 0),
        banglaDigits = prefs.getBoolean("banglaDigits", true),
    )

    fun update(transform: (AppSettings) -> AppSettings) {
        val s = transform(_state.value)
        prefs.edit {
            putBoolean("onboarded", s.onboarded)
            putString("messName", s.messName)
            putString("managerName", s.managerName)
            putString("managerPhone", s.managerPhone)
            putInt("themeMode", s.themeMode)
            putBoolean("banglaDigits", s.banglaDigits)
        }
        _state.value = s
    }
}
