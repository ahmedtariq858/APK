package com.khatabondhu.app.data

import android.content.Context
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.security.MessageDigest

data class AppSettings(
    val onboarded: Boolean = false,
    val shopName: String = "",
    val ownerName: String = "",
    val shopPhone: String = "",
    val pinHash: String = "",
    /** 0 = system, 1 = light, 2 = dark */
    val themeMode: Int = 0,
    val banglaDigits: Boolean = true,
) {
    val hasPin get() = pinHash.isNotEmpty()
}

class SettingsStore(context: Context) {
    private val prefs = context.getSharedPreferences("settings", Context.MODE_PRIVATE)
    private val _state = MutableStateFlow(read())
    val state: StateFlow<AppSettings> = _state.asStateFlow()
    val current get() = _state.value

    private fun read() = AppSettings(
        onboarded = prefs.getBoolean("onboarded", false),
        shopName = prefs.getString("shopName", "") ?: "",
        ownerName = prefs.getString("ownerName", "") ?: "",
        shopPhone = prefs.getString("shopPhone", "") ?: "",
        pinHash = prefs.getString("pinHash", "") ?: "",
        themeMode = prefs.getInt("themeMode", 0),
        banglaDigits = prefs.getBoolean("banglaDigits", true),
    )

    fun update(transform: (AppSettings) -> AppSettings) {
        val s = transform(_state.value)
        prefs.edit()
            .putBoolean("onboarded", s.onboarded)
            .putString("shopName", s.shopName)
            .putString("ownerName", s.ownerName)
            .putString("shopPhone", s.shopPhone)
            .putString("pinHash", s.pinHash)
            .putInt("themeMode", s.themeMode)
            .putBoolean("banglaDigits", s.banglaDigits)
            .apply()
        _state.value = s
    }

    fun setPin(pin: String?) = update { it.copy(pinHash = if (pin.isNullOrEmpty()) "" else hash(pin)) }
    fun checkPin(pin: String) = current.hasPin && hash(pin) == current.pinHash

    private fun hash(pin: String): String {
        val salt = "khatabondhu:" // static salt – PIN is only a casual-access lock
        return MessageDigest.getInstance("SHA-256")
            .digest((salt + pin).toByteArray())
            .joinToString("") { "%02x".format(it) }
    }
}
