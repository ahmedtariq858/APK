package com.khatabondhu.mess.ui.screens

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
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.khatabondhu.mess.container
import com.khatabondhu.mess.data.ExpenseKind
import com.khatabondhu.mess.data.MonthSummary
import com.khatabondhu.mess.ui.MonthData
import com.khatabondhu.mess.ui.MonthViewModel
import com.khatabondhu.mess.ui.appViewModel
import com.khatabondhu.mess.ui.components.AppCard
import com.khatabondhu.mess.ui.components.BigButton
import com.khatabondhu.mess.ui.components.GradientHeader
import com.khatabondhu.mess.ui.components.HeroBox
import com.khatabondhu.mess.ui.components.PeriodSwitcher
import com.khatabondhu.mess.ui.components.SectionTitle
import com.khatabondhu.mess.ui.components.balanceLabel
import com.khatabondhu.mess.ui.theme.Money
import com.khatabondhu.mess.util.Dates
import com.khatabondhu.mess.util.Fmt
import com.khatabondhu.mess.util.Intents
import kotlin.math.abs

@Composable
fun ReportScreen(onBack: () -> Unit, onOpenMember: (Long) -> Unit) {
    val vm = appViewModel { MonthViewModel(it) }
    val s by vm.state.collectAsStateWithLifecycle()
    val ctx = LocalContext.current
    val settings by ctx.container.settings.state.collectAsStateWithLifecycle()
    val sum = s.summary
    val m = Money.colors
    val isCurrent = s.month == Dates.startOfMonth(System.currentTimeMillis())
    val shared = s.expenses.filter { it.kind == ExpenseKind.SHARED }.groupBy { it.category.ifBlank { "অন্যান্য" } }
        .mapValues { (_, v) -> v.sumOf { it.amount } }.toList().sortedByDescending { it.second }

    Box(Modifier.fillMaxSize()) {
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 110.dp)) {
            item {
                GradientHeader(title = "মাসিক রিপোর্ট", subtitle = settings.messName.ifBlank { null }, onBack = onBack) {
                    Spacer(Modifier.height(6.dp))
                    PeriodSwitcher(Fmt.monthYear(s.month), { vm.shiftMonth(-1) }, { vm.shiftMonth(1) }, isCurrent, { vm.thisMonth() })
                    Spacer(Modifier.height(12.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        HeroBox("মিল রেট", Fmt.rate(sum.mealRate), Modifier.weight(1f))
                        HeroBox("মোট খরচ", Fmt.money(sum.totalCost), Modifier.weight(1f))
                    }
                }
            }
            item {
                AppCard(Modifier.padding(16.dp)) {
                    Text("সারসংক্ষেপ", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(8.dp))
                    SumRow("মোট বাজার", Fmt.money(sum.totalBazar))
                    SumRow("মোট মিল", Fmt.meals(sum.totalMealHalves) + "টি")
                    SumRow("মিল রেট (বাজার ÷ মিল)", Fmt.rate(sum.mealRate))
                    SumRow("অন্যান্য খরচ", Fmt.money(sum.totalShared))
                    SumRow("মাথাপিছু অন্যান্য খরচ", Fmt.money(sum.sharedPerMember))
                    HorizontalDivider(Modifier.padding(vertical = 6.dp), color = m.cardBorder)
                    SumRow("মোট জমা", Fmt.money(sum.totalDeposit))
                    if (sum.totalSelfPaid > 0) SumRow("সদস্যদের নিজের টাকায় খরচ", Fmt.money(sum.totalSelfPaid))
                    SumRow("ম্যানেজারের হাতে আছে", (if (sum.fundCash < 0) "- " else "") + Fmt.money(abs(sum.fundCash)), color = if (sum.fundCash < 0) m.due else m.paid)
                }
            }
            item { SectionTitle("সদস্যদের হিসাব", Modifier.padding(start = 20.dp, end = 20.dp, bottom = 6.dp)) }
            item {
                AppCard(Modifier.padding(horizontal = 16.dp), padding = PaddingValues(0.dp)) {
                    Row(Modifier.fillMaxWidth().background(m.infoBg).padding(horizontal = 12.dp, vertical = 10.dp)) {
                        HeadCell("নাম", 1.6f, TextAlign.Start); HeadCell("মিল", 0.8f); HeadCell("খরচ", 1.2f); HeadCell("দিয়েছে", 1.2f); HeadCell("পাবে/দেবে", 1.3f)
                    }
                    if (sum.members.isEmpty()) Text("এই মাসে কোনো হিসাব নেই", Modifier.padding(16.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
                    sum.members.forEachIndexed { i, ms ->
                        if (i > 0) HorizontalDivider(color = m.cardBorder)
                        val bl = balanceLabel(ms.balance)
                        Surface(onClick = { onOpenMember(ms.member.id) }, color = MaterialTheme.colorScheme.surfaceContainerLowest) {
                            Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 11.dp), verticalAlignment = Alignment.CenterVertically) {
                                Text(ms.member.name, Modifier.weight(1.6f), style = MaterialTheme.typography.bodyMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Cell(Fmt.meals(ms.mealHalves), 0.8f)
                                Cell(Fmt.moneyShort(ms.totalCost), 1.2f)
                                Cell(Fmt.moneyShort(ms.given), 1.2f)
                                Column(Modifier.weight(1.3f), horizontalAlignment = Alignment.End) {
                                    Text(Fmt.moneyShort(abs(ms.balance)), color = bl.color, style = MaterialTheme.typography.titleSmall)
                                    Text(bl.text, color = bl.color, style = MaterialTheme.typography.labelSmall)
                                }
                            }
                        }
                    }
                }
            }
            if (shared.isNotEmpty()) {
                item { SectionTitle("অন্যান্য খরচের বিবরণ", Modifier.padding(start = 20.dp, end = 20.dp, top = 18.dp, bottom = 6.dp)) }
                item {
                    AppCard(Modifier.padding(horizontal = 16.dp)) {
                        shared.forEach { (cat, amt) -> SumRow(cat, Fmt.money(amt)) }
                    }
                }
            }
            item {
                Text(
                    "মিল খরচ = সদস্যের মিল × মিল রেট। অন্যান্য খরচ মাসের সব সদস্যের মধ্যে সমান ভাগ হয়। " +
                        "সদস্যের জমা আর নিজের টাকায় করা বাজার মিলিয়ে \"দিয়েছে\" ধরা হয়।",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(20.dp),
                )
            }
        }
        Surface(Modifier.align(Alignment.BottomCenter).fillMaxWidth(), color = MaterialTheme.colorScheme.background, shadowElevation = 8.dp) {
            BigButton(
                "গ্রুপে রিপোর্ট শেয়ার করুন",
                { Intents.share(ctx, monthReportText(settings.messName, s), "রিপোর্ট শেয়ার করুন") },
                Modifier.fillMaxWidth().navigationBarsPadding().padding(16.dp),
                icon = Icons.Rounded.Share,
                enabled = sum.members.isNotEmpty(),
            )
        }
    }
}

