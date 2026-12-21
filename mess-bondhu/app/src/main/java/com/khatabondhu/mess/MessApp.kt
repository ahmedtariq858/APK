package com.khatabondhu.mess

import android.app.Application
import android.content.Context
import com.khatabondhu.mess.data.AppDatabase
import com.khatabondhu.mess.data.Repository
import com.khatabondhu.mess.data.SettingsStore
import com.khatabondhu.mess.util.Dates
import kotlinx.coroutines.flow.MutableStateFlow

class AppContainer(context: Context, db: AppDatabase = AppDatabase.create(context)) {
    val repo = Repository(db)
    val settings = SettingsStore(context)
    /** The month every tab is showing (start of month). Shared so all tabs stay in sync. */
    val month = MutableStateFlow(Dates.startOfMonth(System.currentTimeMillis()))
}

class MessApp : Application() {
    lateinit var container: AppContainer
    override fun onCreate() {
        super.onCreate()
        if (!::container.isInitialized) container = AppContainer(this)
    }
}

val Context.container: AppContainer get() = (applicationContext as MessApp).container
