package com.guesttally.app

import android.content.Context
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
import com.guesttally.app.domain.Settings
import com.guesttally.app.ui.AppNavigation
import com.guesttally.app.ui.theme.GuestTallyTheme
import com.guesttally.app.ui.theme.isDark
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private var settings by mutableStateOf<Settings?>(null)

    override fun attachBaseContext(newBase: Context) = super.attachBaseContext(AppLanguage.wrap(newBase))

    override fun onCreate(savedInstanceState: Bundle?) {
        val splash = installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        // Keep the splash until the theme and first screen are known, so nothing flickers.
        splash.setKeepOnScreenCondition { settings == null }
        val container = (application as GuestTallyApp).container
        lifecycleScope.launch { container.settings.settings.collect { settings = it } }

        setContent {
            val current = settings ?: return@setContent
            val dark = isDark(current.theme)
            DisposableEffect(dark) {
                val style = SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT) { dark }
                enableEdgeToEdge(style, style)
                onDispose { }
            }
            GuestTallyTheme(dark) {
                Surface(color = MaterialTheme.colorScheme.background) { AppNavigation(container, current) }
            }
        }
    }
}
