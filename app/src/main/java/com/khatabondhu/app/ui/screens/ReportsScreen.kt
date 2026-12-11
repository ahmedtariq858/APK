package com.khatabondhu.app.ui.screens

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.CallMade
import androidx.compose.material.icons.automirrored.rounded.CallReceived
import androidx.compose.material.icons.rounded.Inventory2
import androidx.compose.material.icons.rounded.Payments
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.khatabondhu.app.container
import com.khatabondhu.app.ui.CategorySlice
import com.khatabondhu.app.ui.DayBar
import com.khatabondhu.app.ui.ReportState
import com.khatabondhu.app.ui.ReportsViewModel
import com.khatabondhu.app.ui.appViewModel
import com.khatabondhu.app.ui.components.AppCard
import com.khatabondhu.app.ui.components.Avatar
import com.khatabondhu.app.ui.components.GradientHeader
import com.khatabondhu.app.ui.components.IconBadge
import com.khatabondhu.app.ui.components.PillToggle
import com.khatabondhu.app.ui.theme.Money
import com.khatabondhu.app.util.Fmt
import com.khatabondhu.app.util.Intents

private val periodNames = listOf("আজ", "৭ দিন", "এই মাস", "গত মাস")

@Composable
fun ReportsScreen(onOpenParty: (Long) -> Unit) {
    val vm = appViewModel { ReportsViewModel(it.repo) }
    val s by vm.state.collectAsStateWithLifecycle()
    val ctx = LocalContext.current
    val shop = ctx.container.settings.state.collectAsStateWithLifecycle().value.shopName
    val m = Money.colors
    val range = if (s.from == 0L) "" else if (s.period == 0) Fmt.date(s.from) else Fmt.dateShort(s.from) + " – " + Fmt.date(s.to)

    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 24.dp)) {
        item {
            GradientHeader(title = "রিপোর্ট", subtitle = range) {
                Spacer(Modifier.height(6.dp))
                PillToggle(periodNames, s.period, { vm.period.value = it }, onDark = true, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(14.dp))
                Text("বিক্রি − খরচ", color = Color.White.copy(alpha = 0.85f), style = MaterialTheme.typography.bodyMedium)
                val diff = s.totals.sale - s.totals.expense
                Text((if (diff < 0) "- " else "") + Fmt.money(diff), color = Color.White, style = MaterialTheme.typography.displaySmall)
                Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                    Legend("বিক্রি " + Fmt.money(s.totals.sale), Color(0xFFB9F5DF))
                    Legend("খরচ " + Fmt.money(s.totals.expense), Color(0xFFFFC2CC))
                }
            }
        }

        item {
            AppCard(Modifier.padding(16.dp)) {
                Text("দৈনিক বিক্রি ও খরচ", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(4.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                    Legend("বিক্রি", m.paid, dark = true)
                    Legend("খরচ", m.due, dark = true)
                }
                Spacer(Modifier.height(12.dp))
                BarChart(s.bars, m.paid, m.due, Modifier.fillMaxWidth().height(170.dp))
                Spacer(Modifier.height(6.dp))
                BarLabels(s.bars)
            }
        }

        item {
            AppCard(Modifier.padding(horizontal = 16.dp)) {
                Text("বাকি ও আদায়", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(8.dp))
                LedgerStat(Icons.AutoMirrored.Rounded.CallMade, "কাস্টমারকে বাকি দিয়েছি", s.totals.dueGiven, m.due, m.dueBg)
                LedgerStat(Icons.AutoMirrored.Rounded.CallReceived, "কাস্টমার থেকে আদায়", s.totals.collected, m.paid, m.paidBg)
                LedgerStat(Icons.Rounded.Inventory2, "বাকিতে মাল কিনেছি", s.totals.boughtOnDue, m.warn, m.warnBg)
                LedgerStat(Icons.Rounded.Payments, "সাপ্লায়ারকে দিয়েছি", s.totals.paidSupplier, m.info, m.infoBg)
            }
        }

        item {
            Row(Modifier.padding(16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                StatTile("এখন মোট পাবো", s.receivable, Icons.AutoMirrored.Rounded.CallMade, m.due, m.dueBg, Modifier.weight(1f))
                StatTile("এখন মোট দেবো", s.payable, Icons.Rounded.Inventory2, m.warn, m.warnBg, Modifier.weight(1f))
            }
        }

        if (s.expenseByCategory.isNotEmpty()) item {
            CategoryCard("খরচের খাত", s.expenseByCategory, m.due, Modifier.padding(horizontal = 16.dp).padding(bottom = 16.dp))
        }
        if (s.saleByCategory.isNotEmpty()) item {
            CategoryCard("বিক্রির ধরন", s.saleByCategory, m.paid, Modifier.padding(horizontal = 16.dp).padding(bottom = 16.dp))
        }

        if (s.topDue.isNotEmpty()) item {
            AppCard(Modifier.padding(horizontal = 16.dp).padding(bottom = 16.dp), padding = PaddingValues(vertical = 12.dp)) {
                Text("সবচেয়ে বেশি বাকি", style = MaterialTheme.typography.titleMedium, modifier = Modifier.padding(horizontal = 16.dp))
                Spacer(Modifier.height(6.dp))
                s.topDue.forEachIndexed { i, p ->
                    androidx.compose.foundation.layout.Row(
                        Modifier.fillMaxWidth().clickable { onOpenParty(p.party.id) }
                            .padding(horizontal = 16.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(Fmt.num(i + 1) + ".", Modifier.width(24.dp), style = MaterialTheme.typography.labelLarge)
                        Avatar(p.party.name, 34.dp)
                        Spacer(Modifier.width(10.dp))
                        Text(p.party.name, Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.bodyLarge)
                        Text(Fmt.money(p.balance), color = m.due, style = MaterialTheme.typography.titleSmall)
                    }
                }
            }
        }

        item {
            OutlinedButton(
                onClick = { Intents.share(ctx, reportText(s, shop, range)) },
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp).height(52.dp),
                shape = RoundedCornerShape(16.dp),
            ) {
                Icon(Icons.Rounded.Share, null); Spacer(Modifier.width(8.dp)); Text("রিপোর্ট শেয়ার করুন")
            }
        }
    }
}

