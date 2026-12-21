package com.khatabondhu.mess.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ChevronLeft
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material.icons.rounded.Today
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.khatabondhu.mess.ui.theme.Money
import com.khatabondhu.mess.util.Fmt

/** ‹ label › navigator on the gradient header (month or day). */
@Composable
fun PeriodSwitcher(label: String, onPrev: () -> Unit, onNext: () -> Unit, isCurrent: Boolean, onToday: () -> Unit, modifier: Modifier = Modifier) {
    Row(
        modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Color.White.copy(alpha = 0.14f)),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        IconButton(onClick = onPrev) { Icon(Icons.Rounded.ChevronLeft, "আগে", tint = Color.White) }
        Text(label, Modifier.weight(1f), color = Color.White, textAlign = TextAlign.Center, style = MaterialTheme.typography.titleSmall)
        if (!isCurrent) IconButton(onClick = onToday) { Icon(Icons.Rounded.Today, "এখন", tint = Color.White) }
        IconButton(onClick = onNext) { Icon(Icons.Rounded.ChevronRight, "পরে", tint = Color.White) }
    }
}

/** − value + stepper in ½-meal steps. */
@Composable
fun MealStepper(halves: Int, onChange: (Int) -> Unit) {
    val active = halves > 0
    Row(verticalAlignment = Alignment.CenterVertically) {
        StepButton(Icons.Rounded.Remove, "কমান", enabled = halves > 0) { onChange(halves - 1) }
        Box(Modifier.width(54.dp), contentAlignment = Alignment.Center) {
            Text(
                Fmt.meals(halves),
                style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold,
                color = if (active) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline,
            )
        }
        StepButton(Icons.Rounded.Add, "বাড়ান", enabled = true, filled = true) { onChange(halves + 1) }
    }
}

@Composable
private fun StepButton(icon: androidx.compose.ui.graphics.vector.ImageVector, desc: String, enabled: Boolean, filled: Boolean = false, onClick: () -> Unit) {
    val p = MaterialTheme.colorScheme.primary
    Box(
        Modifier.size(40.dp).clip(CircleShape)
            .background(if (filled) p else MaterialTheme.colorScheme.primaryContainer.copy(alpha = if (enabled) 1f else 0.4f))
            .clickable(enabled = enabled, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) { Icon(icon, desc, tint = if (filled) Color.White else p.copy(alpha = if (enabled) 1f else 0.4f), modifier = Modifier.size(20.dp)) }
}

data class BalanceLabel(val text: String, val color: Color)

@Composable
fun balanceLabel(balance: Long): BalanceLabel = when {
    balance > 0 -> BalanceLabel("পাবে", Money.colors.paid)
    balance < 0 -> BalanceLabel("দেবে", Money.colors.due)
    else -> BalanceLabel("হিসাব সমান", MaterialTheme.colorScheme.onSurfaceVariant)
}

@Composable
fun HeroBox(label: String, value: String, modifier: Modifier = Modifier) {
    Column(
        modifier.clip(RoundedCornerShape(16.dp)).background(Color.White.copy(alpha = 0.14f))
            .padding(horizontal = 14.dp, vertical = 10.dp)
    ) {
        Text(label, color = Color.White.copy(alpha = 0.8f), style = MaterialTheme.typography.labelMedium, maxLines = 1)
        Text(value, color = Color.White, style = MaterialTheme.typography.titleMedium, maxLines = 1)
    }
}

@Composable
fun Tag(text: String, fg: Color, bg: Color) {
    Box(Modifier.clip(RoundedCornerShape(50)).background(bg).padding(horizontal = 8.dp, vertical = 2.dp)) {
        Text(text, color = fg, style = MaterialTheme.typography.labelSmall)
    }
}
