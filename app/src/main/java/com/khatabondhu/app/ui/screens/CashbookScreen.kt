package com.khatabondhu.app.ui.screens

import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.ChevronLeft
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Today
import androidx.compose.material.icons.rounded.ShoppingCart
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.khatabondhu.app.data.CashKind
import com.khatabondhu.app.ui.ActivityItem
import com.khatabondhu.app.ui.CashbookViewModel
import com.khatabondhu.app.ui.appViewModel
import com.khatabondhu.app.ui.components.AppCard
import com.khatabondhu.app.ui.components.BigButton
import com.khatabondhu.app.ui.components.EmptyState
import com.khatabondhu.app.ui.components.GradientHeader
import com.khatabondhu.app.ui.components.PillToggle
import com.khatabondhu.app.ui.components.TxRow
import com.khatabondhu.app.ui.theme.Money
import com.khatabondhu.app.util.Dates
import com.khatabondhu.app.util.Fmt

@Composable
fun CashbookScreen(onAddCash: (Int) -> Unit, onOpenActivity: (ActivityItem) -> Unit) {
    val vm = appViewModel { CashbookViewModel(it.repo) }
    val s by vm.state.collectAsStateWithLifecycle()
    val m = Money.colors
    val today = Dates.startOfDay(System.currentTimeMillis())
    val isCurrent = if (s.monthMode) s.anchor == Dates.startOfMonth(today) else s.anchor == today
    val periodLabel = when {
        s.monthMode -> Fmt.monthYear(s.anchor)
        s.anchor == today -> "আজ, " + Fmt.dateShort(s.anchor)
        s.anchor == today - Dates.DAY -> "গতকাল, " + Fmt.dateShort(s.anchor)
        else -> Fmt.date(s.anchor)
    }

    Box(Modifier.fillMaxSize()) {
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 100.dp)) {
            item {
                GradientHeader(title = "ক্যাশবই", subtitle = "নগদ টাকার আসা-যাওয়ার হিসাব") {
                    Spacer(Modifier.height(6.dp))
                    PillToggle(listOf("দৈনিক", "মাসিক"), if (s.monthMode) 1 else 0, { vm.setMonthMode(it == 1) }, onDark = true, modifier = Modifier.fillMaxWidth())
                    Spacer(Modifier.height(10.dp))
                    Row(
                        Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Color.White.copy(alpha = 0.14f)),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        IconButton(onClick = { vm.shift(-1) }) { Icon(Icons.Rounded.ChevronLeft, "আগে", tint = Color.White) }
                        Text(periodLabel, Modifier.weight(1f), color = Color.White, textAlign = TextAlign.Center, style = MaterialTheme.typography.titleSmall)
                        if (!isCurrent) IconButton(onClick = { vm.goToday() }) { Icon(Icons.Rounded.Today, "আজ", tint = Color.White) }
                        IconButton(onClick = { vm.shift(1) }, enabled = !isCurrent) {
                            Icon(Icons.Rounded.ChevronRight, "পরে", tint = if (isCurrent) Color.White.copy(alpha = 0.3f) else Color.White)
                        }
                    }
                }
            }
            item {
                AppCard(Modifier.padding(16.dp)) {
                    Row {
                        Flow("ক্যাশ ইন", s.totals.cashIn, m.paid, Modifier.weight(1f))
                        Flow("ক্যাশ আউট", s.totals.cashOut, m.due, Modifier.weight(1f))
                    }
                    HorizontalDivider(Modifier.padding(vertical = 12.dp), color = m.cardBorder)
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("হাতে নগদ (ইন − আউট)", Modifier.weight(1f), style = MaterialTheme.typography.titleSmall)
                        Text(
                            (if (s.totals.net < 0) "- " else "") + Fmt.money(s.totals.net),
                            style = MaterialTheme.typography.titleLarge,
                            color = if (s.totals.net < 0) m.due else MaterialTheme.colorScheme.primary,
                        )
                    }
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Chip("বিক্রি " + Fmt.money(s.totals.sale), m.paid, m.paidBg)
                        Chip("আদায় " + Fmt.money(s.totals.collected), m.info, m.infoBg)
                    }
                    Spacer(Modifier.height(6.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Chip("খরচ " + Fmt.money(s.totals.expense), m.due, m.dueBg)
                        Chip("সাপ্লায়ারকে " + Fmt.money(s.totals.paidSupplier), m.warn, m.warnBg)
                    }
                }
            }
            if (s.loaded && s.items.isEmpty()) {
                item {
                    EmptyState(Icons.AutoMirrored.Rounded.ReceiptLong, "এই সময়ে কোনো লেনদেন নেই", "নিচের বাটন থেকে বিক্রি বা খরচ যোগ করুন।")
                }
            } else {
                val groups = s.items.groupBy { Dates.startOfDay(it.date) }
                groups.forEach { (day, list) ->
                    item(key = "h$day") {
                        Row(Modifier.padding(start = 20.dp, end = 20.dp, top = 6.dp, bottom = 6.dp)) {
                            Text(Fmt.relativeDay(day) + " · " + Fmt.weekday(day) + "বার", Modifier.weight(1f), style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text(Fmt.num(list.size) + "টি", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                    item(key = "g$day") {
                        AppCard(Modifier.padding(horizontal = 16.dp).padding(bottom = 8.dp), padding = PaddingValues(vertical = 4.dp)) {
                            list.forEachIndexed { i, a ->
                                if (i > 0) HorizontalDivider(Modifier.padding(start = 70.dp), color = m.cardBorder)
                                TxRow(a, onClick = { onOpenActivity(a) }, showDate = false)
                            }
                        }
                    }
                }
            }
        }
        Row(
            Modifier.align(Alignment.BottomCenter).fillMaxWidth().padding(horizontal = 16.dp, vertical = 14.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            BigButton("বিক্রি", { onAddCash(CashKind.SALE) }, Modifier.weight(1f), color = m.paid, icon = Icons.Rounded.ShoppingCart)
            BigButton("খরচ", { onAddCash(CashKind.EXPENSE) }, Modifier.weight(1f), color = m.due, icon = Icons.AutoMirrored.Rounded.ReceiptLong)
        }
    }
}

@Composable
private fun Flow(label: String, amount: Long, color: Color, modifier: Modifier) {
    Column(modifier) {
        Text(label, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(Fmt.money(amount), style = MaterialTheme.typography.headlineSmall, color = color)
    }
}

@Composable
private fun Chip(text: String, fg: Color, bg: Color) {
    Box(Modifier.clip(RoundedCornerShape(50)).background(bg).padding(horizontal = 10.dp, vertical = 4.dp)) {
        Text(text, color = fg, style = MaterialTheme.typography.labelMedium)
    }
}
