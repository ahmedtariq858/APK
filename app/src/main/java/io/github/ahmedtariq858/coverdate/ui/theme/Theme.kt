package io.github.ahmedtariq858.coverdate.ui.theme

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
import io.github.ahmedtariq858.coverdate.R
import io.github.ahmedtariq858.coverdate.domain.ItemStatus
import io.github.ahmedtariq858.coverdate.domain.ThemeMode

private val Light = lightColorScheme(
    primary = Color(0xFF2348C7), onPrimary = Color.White,
    primaryContainer = Color(0xFFDFE6FF), onPrimaryContainer = Color(0xFF0D2170),
    secondary = Color(0xFF2348C7), onSecondary = Color.White,
    secondaryContainer = Color(0xFFDFE6FF), onSecondaryContainer = Color(0xFF0D2170),
    tertiary = Color(0xFF7A5900), onTertiary = Color.White,
    background = Color.White, onBackground = Color(0xFF171923),
    surface = Color.White, onSurface = Color(0xFF171923),
    surfaceVariant = Color(0xFFF1F3FA), onSurfaceVariant = Color(0xFF555A6B),
    surfaceContainerLowest = Color.White, surfaceContainerLow = Color(0xFFF7F8FC),
    surfaceContainer = Color(0xFFF1F3FA), surfaceContainerHigh = Color(0xFFF1F3FA),
    surfaceContainerHighest = Color(0xFFE8EBF5),
    outline = Color(0xFF777C8F), outlineVariant = Color(0xFFCFD3E0),
    inverseSurface = Color(0xFF171923), inverseOnSurface = Color.White, inversePrimary = Color(0xFFB4C4FF),
    error = Color(0xFFB3261E), onError = Color.White,
    errorContainer = Color(0xFFFFE0DC), onErrorContainer = Color(0xFF7D140E),
)

private val Dark = darkColorScheme(
    primary = Color(0xFFB4C4FF), onPrimary = Color(0xFF0A2080),
    primaryContainer = Color(0xFF22398F), onPrimaryContainer = Color(0xFFDFE6FF),
    secondary = Color(0xFFB4C4FF), onSecondary = Color(0xFF0A2080),
    secondaryContainer = Color(0xFF22398F), onSecondaryContainer = Color(0xFFDFE6FF),
    tertiary = Color(0xFFFFC53D), onTertiary = Color(0xFF2B1F00),
    background = Color(0xFF11131A), onBackground = Color(0xFFE7E9F2),
    surface = Color(0xFF11131A), onSurface = Color(0xFFE7E9F2),
    surfaceVariant = Color(0xFF1D202A), onSurfaceVariant = Color(0xFFA9AFC2),
    surfaceContainerLowest = Color(0xFF0C0E14), surfaceContainerLow = Color(0xFF171A22),
    surfaceContainer = Color(0xFF1D202A), surfaceContainerHigh = Color(0xFF1D202A),
    surfaceContainerHighest = Color(0xFF272B37),
    outline = Color(0xFF8A90A3), outlineVariant = Color(0xFF3B4152),
    inverseSurface = Color(0xFFE7E9F2), inverseOnSurface = Color(0xFF171923), inversePrimary = Color(0xFF2348C7),
    error = Color(0xFFFFB4AB), onError = Color(0xFF5F1410),
    errorContainer = Color(0xFF5F1410), onErrorContainer = Color(0xFFFFDAD5),
)

/** Colours for one item status: a strong pair for labels and a soft pair for panels. */
@Immutable
data class StatusColors(val strong: Color, val onStrong: Color, val soft: Color, val onSoft: Color)

private val LocalSoon = staticCompositionLocalOf {
    StatusColors(Color(0xFFFFC53D), Color(0xFF2B1F00), Color(0xFFFFF0C9), Color(0xFF5C4300))
}

@Composable
fun statusColors(status: ItemStatus): StatusColors {
    val c = MaterialTheme.colorScheme
    return when (status) {
        ItemStatus.EXPIRED -> StatusColors(c.error, c.onError, c.errorContainer, c.onErrorContainer)
        ItemStatus.SOON -> LocalSoon.current
        ItemStatus.ACTIVE -> StatusColors(c.primary, c.onPrimary, c.primaryContainer, c.onPrimaryContainer)
    }
}

private val Figtree = FontFamily(
    Font(R.font.figtree_regular, FontWeight.Normal),
    Font(R.font.figtree_semibold, FontWeight.SemiBold),
    Font(R.font.figtree_bold, FontWeight.Bold),
    Font(R.font.figtree_extrabold, FontWeight.ExtraBold),
)

private fun TextStyle.figtree(weight: FontWeight? = null) =
    copy(fontFamily = Figtree, fontWeight = weight ?: if (fontWeight == FontWeight.Medium) FontWeight.SemiBold else fontWeight)

private val AppTypography = Typography().run {
    copy(
        displayLarge = displayLarge.figtree(FontWeight.ExtraBold),
        displayMedium = displayMedium.figtree(FontWeight.ExtraBold),
        displaySmall = displaySmall.figtree(FontWeight.ExtraBold),
        headlineLarge = headlineLarge.figtree(FontWeight.ExtraBold),
        headlineMedium = headlineMedium.figtree(FontWeight.ExtraBold),
        headlineSmall = headlineSmall.figtree(FontWeight.Bold),
        titleLarge = titleLarge.figtree(FontWeight.Bold),
        titleMedium = titleMedium.figtree(FontWeight.SemiBold),
        titleSmall = titleSmall.figtree(FontWeight.Bold),
        bodyLarge = bodyLarge.figtree(),
        bodyMedium = bodyMedium.figtree(),
        bodySmall = bodySmall.figtree(),
        labelLarge = labelLarge.figtree(),
        labelMedium = labelMedium.figtree(),
        labelSmall = labelSmall.figtree(),
    )
}

@Composable
fun isDark(mode: ThemeMode): Boolean = when (mode) {
    ThemeMode.SYSTEM -> isSystemInDarkTheme()
    ThemeMode.LIGHT -> false
    ThemeMode.DARK -> true
}

@Composable
fun CoverDateTheme(dark: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    val soon = if (dark) {
        StatusColors(Color(0xFFFFC53D), Color(0xFF2B1F00), Color(0xFF4A3700), Color(0xFFFFE2A0))
    } else {
        StatusColors(Color(0xFFFFC53D), Color(0xFF2B1F00), Color(0xFFFFF0C9), Color(0xFF5C4300))
    }
    CompositionLocalProvider(LocalSoon provides soon) {
        MaterialTheme(colorScheme = if (dark) Dark else Light, typography = AppTypography, content = content)
    }
}
