package com.guesttally.app

import android.app.Application
import com.guesttally.app.di.AppContainer
import com.guesttally.app.ui.FilesViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

class GuestTallyApp : Application() {
    val container by lazy { AppContainer(this) }

    override fun onCreate() {
        super.onCreate()
        // Separate jobs, so a problem with one cannot stop the others.
        container.scope.launch(Dispatchers.IO) {
            container.settings.settings.first().reminderHour?.let(container.scheduler::ensureScheduled)
        }
        container.scope.launch(Dispatchers.IO) { FilesViewModel.clearShared(this@GuestTallyApp) }
        container.pro.checkAtStart()
    }
}
