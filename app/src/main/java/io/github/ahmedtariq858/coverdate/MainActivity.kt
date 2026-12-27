package io.github.ahmedtariq858.coverdate

import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.lifecycleScope
import io.github.ahmedtariq858.coverdate.domain.Settings
import io.github.ahmedtariq858.coverdate.ui.AppNavigation
import io.github.ahmedtariq858.coverdate.ui.lock.LockScreen
import io.github.ahmedtariq858.coverdate.ui.lock.phoneHasScreenLock
import io.github.ahmedtariq858.coverdate.ui.theme.CoverDateTheme
import io.github.ahmedtariq858.coverdate.ui.theme.isDark
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private var settings by mutableStateOf<Settings?>(null)
    private var openItem by mutableStateOf<Long?>(null)
    private var phoneLocked by mutableStateOf(true)
    private val lock get() = (application as CoverDateApp).container.lock

    override fun onCreate(savedInstanceState: Bundle?) {
        val splash = installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        // Keep the splash until the theme and first screen are known, so nothing flickers.
        splash.setKeepOnScreenCondition { settings == null }
        val app = application as CoverDateApp
        lifecycleScope.launch { app.container.settings.settings.collect { settings = it } }
        // Only a fresh start follows the notification, not a rotation of the screen.
        if (savedInstanceState == null) readItem(intent)

        setContent {
            val current = settings ?: return@setContent
            val dark = isDark(current.theme)
            LaunchedEffect(current.appLock) { hideFromRecents(current.appLock) }
            DisposableEffect(dark) {
                val style = SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT) { dark }
                enableEdgeToEdge(style, style)
                onDispose { }
            }
            CoverDateTheme(dark) {
                Surface(color = MaterialTheme.colorScheme.background) {
                    val locked by lock.locked.collectAsStateWithLifecycle()
                    // Keeps typed text and the open screen while the lock screen replaces everything.
                    val holder = rememberSaveableStateHolder()
                    if (current.appLock && locked && phoneLocked) {
                        LockScreen(lock::unlock)
                    } else {
                        holder.SaveableStateProvider("app") {
                            AppNavigation(app, !current.onboarded, openItem, { openItem = null })
                        }
                    }
                }
            }
        }
    }

    override fun onStart() {
        super.onStart()
        phoneLocked = phoneHasScreenLock(this)
        lock.onReturn()
    }

    override fun onStop() {
        lock.onLeave()
        super.onStop()
    }

    /** With app lock on, the recent apps list must not show what was on screen. */
    private fun hideFromRecents(hide: Boolean) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            setRecentsScreenshotEnabled(!hide)
        } else if (hide) {
            // Older versions can only do this by blocking screenshots as well.
            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        } else {
            window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        readItem(intent)
    }

    private fun readItem(intent: Intent) {
        val id = intent.getLongExtra(EXTRA_ITEM_ID, 0)
        if (id > 0) openItem = id
    }

    companion object {
        const val EXTRA_ITEM_ID = "item_id"
    }
}
