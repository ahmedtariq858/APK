package io.github.ahmedtariq858.coverdate.reminders

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import io.github.ahmedtariq858.coverdate.CoverDateApp
import io.github.ahmedtariq858.coverdate.MainActivity
import io.github.ahmedtariq858.coverdate.R
import io.github.ahmedtariq858.coverdate.domain.Item
import io.github.ahmedtariq858.coverdate.domain.TimeLeft
import io.github.ahmedtariq858.coverdate.ui.components.formatDate
import io.github.ahmedtariq858.coverdate.ui.components.text
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.first
import java.time.LocalDate
import java.time.ZonedDateTime
import java.util.concurrent.TimeUnit

/** Runs the reminder check once a day, near the hour the user chose. */
class ReminderScheduler(private val context: Context) {
    /** Called at every start. Keeps an existing schedule, so opening the app never delays a reminder. */
    fun ensureScheduled(hour: Int) = enqueue(hour, ExistingPeriodicWorkPolicy.KEEP)

    fun reschedule(hour: Int) = enqueue(hour, ExistingPeriodicWorkPolicy.UPDATE)

    private fun enqueue(hour: Int, policy: ExistingPeriodicWorkPolicy) {
        // The next time is set by the clock rather than "24 hours later", so it stays at the
        // chosen hour when daylight saving starts or the user changes time zone.
        val request = PeriodicWorkRequestBuilder<ReminderWorker>(24, TimeUnit.HOURS)
            .setNextScheduleTimeOverride(nextRun(hour, ZonedDateTime.now()).toInstant().toEpochMilli())
            .build()
        WorkManager.getInstance(context).enqueueUniquePeriodicWork(WORK_NAME, policy, request)
    }

    companion object {
        const val WORK_NAME = "daily-reminders"

        fun nextRun(hour: Int, now: ZonedDateTime): ZonedDateTime {
            val today = now.toLocalDate().atTime(hour, 0).atZone(now.zone)
            return if (today.isAfter(now)) today else now.toLocalDate().plusDays(1).atTime(hour, 0).atZone(now.zone)
        }
    }
}

class ReminderWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result = try {
        check()
        Result.success()
    } catch (e: CancellationException) {
        throw e
    } catch (_: Exception) {
        // For example a full disk. WorkManager tries again later; unsent reminders stay unsent.
        Result.retry()
    }

    private suspend fun check() {
        val container = (applicationContext as CoverDateApp).container
        val notifier = container.notifier
        // Without permission nothing is marked as sent, so reminders appear once it is allowed.
        if (notifier.canNotify()) {
            container.items.dueReminders(LocalDate.now()).forEach { due ->
                notifier.show(due.item)
                container.items.markNotified(due)
            }
        }
        container.scheduler.reschedule(container.settings.settings.first().reminderHour)
    }
}

class Notifier(private val context: Context) {
    private val manager = NotificationManagerCompat.from(context)

    fun createChannel() {
        val channel = NotificationChannel(
            CHANNEL,
            context.getString(R.string.channel_name),
            NotificationManager.IMPORTANCE_DEFAULT,
        ).apply { description = context.getString(R.string.channel_description) }
        manager.createNotificationChannel(channel)
    }

    fun hasPermission(): Boolean = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
        ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
        PackageManager.PERMISSION_GRANTED

    fun canNotify(): Boolean = hasPermission() && manager.areNotificationsEnabled() &&
        manager.getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE

    @SuppressLint("MissingPermission") // The worker calls canNotify() first.
    fun show(item: Item) {
        val open = Intent(context, MainActivity::class.java)
            .putExtra(MainActivity.EXTRA_ITEM_ID, item.id)
            .setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        val left = TimeLeft.of(item.expiryDate, LocalDate.now()).text(context.resources)
        val end = context.getString(R.string.notification_body, formatDate(item.expiryDate))
        val hidden = NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(context.getString(R.string.notification_hidden))
            .build()
        val notification = NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(ContextCompat.getColor(context, R.color.cobalt))
            .setContentTitle(context.getString(R.string.notification_title, item.name, left))
            .setContentText(end)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            // Follows the phone's "hide sensitive content on lock screen" setting.
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setPublicVersion(hidden)
            .setAutoCancel(true)
            .setContentIntent(
                PendingIntent.getActivity(
                    context,
                    item.id.toInt(),
                    open,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                ),
            )
            .build()
        manager.notify(item.id.toInt(), notification)
    }

    fun cancel(itemId: Long) = manager.cancel(itemId.toInt())

    private companion object {
        const val CHANNEL = "reminders"
    }
}
