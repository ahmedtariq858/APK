package io.github.ahmedtariq858.coverdate.reminders

import android.Manifest
import android.app.NotificationManager
import androidx.test.core.app.ApplicationProvider
import androidx.work.Configuration
import androidx.work.ListenableWorker
import androidx.work.WorkManager
import androidx.work.testing.SynchronousExecutor
import androidx.work.testing.TestListenableWorkerBuilder
import androidx.work.testing.WorkManagerTestInitHelper
import io.github.ahmedtariq858.coverdate.MainActivity
import io.github.ahmedtariq858.coverdate.TestApp
import io.github.ahmedtariq858.coverdate.domain.Category
import io.github.ahmedtariq858.coverdate.domain.Item
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import java.time.LocalDate

@RunWith(RobolectricTestRunner::class)
@Config(application = TestApp::class)
class ReminderWorkerTest {
    private val app: TestApp = ApplicationProvider.getApplicationContext()
    private val manager = app.getSystemService(NotificationManager::class.java)

    @Before fun setUp() {
        val config = Configuration.Builder().setExecutor(SynchronousExecutor()).build()
        WorkManagerTestInitHelper.initializeTestWorkManager(app, config)
    }

    private fun add(days: Long, vararg reminders: Int) = runBlocking {
        app.container.items.save(
            Item(name = "Passport", category = Category.ID_TRAVEL, expiryDate = LocalDate.now().plusDays(days), reminders = reminders.toSet()),
        )
    }

    private fun work() = runBlocking {
        assertEquals(ListenableWorker.Result.success(), TestListenableWorkerBuilder<ReminderWorker>(app).build().doWork())
    }

    @Test fun notifiesOnceAndOpensTheItem() {
        shadowOf(app).grantPermissions(Manifest.permission.POST_NOTIFICATIONS)
        val id = add(7, 7, 30)
        add(8, 7)
        work()
        val shown = manager.activeNotifications.single().notification
        assertEquals("Passport: 7 days left", shown.extras.getString("android.title"))
        val intent = shadowOf(shown.contentIntent).savedIntent
        assertEquals(id, intent.getLongExtra(MainActivity.EXTRA_ITEM_ID, 0))
        manager.cancelAll()
        work()
        assertEquals(0, manager.activeNotifications.size)
    }

    @Test fun reminderWaitsUntilPermissionIsGiven() {
        add(0, 0)
        shadowOf(app).denyPermissions(Manifest.permission.POST_NOTIFICATIONS)
        work()
        assertEquals(0, manager.activeNotifications.size)
        shadowOf(app).grantPermissions(Manifest.permission.POST_NOTIFICATIONS)
        work()
        assertEquals("Passport: Ends today", manager.activeNotifications.single().notification.extras.getString("android.title"))
    }

    @Test fun onlyOneDailyJobExists() {
        app.container.scheduler.ensureScheduled(9)
        app.container.scheduler.reschedule(18)
        app.container.scheduler.ensureScheduled(9)
        val jobs = WorkManager.getInstance(app).getWorkInfosForUniqueWork(ReminderScheduler.WORK_NAME).get()
        assertEquals(1, jobs.size)
        val next = java.time.Instant.ofEpochMilli(jobs.single().nextScheduleTimeMillis).atZone(java.time.ZoneId.systemDefault())
        assertEquals(18, next.hour)
        assertTrue(next.isAfter(java.time.ZonedDateTime.now()))
    }
}
