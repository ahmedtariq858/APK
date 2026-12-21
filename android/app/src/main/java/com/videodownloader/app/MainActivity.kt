package com.videodownloader.app

import android.Manifest
import android.app.DownloadManager
import android.content.ClipboardManager
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.view.Menu
import android.view.MenuItem
import android.view.View
import android.view.inputmethod.InputMethodManager
import android.widget.ArrayAdapter
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.snackbar.Snackbar
import com.videodownloader.app.databinding.ActivityMainBinding
import com.yausername.youtubedl_android.YoutubeDL
import java.util.Locale

class MainActivity : AppCompatActivity() {

    private lateinit var b: ActivityMainBinding
    private var quality = Quality.BEST
    private var pendingStart: (() -> Unit)? = null

    private val askNotifications =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { }

    private val askStorage =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            val start = pendingStart
            pendingStart = null
            if (granted) start?.invoke() else snack(getString(R.string.storage_needed))
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        b = ActivityMainBinding.inflate(layoutInflater)
        setContentView(b.root)
        setSupportActionBar(b.toolbar)

        val prefs = getSharedPreferences("app", MODE_PRIVATE)
        quality = Quality.entries.getOrElse(prefs.getInt("quality", 0)) { Quality.BEST }
        b.playlist.isChecked = prefs.getBoolean("playlist", false)

        val labels = Quality.entries.map { getString(it.labelRes) }
        b.quality.setAdapter(ArrayAdapter(this, android.R.layout.simple_list_item_1, labels))
        b.quality.setText(labels[quality.ordinal], false)
        b.quality.setOnItemClickListener { _, _, pos, _ -> quality = Quality.entries[pos] }

        b.paste.setOnClickListener { pasteFromClipboard() }
        b.download.setOnClickListener { startDownload() }
        b.cancel.setOnClickListener { DownloadService.cancel(this) }

        DownloadState.status.observe(this) { render(it) }
        DownloadState.log.observe(this) { text ->
            b.log.text = text
            b.logHeader.visibility = if (text.isBlank()) View.GONE else View.VISIBLE
            b.log.visibility = b.logHeader.visibility
        }

        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            askNotifications.launch(Manifest.permission.POST_NOTIFICATIONS)
        }

        if (savedInstanceState == null) handleShare(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleShare(intent)
    }

    /** A link shared from YouTube / Facebook / Telegram etc. */
    private fun handleShare(intent: Intent?) {
        if (intent?.action != Intent.ACTION_SEND) return
        val text = intent.getStringExtra(Intent.EXTRA_TEXT) ?: return
        val links = findLinks(text)
        if (links.isEmpty()) return
        addLinks(links)
        snack(getString(R.string.link_added))
    }

    private fun pasteFromClipboard() {
        val cm = getSystemService(CLIPBOARD_SERVICE) as ClipboardManager
        val text = cm.primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(this)?.toString()
        val links = findLinks(text.orEmpty())
        if (links.isEmpty()) {
            snack(getString(R.string.clipboard_empty))
        } else {
            addLinks(links)
        }
    }

    private fun addLinks(links: List<String>) {
        val existing = findLinks(b.links.text?.toString().orEmpty())
        val all = (existing + links).distinct()
        b.links.setText(all.joinToString("\n"))
        b.links.setSelection(b.links.text?.length ?: 0)
        b.linksLayout.error = null
    }

    private fun startDownload() {
        val urls = findLinks(b.links.text?.toString().orEmpty())
        if (urls.isEmpty()) {
            b.linksLayout.error = getString(R.string.no_links)
            return
        }
        b.linksLayout.error = null
        getSharedPreferences("app", MODE_PRIVATE).edit()
            .putInt("quality", quality.ordinal)
            .putBoolean("playlist", b.playlist.isChecked)
            .apply()

        val start = {
            DownloadService.download(this, ArrayList(urls), quality, b.playlist.isChecked)
            b.links.setText("")
            hideKeyboard()
        }
        if (Build.VERSION.SDK_INT < 29 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED
        ) {
            pendingStart = start
            askStorage.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE)
        } else {
            start()
        }
    }

    private fun render(s: DownloadState.Status) {
        val hasSomething = s.running || s.message.isNotEmpty()
        b.statusCard.visibility = if (hasSomething) View.VISIBLE else View.GONE
        b.statusTitle.text = s.title
        b.statusTitle.visibility = if (s.title.isEmpty()) View.GONE else View.VISIBLE
        b.statusMessage.text = buildString {
            append(s.message)
            if (s.running && s.progress in 0f..99.9f && s.progress > 0f) {
                append("  ").append(String.format(Locale.getDefault(), "%.1f%%", s.progress))
                if (s.etaSeconds > 0) {
                    append(" · ").append(getString(R.string.time_left, formatEta(s.etaSeconds)))
                }
            }
            if (s.queued > 0) append("\n").append(getString(R.string.queued, s.queued))
        }
        if (s.running) {
            b.progress.visibility = View.VISIBLE
            if (s.progress < 0) {
                b.progress.isIndeterminate = true
            } else {
                b.progress.isIndeterminate = false
                b.progress.setProgressCompat(s.progress.toInt(), true)
            }
        } else {
            b.progress.visibility = View.GONE
        }
        b.cancel.visibility = if (s.running) View.VISIBLE else View.GONE
    }

    private fun formatEta(sec: Long): String =
        if (sec >= 3600) String.format(Locale.getDefault(), "%d:%02d:%02d", sec / 3600, sec / 60 % 60, sec % 60)
        else String.format(Locale.getDefault(), "%d:%02d", sec / 60, sec % 60)

    override fun onCreateOptionsMenu(menu: Menu): Boolean {
        menuInflater.inflate(R.menu.main, menu)
        return true
    }

    override fun onOptionsItemSelected(item: MenuItem): Boolean {
        when (item.itemId) {
            R.id.menu_open -> openDownloads()
            R.id.menu_update -> DownloadService.update(this)
            R.id.menu_clear_log -> b.log.text = ""
            R.id.menu_about -> showAbout()
            else -> return super.onOptionsItemSelected(item)
        }
        return true
    }

    private fun openDownloads() {
        try {
            startActivity(Intent(DownloadManager.ACTION_VIEW_DOWNLOADS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (e: Exception) {
            snack(getString(R.string.saved_in_folder))
        }
    }

    private fun showAbout() {
        val version = YoutubeDL.versionName(this) ?: getString(R.string.engine_bundled)
        MaterialAlertDialogBuilder(this)
            .setTitle(R.string.app_name)
            .setMessage(getString(R.string.about_text, version))
            .setPositiveButton(android.R.string.ok, null)
            .show()
    }

    private fun hideKeyboard() {
        val imm = getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager
        imm.hideSoftInputFromWindow(b.links.windowToken, 0)
        b.links.clearFocus()
    }

    private fun snack(text: String) = Snackbar.make(b.root, text, Snackbar.LENGTH_LONG).show()

    companion object {
        private val LINK = Regex("""https?://[^\s<>"']+""")

        /** Every link in a piece of text, e.g. "Watch this! https://youtu.be/abc". */
        fun findLinks(text: String): List<String> =
            LINK.findAll(text).map { it.value.trimEnd('.', ',', ')', ']', '!', '?') }.distinct().toList()
    }
}
