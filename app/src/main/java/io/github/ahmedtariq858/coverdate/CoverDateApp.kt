package io.github.ahmedtariq858.coverdate

import android.app.Application
import io.github.ahmedtariq858.coverdate.di.AppContainer
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

open class CoverDateApp : Application() {
    lateinit var container: AppContainer
        private set

    /** For work that must finish even if its screen is closed. */
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
        container.notifier.createChannel()
        startBackgroundWork()
    }

    protected open fun startBackgroundWork() {
        scope.launch {
            container.scheduler.ensureScheduled(container.settings.settings.first().reminderHour)
            container.items.removeUnusedPhotos()
        }
    }
}
