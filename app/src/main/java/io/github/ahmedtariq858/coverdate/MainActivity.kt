package io.github.ahmedtariq858.coverdate

import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.lifecycleScope
import io.github.ahmedtariq858.coverdate.domain.Settings
import io.github.ahmedtariq858.coverdate.ui.AppNavigation
import io.github.ahmedtariq858.coverdate.ui.theme.CoverDateTheme
import io.github.ahmedtariq858.coverdate.ui.theme.isDark
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private var settings by mutableStateOf<Settings?>(null)
    private var openItem by mutableStateOf<Long?>(null)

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
            DisposableEffect(dark) {
                val style = SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT) { dark }
                enableEdgeToEdge(style, style)
                onDispose { }
            }
            CoverDateTheme(dark) {
                Surface(color = MaterialTheme.colorScheme.background) {
                    AppNavigation(app, !current.onboarded, openItem, { openItem = null })
                }
            }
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
