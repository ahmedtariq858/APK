package com.kerfwise.cutplanner

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Surface
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory

class MainActivity : ComponentActivity() {
    private val model: AppModel by viewModels { viewModelFactory { initializer { AppModel(application) } } }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        setContent { KerfWiseTheme { Root(model) } }
    }
}

private val light = lightColorScheme(
    primary = Color(0xFF17405C), onPrimary = Color.White,
    primaryContainer = Color(0xFFD5E5F0), onPrimaryContainer = Color(0xFF0B2A3E),
    secondary = Color(0xFFB04A0E), onSecondary = Color.White,
    secondaryContainer = Color(0xFFF2D9AE), onSecondaryContainer = Color(0xFF3B2705),
    tertiary = Color(0xFFB04A0E),
    background = Color(0xFFF7F5F0), onBackground = Color(0xFF1B2328),
    surface = Color(0xFFF7F5F0), onSurface = Color(0xFF1B2328),
    surfaceVariant = Color(0xFFE9E5DB), onSurfaceVariant = Color(0xFF515A60),
    surfaceContainerLowest = Color.White, surfaceContainerLow = Color.White, surfaceContainer = Color(0xFFF0EDE5),
    surfaceContainerHigh = Color(0xFFFBFAF7), surfaceContainerHighest = Color(0xFFE9E5DB),
    outline = Color(0xFF7B8388), outlineVariant = Color(0xFFD5D0C4),
)
private val dark = darkColorScheme(
    primary = Color(0xFF9CCBEA), onPrimary = Color(0xFF07293D),
    primaryContainer = Color(0xFF1F4A66), onPrimaryContainer = Color(0xFFD5E5F0),
    secondary = Color(0xFFFFB487), onSecondary = Color(0xFF4A1C00),
    secondaryContainer = Color(0xFF5A4420), onSecondaryContainer = Color(0xFFF2D9AE),
    tertiary = Color(0xFFFFB487),
    background = Color(0xFF12171B), onBackground = Color(0xFFE3E6E8),
    surface = Color(0xFF12171B), onSurface = Color(0xFFE3E6E8),
    surfaceVariant = Color(0xFF2B3338), onSurfaceVariant = Color(0xFFB4BDC2),
    surfaceContainerLowest = Color(0xFF0D1114), surfaceContainerLow = Color(0xFF1B2226), surfaceContainer = Color(0xFF1B2226),
    surfaceContainerHigh = Color(0xFF232B30), surfaceContainerHighest = Color(0xFF2B3338),
    outline = Color(0xFF889298), outlineVariant = Color(0xFF3A444A),
)

@Composable
fun KerfWiseTheme(content: @Composable () -> Unit) = MaterialTheme(
    colorScheme = if (isSystemInDarkTheme()) dark else light,
    shapes = Shapes(small = RoundedCornerShape(6.dp), medium = RoundedCornerShape(8.dp), large = RoundedCornerShape(10.dp), extraLarge = RoundedCornerShape(14.dp)),
) { Surface(color = MaterialTheme.colorScheme.background, content = content) }

@Composable
fun Root(m: AppModel) {
    BackHandler(m.screen != Screen.Home) { m.back() }
    when (val s = m.screen) {
        Screen.Home -> HomeScreen(m)
        Screen.About -> AboutScreen(m)
        is Screen.Edit -> m.project(s.id)?.let { EditScreen(m, it) } ?: LaunchedEffect(s) { m.open(Screen.Home) }
        is Screen.Result -> m.project(s.id)?.let { ResultScreen(m, it) } ?: LaunchedEffect(s) { m.open(Screen.Home) }
    }
}
