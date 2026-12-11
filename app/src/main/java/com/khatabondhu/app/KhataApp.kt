package com.khatabondhu.app

import android.app.Application
import android.content.Context
import com.khatabondhu.app.data.AppDatabase
import com.khatabondhu.app.data.Repository
import com.khatabondhu.app.data.SettingsStore
import kotlinx.coroutines.flow.MutableStateFlow

class AppContainer(context: Context, db: AppDatabase = AppDatabase.create(context)) {
    val repo = Repository(db)
    val settings = SettingsStore(context)
    /** true while the PIN lock screen must be shown */
    val locked = MutableStateFlow(settings.current.hasPin)
}

class KhataApp : Application() {
    lateinit var container: AppContainer

    override fun onCreate() {
        super.onCreate()
        if (!::container.isInitialized) container = AppContainer(this)
    }
}

val Context.container: AppContainer get() = (applicationContext as KhataApp).container
