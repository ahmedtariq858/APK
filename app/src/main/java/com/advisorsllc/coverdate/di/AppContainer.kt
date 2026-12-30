package com.advisorsllc.coverdate.di

import android.content.Context
import android.os.SystemClock
import androidx.room.Room
import com.advisorsllc.coverdate.data.DataStoreSettingsRepository
import com.advisorsllc.coverdate.data.ClaimPack
import com.advisorsllc.coverdate.data.PhotoStore
import com.advisorsllc.coverdate.data.RoomItemRepository
import com.advisorsllc.coverdate.data.ZipBackupRepository
import com.advisorsllc.coverdate.data.db.AppDatabase
import com.advisorsllc.coverdate.domain.AppLock
import com.advisorsllc.coverdate.domain.BackupRepository
import com.advisorsllc.coverdate.domain.SettingsRepository
import com.advisorsllc.coverdate.reminders.Notifier
import com.advisorsllc.coverdate.reminders.ReminderScheduler

/** Creates each shared object once. This is the app's whole dependency injection. */
class AppContainer(context: Context) {
    private val database = Room.databaseBuilder(context, AppDatabase::class.java, "coverdate.db").build()

    val photos = PhotoStore(context)
    val items = RoomItemRepository(database, photos)
    val settings: SettingsRepository = DataStoreSettingsRepository(context)
    val backup: BackupRepository = ZipBackupRepository(items, photos, context.cacheDir)
    val claimPack = ClaimPack(context, photos)
    val lock = AppLock(SystemClock::elapsedRealtime)
    val notifier = Notifier(context)
    val scheduler = ReminderScheduler(context)
}