fun monthReportText(mess: String, s: MonthData): String = buildString {
    val sum: MonthSummary = s.summary
    append("🍛 ")
    append(if (mess.isNotBlank()) "$mess — " else "মেসের ")
    append(Fmt.monthYear(s.month) + "-এর হিসাব\n\n")
    append("মোট বাজার: ${Fmt.money(sum.totalBazar)}\n")
    append("মোট মিল: ${Fmt.meals(sum.totalMealHalves)}টি\n")
    append("মিল রেট: ${Fmt.rate(sum.mealRate)}\n")
    if (sum.totalShared > 0) append("অন্যান্য খরচ: ${Fmt.money(sum.totalShared)} (মাথাপিছু ${Fmt.money(sum.sharedPerMember)})\n")
    append("মোট জমা: ${Fmt.money(sum.totalDeposit)}\n\n")
    sum.members.forEachIndexed { i, ms ->
        append("${Fmt.num(i + 1)}. ${ms.member.name} — মিল ${Fmt.meals(ms.mealHalves)}, খরচ ${Fmt.money(ms.totalCost)}, দিয়েছেন ${Fmt.money(ms.given)} → ")
        append(
            when {
                ms.balance < 0 -> "দেবেন ${Fmt.money(-ms.balance)}"
                ms.balance > 0 -> "পাবেন ${Fmt.money(ms.balance)}"
                else -> "সমান"
            }
        )
        append("\n")
    }
    append("\n— মেস বন্ধু অ্যাপ থেকে")
}

@Composable
private fun SumRow(label: String, value: String, color: androidx.compose.ui.graphics.Color = MaterialTheme.colorScheme.onSurface) {
    Row(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
        Text(label, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.titleSmall, color = color)
    }
}

@Composable
private fun androidx.compose.foundation.layout.RowScope.HeadCell(text: String, w: Float, align: TextAlign = TextAlign.End) =
    Text(text, Modifier.weight(w), style = MaterialTheme.typography.labelMedium, color = Money.colors.info, textAlign = align)

@Composable
private fun androidx.compose.foundation.layout.RowScope.Cell(text: String, w: Float) =
    Text(text, Modifier.weight(w), style = MaterialTheme.typography.bodyMedium, textAlign = TextAlign.End)

