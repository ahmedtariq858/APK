package com.guesttally.app

import android.Manifest
import android.app.Notification
import android.app.NotificationManager
import androidx.test.core.app.ApplicationProvider
import androidx.work.Configuration
import androidx.work.ListenableWorker
import androidx.work.WorkInfo
import androidx.work.WorkManager
import androidx.work.testing.SynchronousExecutor
import androidx.work.testing.TestListenableWorkerBuilder
import androidx.work.testing.WorkManagerTestInitHelper
import com.guesttally.app.reminders.ReminderScheduler
import com.guesttally.app.reminders.ReminderWorker
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf

@RunWith(RobolectricTestRunner::class)
class ReminderTest {
    private val app: GuestTallyApp = ApplicationProvider.getApplicationContext()
    private val manager = app.getSystemService(NotificationManager::class.java)
    private val today = LocalDate.now()

    @Before fun setUp() {
        WorkManagerTestInitHelper.initializeTestWorkManager(app, Configuration.Builder().setExecutor(SynchronousExecutor()).build())
        runBlocking {
            app.container.plans.replaceAll(listOf(UiTestBase.sample(today = today.minusDays(33))))
            app.container.settings.update { it.copy(reminderHour = 9, lastReminder = null) }
        }
    }

    private fun work() = runBlocking { assertEquals(ListenableWorker.Result.success(), TestListenableWorkerBuilder<ReminderWorker>(app).build().doWork()) }
    private fun allow() = shadowOf(app).grantPermissions(Manifest.permission.POST_NOTIFICATIONS)

    @Test fun showsOneMessageADayAndKeepsNamesOffTheLockScreen() {
        allow()
        work()
        val shown = manager.activeNotifications.single().notification
        assertEquals("2 things are due", shown.extras.getString("android.title"))
        assertEquals(
            "Give the caterer the final count: Today\nCaterer: Today, ৳1,10,000 to pay", shown.extras.getCharSequence("android.bigText").toString(),
        )
        assertEquals(Notification.VISIBILITY_PRIVATE, shown.visibility)
        assertNull(shown.publicVersion.extras.getCharSequence("android.text"))
        manager.cancelAll()
        work()
        assertEquals("not twice on one day", 0, manager.activeNotifications.size)
    }

    @Test fun waitsForPermissionAndStopsWhenTurnedOff() {
        shadowOf(app).denyPermissions(Manifest.permission.POST_NOTIFICATIONS)
        work()
        assertEquals(0, manager.activeNotifications.size)
        assertNull(runBlocking { app.container.settings.settings.first().lastReminder })
        allow()
        runBlocking { app.container.settings.update { it.copy(reminderHour = null) } }
        work()
        assertEquals("turned off", 0, manager.activeNotifications.size)
        runBlocking { app.container.settings.update { it.copy(reminderHour = 9) } }
        work()
        assertEquals(1, manager.activeNotifications.size)
    }

    @Test fun onlyOneDailyJobExists() {
        val scheduler = app.container.scheduler
        scheduler.ensureScheduled(9)
        scheduler.reschedule(18)
        scheduler.ensureScheduled(9)
        fun jobs() = WorkManager.getInstance(app).getWorkInfosForUniqueWork(ReminderScheduler.WORK_NAME).get()
        val next = Instant.ofEpochMilli(jobs().single().nextScheduleTimeMillis).atZone(ZoneId.systemDefault())
        assertEquals(18, next.hour)
        assertTrue(next.isAfter(ZonedDateTime.now()))
        scheduler.cancel()
        assertTrue(jobs().all { it.state == WorkInfo.State.CANCELLED })
    }
}
