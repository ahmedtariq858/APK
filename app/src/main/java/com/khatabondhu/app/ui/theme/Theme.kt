package com.khatabondhu.app.ui.theme

import android.app.Activity
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import com.khatabondhu.app.R

// ---------- Brand palette ----------
val Emerald900 = Color(0xFF053D31)
val Emerald800 = Color(0xFF075A48)
val Emerald700 = Color(0xFF0B6E57)
val Emerald600 = Color(0xFF0E8A6C)
val Emerald500 = Color(0xFF14A884)
val Emerald300 = Color(0xFF6EDBBE)
val Emerald100 = Color(0xFFD5F5EB)
val Emerald50 = Color(0xFFEDFBF6)
val Amber500 = Color(0xFFF5A524)
val Amber100 = Color(0xFFFFF1D6)
val Rose600 = Color(0xFFE11D48)
val Rose100 = Color(0xFFFFE4E8)
val Sky600 = Color(0xFF0284C7)
val Sky100 = Color(0xFFE0F2FE)
val Violet600 = Color(0xFF7C3AED)
val Violet100 = Color(0xFFEDE9FE)

/** Semantic money colours that work in light & dark. */
@Immutable
data class MoneyColors(
    val due: Color,        // পাবো / বাকি – red
    val dueBg: Color,
    val paid: Color,       // জমা / বিক্রি – green
    val paidBg: Color,
    val warn: Color,
    val warnBg: Color,
    val info: Color,
    val infoBg: Color,
    val heroBrush: Brush,
    val cardBorder: Color,
)

private val LightMoney = MoneyColors(
    due = Rose600, dueBg = Rose100,
    paid = Color(0xFF059669), paidBg = Color(0xFFD1FAE5),
    warn = Color(0xFFB45309), warnBg = Amber100,
    info = Sky600, infoBg = Sky100,
    heroBrush = Brush.linearGradient(listOf(Emerald800, Emerald600, Emerald500)),
    cardBorder = Color(0xFFE6ECEA),
)

private val DarkMoney = MoneyColors(
    due = Color(0xFFFB7185), dueBg = Color(0xFF3B1820),
    paid = Color(0xFF34D399), paidBg = Color(0xFF0F2E25),
    warn = Color(0xFFFBBF24), warnBg = Color(0xFF33270F),
    info = Color(0xFF38BDF8), infoBg = Color(0xFF0C2A3A),
    heroBrush = Brush.linearGradient(listOf(Color(0xFF04382D), Emerald800, Emerald700)),
    cardBorder = Color(0xFF26322F),
)

val LocalMoneyColors = staticCompositionLocalOf { LightMoney }

private val LightScheme = lightColorScheme(
    primary = Emerald700,
    onPrimary = Color.White,
    primaryContainer = Emerald100,
    onPrimaryContainer = Emerald900,
    secondary = Amber500,
    onSecondary = Color(0xFF3A2500),
    secondaryContainer = Amber100,
    onSecondaryContainer = Color(0xFF3A2500),
    tertiary = Sky600,
    background = Color(0xFFF3F6F5),
    onBackground = Color(0xFF111A17),
    surface = Color(0xFFF3F6F5),
    onSurface = Color(0xFF111A17),
    surfaceVariant = Color(0xFFE3EAE7),
    onSurfaceVariant = Color(0xFF5A6864),
    surfaceContainerLowest = Color.White,
    surfaceContainerLow = Color(0xFFFFFFFF),
    surfaceContainer = Color(0xFFFFFFFF),
    surfaceContainerHigh = Color(0xFFFFFFFF),
    surfaceContainerHighest = Color(0xFFE9EFED),
    outline = Color(0xFFB7C3BF),
    outlineVariant = Color(0xFFE1E8E5),
    error = Rose600,
)

private val DarkScheme = darkColorScheme(
    primary = Emerald300,
    onPrimary = Emerald900,
    primaryContainer = Emerald800,
    onPrimaryContainer = Emerald100,
    secondary = Color(0xFFFFC266),
    onSecondary = Color(0xFF3A2500),
    secondaryContainer = Color(0xFF4A3510),
    onSecondaryContainer = Amber100,
    tertiary = Color(0xFF38BDF8),
    background = Color(0xFF0C1311),
    onBackground = Color(0xFFE3ECE9),
    surface = Color(0xFF0C1311),
    onSurface = Color(0xFFE3ECE9),
    surfaceVariant = Color(0xFF1E2926),
    onSurfaceVariant = Color(0xFF9DB0AA),
    surfaceContainerLowest = Color(0xFF0A100E),
    surfaceContainerLow = Color(0xFF141D1A),
    surfaceContainer = Color(0xFF16201D),
    surfaceContainerHigh = Color(0xFF1B2623),
    surfaceContainerHighest = Color(0xFF24302C),
    outline = Color(0xFF3F4D49),
    outlineVariant = Color(0xFF26322F),
    error = Color(0xFFFB7185),
)

val Hind = FontFamily(
    Font(R.font.hind_siliguri_regular, FontWeight.Normal),
    Font(R.font.hind_siliguri_medium, FontWeight.Medium),
    Font(R.font.hind_siliguri_semibold, FontWeight.SemiBold),
    Font(R.font.hind_siliguri_bold, FontWeight.Bold),
)

private fun style(size: Int, weight: FontWeight, line: Int) =
    TextStyle(fontFamily = Hind, fontSize = size.sp, fontWeight = weight, lineHeight = line.sp)

val AppTypography = Typography(
    displayLarge = style(48, FontWeight.Bold, 60),
    displayMedium = style(40, FontWeight.Bold, 50),
    displaySmall = style(34, FontWeight.Bold, 44),
    headlineLarge = style(30, FontWeight.Bold, 40),
    headlineMedium = style(26, FontWeight.Bold, 36),
    headlineSmall = style(22, FontWeight.SemiBold, 32),
    titleLarge = style(20, FontWeight.SemiBold, 28),
    titleMedium = style(17, FontWeight.SemiBold, 25),
    titleSmall = style(15, FontWeight.SemiBold, 22),
    bodyLarge = style(16, FontWeight.Normal, 24),
    bodyMedium = style(14, FontWeight.Normal, 21),
    bodySmall = style(12, FontWeight.Normal, 18),
    labelLarge = style(15, FontWeight.SemiBold, 21),
    labelMedium = style(13, FontWeight.Medium, 18),
    labelSmall = style(11, FontWeight.Medium, 16),
)

val AppShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(22.dp),
    extraLarge = RoundedCornerShape(28.dp),
)

@Composable
fun KhataTheme(themeMode: Int = 0, content: @Composable () -> Unit) {
    val dark = when (themeMode) {
        1 -> false
        2 -> true
        else -> isSystemInDarkTheme()
    }
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as? Activity)?.window ?: return@SideEffect
            WindowCompat.getInsetsController(window, view).apply {
                isAppearanceLightStatusBars = false // status bar sits on the green header
                isAppearanceLightNavigationBars = !dark
            }
        }
    }
    androidx.compose.runtime.CompositionLocalProvider(
        LocalMoneyColors provides if (dark) DarkMoney else LightMoney
    ) {
        MaterialTheme(
            colorScheme = if (dark) DarkScheme else LightScheme,
            typography = AppTypography,
            shapes = AppShapes,
            content = content,
        )
    }
}

object Money {
    val colors: MoneyColors @Composable get() = LocalMoneyColors.current
}
