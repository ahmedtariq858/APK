package com.videodownloader.app

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.yausername.ffmpeg.FFmpeg
import com.yausername.youtubedl_android.YoutubeDL
import com.yausername.youtubedl_android.YoutubeDLException
import com.yausername.youtubedl_android.YoutubeDLRequest
import java.io.File
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/**
 * Runs downloads one after another in the background, with a notification,
 * so they keep going when the user leaves the app or turns the screen off.
 */
class DownloadService : Service() {

    private val worker = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())

    /** Jobs waiting or running. Only changed on the main thread. */
    private var pending = 0

    /** Increased by Cancel: jobs queued before it are skipped. */
    @Volatile private var generation = 0
    @Volatile private var currentProcessId: String? = null
    private var lastNotify = 0L
    private var wakeLock: PowerManager.WakeLock? = null
    @Volatile private var saved = 0
    @Volatile private var failed = 0

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        goForeground()
        when (intent?.action) {
            ACTION_DOWNLOAD -> {
                val urls = intent.getStringArrayListExtra(EXTRA_URLS).orEmpty()
                val quality = Quality.entries[intent.getIntExtra(EXTRA_QUALITY, 0)]
                val playlist = intent.getBooleanExtra(EXTRA_PLAYLIST, false)
                if (pending == 0) {
                    saved = 0
                    failed = 0
                }
                val gen = generation
                for (url in urls) enqueue { if (gen == generation) runDownload(url, quality, playlist) }
            }
            ACTION_UPDATE -> enqueue { runUpdate(manual = true) }
            ACTION_CANCEL -> cancelAll()
        }
        if (pending == 0) stopNow()
        return START_NOT_STICKY
    }

    private fun enqueue(job: () -> Unit) {
        pending++
        DownloadState.update { it.copy(running = true, queued = pending - 1) }
        acquireWakeLock()
        worker.execute {
            try {
                job()
            } catch (e: Throwable) {
                DownloadState.log("Unexpected error: ${e.message}")
            }
            main.post { jobFinished() }
        }
    }

    private fun jobFinished() {
        pending--
        DownloadState.update { it.copy(queued = (pending - 1).coerceAtLeast(0)) }
        if (pending > 0) return
        val cancelled = DownloadState.get().message == getString(R.string.cancelled)
        if (!cancelled && saved + failed > 1) {
            DownloadState.update { it.copy(message = getString(R.string.all_done, saved, failed)) }
        }
        stopNow()
    }

    private fun stopNow() {
        DownloadState.update { it.copy(running = false, queued = 0, progress = if (it.progress >= 0) it.progress else -1f) }
        releaseWakeLock()
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun cancelAll() {
        generation++
        currentProcessId?.let { YoutubeDL.getInstance().destroyProcessById(it) }
        DownloadState.update { it.copy(message = getString(R.string.cancelled), progress = -1f) }
    }

    // ---------------------------------------------------------------- work (worker thread)

    private fun ensureReady() {
        if (initialized) return
        DownloadState.update { it.copy(title = "", progress = -1f, message = getString(R.string.preparing)) }
        YoutubeDL.getInstance().init(applicationContext)
        FFmpeg.getInstance().init(applicationContext)
        initialized = true
        // Sites change often; refresh yt-dlp at most once a day.
        val prefs = getSharedPreferences("app", MODE_PRIVATE)
        val last = prefs.getLong("last_update", 0)
        if (System.currentTimeMillis() - last > TimeUnit.HOURS.toMillis(24)) {
            runUpdate(manual = false)
        }
    }

    private fun runUpdate(manual: Boolean) {
        try {
            if (!initialized) {
                ensureReady()
                if (!manual) return
            }
            DownloadState.update { it.copy(title = "", progress = -1f, message = getString(R.string.updating)) }
            val status = YoutubeDL.getInstance().updateYoutubeDL(applicationContext, YoutubeDL.UpdateChannel.STABLE)
            getSharedPreferences("app", MODE_PRIVATE).edit()
                .putLong("last_update", System.currentTimeMillis()).apply()
            val version = YoutubeDL.getInstance().versionName(applicationContext) ?: "?"
            val msg = if (status == YoutubeDL.UpdateStatus.DONE) {
                getString(R.string.update_done, version)
            } else {
                getString(R.string.update_latest, version)
            }
            DownloadState.log(msg)
            DownloadState.update { it.copy(message = msg) }
        } catch (e: Exception) {
            val msg = getString(R.string.update_failed, e.cause?.message ?: e.message ?: "")
            DownloadState.log(msg)
            if (manual) DownloadState.update { it.copy(message = msg) }
        }
    }

    private fun runDownload(url: String, quality: Quality, playlist: Boolean) {
        try {
            ensureReady()
        } catch (e: Exception) {
            failed++
            fail(url, e.message ?: "init failed")
            return
        }

        val workDir = File(getExternalFilesDir(null) ?: filesDir, "work/" + UUID.randomUUID())
        workDir.mkdirs()
        val processId = UUID.randomUUID().toString()
        currentProcessId = processId
        DownloadState.log("▶ $url")
        DownloadState.update {
            it.copy(title = url, progress = -1f, etaSeconds = -1, message = getString(R.string.starting))
        }
        notifyProgress(force = true)

        val request = YoutubeDLRequest(url).apply {
            addOption("-o", workDir.absolutePath + "/%(title).80B [%(id)s].%(ext)s")
            addOption(if (playlist) "--yes-playlist" else "--no-playlist")
            if (playlist) addOption("--ignore-errors")
            addOption("--newline")
            addOption("--no-mtime")
            addOption("--retries", 5)
            addOption("--fragment-retries", 5)
            addOption("--concurrent-fragments", 4)
            // Print the title before each download so it can be shown.
            addOption("--print", "before_dl:$TITLE_MARK%(title)s")
            addOption("--no-simulate")
            addOption("--progress")
            quality.apply(this)
        }

        try {
            YoutubeDL.getInstance().execute(request, processId) { progress, eta, line ->
                onOutput(progress, eta, line)
            }
            val files = workDir.walkTopDown()
                .filter { it.isFile && !it.name.endsWith(".part") && !it.name.endsWith(".ytdl") }
                .toList()
            if (files.isEmpty()) {
                failed++
                fail(url, getString(R.string.nothing_saved))
            }
            for (f in files) {
                val result = Saver.save(this, f)
                saved++
                val msg = getString(R.string.saved, result.displayPath)
                DownloadState.log("✔ $msg")
                DownloadState.update { it.copy(progress = 100f, message = msg) }
                notifyDone(f.nameWithoutExtension, result)
            }
        } catch (e: YoutubeDL.CanceledException) {
            DownloadState.log(getString(R.string.cancelled))
        } catch (e: InterruptedException) {
            DownloadState.log(getString(R.string.cancelled))
        } catch (e: YoutubeDLException) {
            failed++
            fail(url, friendlyError(e.message ?: ""))
        } catch (e: Exception) {
            failed++
            fail(url, e.message ?: e.toString())
        } finally {
            currentProcessId = null
            workDir.deleteRecursively()
        }
    }

    private fun onOutput(progress: Float, eta: Long, line: String) {
        when {
            line.startsWith(TITLE_MARK) -> {
                val title = line.removePrefix(TITLE_MARK).trim()
                DownloadState.log("  $title")
                DownloadState.update { it.copy(title = title, progress = 0f, message = getString(R.string.downloading)) }
            }
            line.startsWith("[download]") && line.contains("%") -> {
                // At 100% the file may still be merged or converted (those steps print nothing).
                val done = line.contains("100%") || line.contains("100.0%")
                DownloadState.update {
                    if (done) it.copy(progress = -1f, message = getString(R.string.processing))
                    else it.copy(progress = progress, etaSeconds = eta, message = getString(R.string.downloading))
                }
            }
            line.startsWith("[Merger]") || line.startsWith("[ExtractAudio]") ||
                line.startsWith("[VideoConvertor]") || line.startsWith("[FixupM3u8]") -> {
                DownloadState.update { it.copy(progress = -1f, message = getString(R.string.processing)) }
            }
        }
        notifyProgress()
    }

    private fun fail(url: String, reason: String) {
        val msg = getString(R.string.failed, reason)
        DownloadState.log("✖ $url\n  $msg")
        DownloadState.update { it.copy(progress = -1f, message = msg) }
    }

    private fun friendlyError(raw: String): String {
        val lines = raw.lines().filter { it.startsWith("ERROR:") }.ifEmpty { raw.lines().filter { it.isNotBlank() }.takeLast(2) }
        var msg = lines.joinToString("\n") {
            it.removePrefix("ERROR: ").substringBefore("; please report this issue")
        }
        val low = msg.lowercase()
        msg += when {
            "login" in low || "private" in low || "sign in" in low || "cookies" in low ->
                "\n" + getString(R.string.tip_login)
            "unsupported url" in low -> "\n" + getString(R.string.tip_unsupported)
            "unable to download" in low || "network" in low || "timed out" in low ->
                "\n" + getString(R.string.tip_network)
            else -> ""
        }
        return msg
    }

    // ---------------------------------------------------------------- notifications

    private fun goForeground() {
        val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC else 0
        ServiceCompat.startForeground(this, NOTIF_PROGRESS, buildProgress(), type)
    }

    private fun buildProgress(): Notification {
        val s = DownloadState.get()
        val open = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val cancel = PendingIntent.getService(
            this, 1, Intent(this, DownloadService::class.java).setAction(ACTION_CANCEL),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val text = buildString {
            append(s.message.ifEmpty { getString(R.string.starting) })
            if (s.progress >= 0) append(" · ").append(s.progress.toInt()).append('%')
            if (s.queued > 0) append(" · ").append(getString(R.string.queued, s.queued))
        }
        return NotificationCompat.Builder(this, App.CH_PROGRESS)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle(s.title.ifEmpty { getString(R.string.notif_downloading) })
            .setContentText(text)
            .setProgress(100, s.progress.coerceAtLeast(0f).toInt(), s.progress < 0)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(open)
            .addAction(0, getString(R.string.cancel), cancel)
            .build()
    }

    private fun notifyProgress(force: Boolean = false) {
        val now = System.currentTimeMillis()
        if (!force && now - lastNotify < 700) return
        lastNotify = now
        notificationManager().notify(NOTIF_PROGRESS, buildProgress())
    }

    private fun notifyDone(title: String, result: Saver.Saved) {
        val view = if (result.uri != null) {
            Intent(Intent.ACTION_VIEW).setDataAndType(result.uri, result.mime)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        } else {
            Intent(this, MainActivity::class.java)
        }
        val pi = PendingIntent.getActivity(
            this, title.hashCode(), view, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val n = NotificationCompat.Builder(this, App.CH_DONE)
            .setSmallIcon(android.R.drawable.stat_sys_download_done)
            .setContentTitle(getString(R.string.notif_saved))
            .setContentText(title)
            .setStyle(NotificationCompat.BigTextStyle().bigText(title + "\n" + result.displayPath))
            .setContentIntent(pi)
            .setAutoCancel(true)
            .build()
        notificationManager().notify(title.hashCode(), n)
    }

    private fun notificationManager() = getSystemService(NOTIFICATION_SERVICE) as NotificationManager

    // ---------------------------------------------------------------- wake lock

    private fun acquireWakeLock() {
        if (wakeLock?.isHeld == true) return
        val pm = getSystemService(POWER_SERVICE) as PowerManager
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "VideoDownloader:download").apply {
            setReferenceCounted(false)
            acquire(TimeUnit.HOURS.toMillis(3))
        }
    }

    private fun releaseWakeLock() {
        wakeLock?.takeIf { it.isHeld }?.release()
        wakeLock = null
    }

    override fun onDestroy() {
        releaseWakeLock()
        worker.shutdownNow()
        super.onDestroy()
    }

    companion object {
        const val ACTION_DOWNLOAD = "download"
        const val ACTION_UPDATE = "update"
        const val ACTION_CANCEL = "cancel"
        const val EXTRA_URLS = "urls"
        const val EXTRA_QUALITY = "quality"
        const val EXTRA_PLAYLIST = "playlist"
        private const val NOTIF_PROGRESS = 1
        private const val TITLE_MARK = "@@TITLE@@"

        @Volatile private var initialized = false

        fun download(context: Context, urls: ArrayList<String>, quality: Quality, playlist: Boolean) {
            val i = Intent(context, DownloadService::class.java)
                .setAction(ACTION_DOWNLOAD)
                .putStringArrayListExtra(EXTRA_URLS, urls)
                .putExtra(EXTRA_QUALITY, quality.ordinal)
                .putExtra(EXTRA_PLAYLIST, playlist)
            ContextCompat.startForegroundService(context, i)
        }

        fun update(context: Context) {
            ContextCompat.startForegroundService(
                context, Intent(context, DownloadService::class.java).setAction(ACTION_UPDATE),
            )
        }

        fun cancel(context: Context) {
            ContextCompat.startForegroundService(
                context, Intent(context, DownloadService::class.java).setAction(ACTION_CANCEL),
            )
        }
    }
}
