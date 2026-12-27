package io.github.ahmedtariq858.coverdate.di

import android.content.Context
import android.os.SystemClock
import androidx.room.Room
import io.github.ahmedtariq858.coverdate.data.DataStoreSettingsRepository
import io.github.ahmedtariq858.coverdate.data.ClaimPack
import io.github.ahmedtariq858.coverdate.data.PhotoStore
import io.github.ahmedtariq858.coverdate.data.RoomItemRepository
import io.github.ahmedtariq858.coverdate.data.ZipBackupRepository
import io.github.ahmedtariq858.coverdate.data.db.AppDatabase
import io.github.ahmedtariq858.coverdate.domain.AppLock
import io.github.ahmedtariq858.coverdate.domain.BackupRepository
import io.github.ahmedtariq858.coverdate.domain.SettingsRepository
import io.github.ahmedtariq858.coverdate.reminders.Notifier
import io.github.ahmedtariq858.coverdate.reminders.ReminderScheduler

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
