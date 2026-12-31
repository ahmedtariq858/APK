package com.guesttally.app.di

import android.content.Context
import androidx.room.Room
import com.guesttally.app.data.DataStoreSettingsRepository
import com.guesttally.app.data.RoomPlanRepository
import com.guesttally.app.data.ZipBackupRepository
import com.guesttally.app.data.db.AppDatabase
import com.guesttally.app.domain.BackupRepository
import com.guesttally.app.domain.PlanRepository
import com.guesttally.app.domain.SettingsRepository
import com.guesttally.app.pro.ProStore
import com.guesttally.app.pro.createProStore
import com.guesttally.app.reminders.Notifier
import com.guesttally.app.reminders.ReminderScheduler
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob

/** Creates each shared object once. This is the app's whole dependency injection. */
class AppContainer(context: Context) {
    private val database = Room.databaseBuilder(context, AppDatabase::class.java, "guesttally.db").build()

    /** For work that must finish even if the user leaves the screen, such as writing a backup. */
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    val plans: PlanRepository = RoomPlanRepository(database)
    val settings: SettingsRepository = DataStoreSettingsRepository(context)
    val scheduler = ReminderScheduler(context)
    val notifier = Notifier(context)
    val pro: ProStore = createProStore(context, settings, scope)
    val backup: BackupRepository = ZipBackupRepository(plans)
}
