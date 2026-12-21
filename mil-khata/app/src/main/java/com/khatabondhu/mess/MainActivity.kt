package com.khatabondhu.mess

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.khatabondhu.mess.ui.MessRoot
import com.khatabondhu.mess.util.Fmt

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        Fmt.bangla = container.settings.current.banglaDigits
        setContent { MessRoot(container) }
    }
}
