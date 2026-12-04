package com.apk.filemanager

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.apk.filemanager.data.ThemeMode
import com.apk.filemanager.ui.navigation.AppNavigation
import com.apk.filemanager.ui.permission.PermissionScreen
import com.apk.filemanager.ui.theme.FileManagerTheme
import com.apk.filemanager.util.StoragePermission
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking

class MainActivity : ComponentActivity() {

    private var hasPermission by mutableStateOf(false)

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        hasPermission = StoragePermission.isGranted(this)

        val settingsRepo = (application as FileManagerApp).container.settingsRepository
        // Reading the small preferences file up front avoids a theme flash on cold start.
        val initialSettings = runBlocking { settingsRepo.settings.first() }

        setContent {
            val settings by settingsRepo.settings.collectAsStateWithLifecycle(initialValue = initialSettings)
            val dark = when (settings.themeMode) {
                ThemeMode.SYSTEM -> isSystemInDarkTheme()
                ThemeMode.LIGHT -> false
                ThemeMode.DARK -> true
            }
            FileManagerTheme(darkTheme = dark, dynamicColor = settings.dynamicColor) {
                Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                    AnimatedContent(
                        targetState = hasPermission,
                        transitionSpec = { fadeIn(tween(300)) togetherWith fadeOut(tween(200)) },
                        label = "permission",
                    ) { granted ->
                        if (granted) AppNavigation()
                        else PermissionScreen(onResult = { hasPermission = StoragePermission.isGranted(this@MainActivity) })
                    }
                }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        hasPermission = StoragePermission.isGranted(this)
    }
}

