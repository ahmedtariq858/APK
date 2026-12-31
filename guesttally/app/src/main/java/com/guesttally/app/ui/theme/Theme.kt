package com.guesttally.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import com.guesttally.app.R
import com.guesttally.app.domain.ThemeMode

private val Light = lightColorScheme(
    primary = Color(0xFFB3123D), onPrimary = Color.White,
    primaryContainer = Color(0xFFFFDCE1), onPrimaryContainer = Color(0xFF5A0019),
    secondary = Color(0xFFB3123D), onSecondary = Color.White,
    secondaryContainer = Color(0xFFFFDCE1), onSecondaryContainer = Color(0xFF5A0019),
    tertiary = Color(0xFF0B6B48), onTertiary = Color.White,
    tertiaryContainer = Color(0xFFC9E9D9), onTertiaryContainer = Color(0xFF06311F),
    background = Color.White, onBackground = Color(0xFF211619),
    surface = Color.White, onSurface = Color(0xFF211619),
    surfaceVariant = Color(0xFFF7F1F2), onSurfaceVariant = Color(0xFF66565A),
    surfaceContainerLowest = Color.White, surfaceContainerLow = Color(0xFFFBF7F8),
    surfaceContainer = Color(0xFFF7F1F2), surfaceContainerHigh = Color(0xFFF7F1F2),
    surfaceContainerHighest = Color(0xFFF0E7E9),
    outline = Color(0xFF85747A), outlineVariant = Color(0xFFDDD0D3),
    inverseSurface = Color(0xFF211619), inverseOnSurface = Color.White, inversePrimary = Color(0xFFFFB1BE),
    error = Color(0xFFA3271B), onError = Color.White,
    errorContainer = Color(0xFFFFE1DC), onErrorContainer = Color(0xFF5D1610),
)

private val Dark = darkColorScheme(
    primary = Color(0xFFFFB1BE), onPrimary = Color(0xFF65001F),
    primaryContainer = Color(0xFF7D1230), onPrimaryContainer = Color(0xFFFFDCE1),
    secondary = Color(0xFFFFB1BE), onSecondary = Color(0xFF65001F),
    secondaryContainer = Color(0xFF7D1230), onSecondaryContainer = Color(0xFFFFDCE1),
    tertiary = Color(0xFF8EDBB8), onTertiary = Color(0xFF06311F),
    tertiaryContainer = Color(0xFF174C37), onTertiaryContainer = Color(0xFFC4F2DA),
    background = Color(0xFF1A1214), onBackground = Color(0xFFF3E2E5),
    surface = Color(0xFF1A1214), onSurface = Color(0xFFF3E2E5),
    surfaceVariant = Color(0xFF2A1F22), onSurfaceVariant = Color(0xFFCFB9BE),
    surfaceContainerLowest = Color(0xFF130D0F), surfaceContainerLow = Color(0xFF211719),
    surfaceContainer = Color(0xFF2A1F22), surfaceContainerHigh = Color(0xFF2A1F22),
    surfaceContainerHighest = Color(0xFF35282C),
    outline = Color(0xFF9C868C), outlineVariant = Color(0xFF56444A),
    inverseSurface = Color(0xFFF3E2E5), inverseOnSurface = Color(0xFF211619), inversePrimary = Color(0xFFB3123D),
    error = Color(0xFFFFB4A9), onError = Color(0xFF5D1610),
    errorContainer = Color(0xFF5D1610), onErrorContainer = Color(0xFFFFE1DC),
)

@Immutable
data class ColorPair(val container: Color, val content: Color)

/** Colours Material does not have: the red panel and turmeric yellow. */
@Immutable
data class ExtraColors(val hero: Color, val turmeric: ColorPair)

private val LocalExtra = staticCompositionLocalOf { lightExtra }
private val lightExtra = ExtraColors(Color(0xFFB3123D), ColorPair(Color(0xFFFFD45C), Color(0xFF2E2000)))
private val darkExtra = ExtraColors(Color(0xFF85102F), ColorPair(Color(0xFF604700), Color(0xFFFFE5A6)))

val extraColors: ExtraColors @Composable get() = LocalExtra.current

/** Each function keeps one colour on every screen: turmeric, rose, then betel leaf. */
@Composable
fun functionColors(position: Int): ColorPair = with(MaterialTheme.colorScheme) {
    when (position % 3) {
        0 -> LocalExtra.current.turmeric
        1 -> ColorPair(primaryContainer, onPrimaryContainer)
        else -> ColorPair(tertiaryContainer, onTertiaryContainer)
    }
}

/** One family with both Bangla and Latin letters, so mixed text lines up. */
private val Anek = FontFamily(
    Font(R.font.anek_regular, FontWeight.Normal),
    Font(R.font.anek_semibold, FontWeight.SemiBold),
    Font(R.font.anek_bold, FontWeight.Bold),
    Font(R.font.anek_extrabold, FontWeight.ExtraBold),
)

private fun TextStyle.anek(weight: FontWeight? = null) =
    copy(fontFamily = Anek, fontWeight = weight ?: if (fontWeight == FontWeight.Medium) FontWeight.SemiBold else fontWeight)

private val AppTypography = Typography().run {
    copy(
        displayLarge = displayLarge.anek(FontWeight.ExtraBold),
        displayMedium = displayMedium.anek(FontWeight.ExtraBold),
        displaySmall = displaySmall.anek(FontWeight.ExtraBold),
        headlineLarge = headlineLarge.anek(FontWeight.ExtraBold),
        headlineMedium = headlineMedium.anek(FontWeight.Bold),
        headlineSmall = headlineSmall.anek(FontWeight.Bold),
        titleLarge = titleLarge.anek(FontWeight.Bold),
        titleMedium = titleMedium.anek(FontWeight.SemiBold),
        titleSmall = titleSmall.anek(FontWeight.Bold),
        bodyLarge = bodyLarge.anek(),
        bodyMedium = bodyMedium.anek(),
        bodySmall = bodySmall.anek(),
        labelLarge = labelLarge.anek(),
        labelMedium = labelMedium.anek(),
        labelSmall = labelSmall.anek(),
    )
}

@Composable
fun isDark(mode: ThemeMode): Boolean = when (mode) {
    ThemeMode.SYSTEM -> isSystemInDarkTheme()
    ThemeMode.LIGHT -> false
    ThemeMode.DARK -> true
}

@Composable
fun GuestTallyTheme(dark: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    CompositionLocalProvider(LocalExtra provides if (dark) darkExtra else lightExtra) {
        MaterialTheme(colorScheme = if (dark) Dark else Light, typography = AppTypography, content = content)
    }
}