private fun reportText(s: ReportState, shop: String, range: String) = buildString {
    append("📊 ${shop.ifBlank { "দোকানের" }} হিসাব রিপোর্ট\n$range\n\n")
    append("বিক্রি: ${Fmt.money(s.totals.sale)}\n")
    append("খরচ: ${Fmt.money(s.totals.expense)}\n")
    append("বিক্রি − খরচ: ${Fmt.money(s.totals.sale - s.totals.expense)}\n\n")
    append("বাকি দিয়েছি: ${Fmt.money(s.totals.dueGiven)}\n")
    append("আদায় হয়েছে: ${Fmt.money(s.totals.collected)}\n")
    append("এখন মোট পাবো: ${Fmt.money(s.receivable)}\n")
    append("এখন মোট দেবো: ${Fmt.money(s.payable)}\n")
    append("\n— খাতা বন্ধু অ্যাপ")
}

@Composable
private fun Legend(text: String, color: Color, dark: Boolean = false) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(10.dp).clip(CircleShape).background(color))
        Spacer(Modifier.width(6.dp))
        Text(
            text, style = MaterialTheme.typography.labelMedium,
            color = if (dark) MaterialTheme.colorScheme.onSurfaceVariant else Color.White,
        )
    }
}

@Composable
private fun BarChart(bars: List<DayBar>, saleColor: Color, expColor: Color, modifier: Modifier) {
    val max = (bars.maxOfOrNull { maxOf(it.sale, it.expense) } ?: 0L).coerceAtLeast(1L)
    val anim = remember { Animatable(0f) }
    LaunchedEffect(bars) { anim.snapTo(0f); anim.animateTo(1f, tween(600)) }
    val grid = MaterialTheme.colorScheme.outlineVariant
    Canvas(modifier) {
        val n = bars.size.coerceAtLeast(1)
        val slot = size.width / n
        val gap = slot * 0.18f
        val barW = ((slot - gap * 2) / 2f).coerceAtMost(26.dp.toPx())
        for (i in 0..3) {
            val y = size.height * i / 4f
            drawLine(grid, Offset(0f, y), Offset(size.width, y), 1.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(8f, 8f)))
        }
        drawLine(grid, Offset(0f, size.height), Offset(size.width, size.height), 1.dp.toPx(), cap = StrokeCap.Round)
        val r = CornerRadius(barW / 2.5f)
        bars.forEachIndexed { i, b ->
            val cx = slot * i + slot / 2
            val hs = size.height * (b.sale.toFloat() / max) * anim.value
            val he = size.height * (b.expense.toFloat() / max) * anim.value
            if (hs > 0) drawRoundRect(saleColor, Offset(cx - barW - 1.5f, size.height - hs), Size(barW, hs), r)
            if (he > 0) drawRoundRect(expColor, Offset(cx + 1.5f, size.height - he), Size(barW, he), r)
        }
    }
}

@Composable
private fun BarLabels(bars: List<DayBar>) {
    if (bars.isEmpty()) return
    if (bars.size <= 7) {
        Row(Modifier.fillMaxWidth()) {
            bars.forEach {
                Text(
                    if (bars.size == 1) Fmt.dateShort(it.day) else Fmt.weekdayShort(it.day),
                    Modifier.weight(1f), style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                )
            }
        }
    } else {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            listOf(bars.first(), bars[bars.size / 2], bars.last()).forEach {
                Text(Fmt.dateShort(it.day), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
private fun LedgerStat(icon: ImageVector, label: String, amount: Long, fg: Color, bg: Color) {
    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        IconBadge(icon, fg, bg, size = 36.dp, iconSize = 18.dp)
        Spacer(Modifier.width(12.dp))
        Text(label, Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
        Text(Fmt.money(amount), color = fg, style = MaterialTheme.typography.titleSmall)
    }
}

@Composable
private fun CategoryCard(title: String, slices: List<CategorySlice>, color: Color, modifier: Modifier) {
    val total = slices.sumOf { it.amount }.coerceAtLeast(1)
    AppCard(modifier.fillMaxWidth()) {
        Text(title, style = MaterialTheme.typography.titleMedium)
        Spacer(Modifier.height(8.dp))
        slices.forEach { c ->
            val frac = c.amount.toFloat() / total
            Column(Modifier.padding(vertical = 6.dp)) {
                Row {
                    Text(c.name, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
                    Text(Fmt.money(c.amount) + "  ", style = MaterialTheme.typography.titleSmall)
                    Text(Fmt.num((frac * 100).toInt()) + "%", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                Spacer(Modifier.height(4.dp))
                LinearProgressIndicator(
                    progress = { frac }, color = color, trackColor = color.copy(alpha = 0.12f),
                    modifier = Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(50)),
                    strokeCap = StrokeCap.Round, gapSize = 0.dp, drawStopIndicator = {},
                )
            }
        }
    }
}
