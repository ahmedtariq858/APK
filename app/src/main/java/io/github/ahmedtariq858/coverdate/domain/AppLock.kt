package io.github.ahmedtariq858.coverdate.domain

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/**
 * Remembers whether the app must be unlocked. It lives as long as the app's process, so turning
 * the phone does not ask again, while a fresh start always does.
 */
class AppLock(private val clock: () -> Long) {
    private val _locked = MutableStateFlow(true)
    val locked: StateFlow<Boolean> = _locked
    private var leftAt: Long? = null

    fun onLeave() {
        leftAt = clock()
    }

    /** A short time away is allowed, so taking a photo or choosing a file does not lock the app. */
    fun onReturn() {
        val left = leftAt ?: return
        if (clock() - left >= GRACE_MILLIS) _locked.value = true
        leftAt = null
    }

    fun unlock() {
        _locked.value = false
    }

    companion object {
        const val GRACE_MILLIS = 60_000L
    }
}
