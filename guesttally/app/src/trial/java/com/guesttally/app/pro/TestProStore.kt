package com.guesttally.app.pro

import android.app.Activity
import android.content.Context
import com.guesttally.app.domain.SettingsRepository
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.launch

fun createProStore(@Suppress("unused") context: Context, settings: SettingsRepository, scope: CoroutineScope): ProStore = TestProStore(settings, scope)

/** Only in the test APK, which Google Play does not know: "buying" is free and works at once. */
private class TestProStore(private val settings: SettingsRepository, private val scope: CoroutineScope) : ProStore {
    override val state = MutableStateFlow(ProState(ProStatus.READY, "TEST"))
    private val channel = Channel<ProEvent>(Channel.BUFFERED)
    override val events = channel.receiveAsFlow()

    override fun checkAtStart() = Unit
    override fun open() = Unit
    override fun restore() {
        scope.launch { channel.send(if (settings.settings.first().pro) ProEvent.RESTORED else ProEvent.NOTHING_TO_RESTORE) }
    }

    override fun buy(activity: Activity) {
        scope.launch {
            settings.update { it.copy(pro = true) }
            channel.send(ProEvent.BOUGHT)
        }
    }
}
