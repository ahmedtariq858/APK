package com.khatabondhu.app

import android.os.Bundle
import android.os.SystemClock
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.khatabondhu.app.ui.KhataRoot
import com.khatabondhu.app.util.Fmt

class MainActivity : ComponentActivity() {
    private var stoppedAt = 0L

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        Fmt.bangla = container.settings.current.banglaDigits
        setContent { KhataRoot(container) }
    }

    override fun onStop() {
        super.onStop()
        if (!isChangingConfigurations) stoppedAt = SystemClock.elapsedRealtime()
    }

    override fun onStart() {
        super.onStart()
        // Re-lock if the user left the app for more than 30 seconds
        // (short trips to the SMS app / file picker don't ask for the PIN again).
        if (stoppedAt > 0 && SystemClock.elapsedRealtime() - stoppedAt > LOCK_AFTER_MS && container.settings.current.hasPin) {
            container.locked.value = true
        }
        stoppedAt = 0
    }

    companion object { const val LOCK_AFTER_MS = 30_000L }
}
