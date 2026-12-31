package com.guesttally.app.reminders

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
import com.guesttally.app.AppLanguage
import com.guesttally.app.GuestTallyApp
import com.guesttally.app.MainActivity
import com.guesttally.app.R
import com.guesttally.app.domain.DueItem
import com.guesttally.app.domain.DueItems
import com.guesttally.app.ui.components.Formatter
import java.time.LocalDate
import java.time.ZonedDateTime
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.first

/** Checks once a day, near the hour the user chose. Nothing is scheduled while reminders are off. */
class ReminderScheduler(private val context: Context) {
    /** Called at every start. Keeps an existing schedule, so opening the app never delays a reminder. */
    fun ensureScheduled(hour: Int) = enqueue(hour, ExistingPeriodicWorkPolicy.KEEP)

    fun reschedule(hour: Int) = enqueue(hour, ExistingPeriodicWorkPolicy.UPDATE)

    fun cancel() {
        WorkManager.getInstance(context).cancelUniqueWork(WORK_NAME)
    }

    private fun enqueue(hour: Int, policy: ExistingPeriodicWorkPolicy) {
        // The next time is set by the clock rather than "24 hours later", so it stays at the
        // chosen hour when daylight saving starts or the user changes time zone.
        val request = PeriodicWorkRequestBuilder<ReminderWorker>(24, TimeUnit.HOURS)
            .setNextScheduleTimeOverride(nextRun(hour, ZonedDateTime.now()).toInstant().toEpochMilli())
            .build()
        WorkManager.getInstance(context).enqueueUniquePeriodicWork(WORK_NAME, policy, request)
    }

    companion object {
        const val WORK_NAME = "daily-reminder"
        const val DEFAULT_HOUR = 9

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
        // For example a full phone. WorkManager tries again later.
        Result.retry()
    }

    private suspend fun check() {
        val container = (applicationContext as GuestTallyApp).container
        val settings = container.settings.settings.first()
        val hour = settings.reminderHour ?: return
        val today = LocalDate.now()
        // Without permission the day is not marked as done, so what was missed is shown once it is allowed.
        if (settings.lastReminder != today && container.notifier.canNotify()) {
            val due = DueItems.find(container.plans.getAll(), today, settings.lastReminder)
            if (due.isNotEmpty()) container.notifier.show(due, today)
            container.settings.update { it.copy(lastReminder = today) }
        }
        container.scheduler.reschedule(hour)
    }
}

class Notifier(private val app: Context) {
    private val manager = NotificationManagerCompat.from(app)

    fun canNotify(): Boolean = hasPermission() && manager.areNotificationsEnabled() &&
        manager.getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE

    fun hasPermission(): Boolean = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
        ContextCompat.checkSelfPermission(app, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    @SuppressLint("MissingPermission") // The worker calls canNotify() first.
    fun show(due: List<DueItem>, today: LocalDate) {
        // Older Android versions do not know the language chosen inside the app.
        val context = AppLanguage.wrap(app)
        val format = Formatter.of(context)
        manager.createNotificationChannel(
            NotificationChannel(CHANNEL, context.getString(R.string.reminders), NotificationManager.IMPORTANCE_DEFAULT),
        )
        val title = context.resources.getQuantityString(R.plurals.things_due, due.size, format.number(due.size))
        val lines = lines(context, format, due, today)
        val open = Intent(app, MainActivity::class.java).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        // A locked phone shows only how many, never names or amounts.
        val hidden = NotificationCompat.Builder(app, CHANNEL).setSmallIcon(R.drawable.ic_tasks).setContentTitle(title).build()
        manager.notify(
            1,
            NotificationCompat.Builder(app, CHANNEL)
                .setSmallIcon(R.drawable.ic_tasks)
                .setContentTitle(title)
                .setContentText(lines.first())
                .setStyle(NotificationCompat.BigTextStyle().bigText(lines.joinToString("\n")))
                .setContentIntent(PendingIntent.getActivity(app, 0, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
                .setAutoCancel(true)
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                .setPublicVersion(hidden)
                .build(),
        )
    }

    private fun lines(context: Context, format: Formatter, due: List<DueItem>, today: LocalDate): List<String> {
        val manyPlans = due.distinctBy { it.planName }.size > 1
        val shown = due.take(MAX_LINES).map { item ->
            val day = when (item.date) {
                today -> context.getString(R.string.today)
                today.plusDays(1) -> context.getString(R.string.tomorrow)
                else -> context.getString(R.string.overdue_date, format.shortDate(item.date))
            }
            val title = if (manyPlans) context.getString(R.string.with_event, item.title, item.planName) else item.title
            if (item.owedMinor == null) context.getString(R.string.due_task, title, day)
            else context.getString(R.string.due_payment, title, day, format.money(item.owedMinor, item.currency))
        }
        val left = due.size - shown.size
        return if (left == 0) shown else shown + context.getString(R.string.and_more, format.number(left))
    }

    companion object {
        const val CHANNEL = "reminders"
        private const val MAX_LINES = 6
    }
}
