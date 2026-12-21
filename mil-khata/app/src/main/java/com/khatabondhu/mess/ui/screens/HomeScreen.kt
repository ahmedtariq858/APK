package com.khatabondhu.mess.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.Assessment
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Payments
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.Restaurant
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.ShoppingBasket
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.khatabondhu.mess.container
import com.khatabondhu.mess.data.ExpenseKind
import com.khatabondhu.mess.ui.MonthViewModel
import com.khatabondhu.mess.ui.appViewModel
import com.khatabondhu.mess.ui.components.AppCard
import com.khatabondhu.mess.ui.components.Avatar
import com.khatabondhu.mess.ui.components.BigButton
import com.khatabondhu.mess.ui.components.EmptyState
import com.khatabondhu.mess.ui.components.GradientHeader
import com.khatabondhu.mess.ui.components.HeaderAction
import com.khatabondhu.mess.ui.components.HeroBox
import com.khatabondhu.mess.ui.components.IconBadge
import com.khatabondhu.mess.ui.components.PeriodSwitcher
import com.khatabondhu.mess.ui.components.SectionTitle
import com.khatabondhu.mess.ui.components.balanceLabel
import com.khatabondhu.mess.ui.theme.Money
import com.khatabondhu.mess.util.Dates
import com.khatabondhu.mess.util.Fmt
import androidx.compose.ui.platform.LocalContext

@Composable
fun HomeScreen(
    onSettings: () -> Unit,
    onMeals: () -> Unit,
    onAddExpense: (Int) -> Unit,
    onAddDeposit: () -> Unit,
    onReport: () -> Unit,
    onOpenMember: (Long) -> Unit,
    onAddMember: () -> Unit,
) {
    val vm = appViewModel { MonthViewModel(it) }
    val s by vm.state.collectAsStateWithLifecycle()
    val settings by LocalContext.current.container.settings.state.collectAsStateWithLifecycle()
    val m = Money.colors
    val sum = s.summary
    val isCurrent = s.month == Dates.startOfMonth(System.currentTimeMillis())

    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 24.dp)) {
        item {
            GradientHeader(
                title = settings.messName.ifBlank { "আমাদের মেস" },
                subtitle = settings.managerName.takeIf { it.isNotBlank() }?.let { "ম্যানেজার: $it" },
                actions = { HeaderAction(Icons.Rounded.Settings, "সেটিংস", onSettings) },
                bottomPadding = 22.dp,
            ) {
                Spacer(Modifier.height(6.dp))
                PeriodSwitcher(Fmt.monthYear(s.month), { vm.shiftMonth(-1) }, { vm.shiftMonth(1) }, isCurrent, { vm.thisMonth() })
                Spacer(Modifier.height(14.dp))
                Text("এই মাসের মিল রেট", color = Color.White.copy(alpha = 0.85f), style = MaterialTheme.typography.bodyMedium)
                Text(Fmt.rate(sum.mealRate), color = Color.White, style = MaterialTheme.typography.displaySmall)
                Text("প্রতি মিল", color = Color.White.copy(alpha = 0.8f), style = MaterialTheme.typography.bodySmall)
                Spacer(Modifier.height(14.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    HeroBox("মোট মিল", Fmt.meals(sum.totalMealHalves), Modifier.weight(1f))
                    HeroBox("মোট বাজার", Fmt.money(sum.totalBazar), Modifier.weight(1f))
                }
            }
        }

        item {
            AppCard(Modifier.padding(horizontal = 16.dp).padding(top = 16.dp), padding = PaddingValues(vertical = 14.dp, horizontal = 8.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                    QuickAction("আজকের মিল", Icons.Rounded.Restaurant, m.info, m.infoBg, onMeals)
                    QuickAction("বাজার", Icons.Rounded.ShoppingBasket, m.paid, m.paidBg) { onAddExpense(ExpenseKind.BAZAR) }
                    QuickAction("জমা", Icons.Rounded.Payments, m.warn, m.warnBg, onAddDeposit)
                    QuickAction("রিপোর্ট", Icons.Rounded.Assessment, MaterialTheme.colorScheme.primary, MaterialTheme.colorScheme.primaryContainer, onReport)
                }
            }
        }

        if (s.loaded && s.members.isEmpty()) {
            item {
                EmptyState(
                    Icons.Rounded.Groups, "প্রথমে মেসের সদস্যদের যোগ করুন",
                    "সদস্য যোগ করলে প্রতিদিনের মিল, বাজার আর জমার হিসাব রাখা যাবে। মাস শেষে কে কত পাবে বা দেবে, অ্যাপ নিজেই হিসাব করবে।",
                ) { BigButton("সদস্য যোগ করুন", onAddMember, icon = Icons.Rounded.PersonAdd) }
            }
            return@LazyColumn
        }

        if (sum.bazarWithoutMeals) item {
            AppCard(Modifier.padding(horizontal = 16.dp).padding(top = 12.dp), onClick = onMeals) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconBadge(Icons.Rounded.WarningAmber, m.warn, m.warnBg)
                    Spacer(Modifier.width(12.dp))
                    Text("বাজার যোগ হয়েছে কিন্তু কোনো মিল লেখা হয়নি। মিল রেট বের করতে মিল লিখুন।", style = MaterialTheme.typography.bodyMedium)
                }
            }
        }

        item {
            SectionTitle("মাসের অবস্থা", Modifier.padding(start = 20.dp, end = 8.dp, top = 14.dp), action = "পুরো রিপোর্ট", onAction = onReport)
            Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    StatTile("মোট জমা", Fmt.money(sum.totalDeposit), Icons.Rounded.Payments, m.warn, m.warnBg, Modifier.weight(1f))
                    StatTile("ম্যানেজারের হাতে", (if (sum.fundCash < 0) "- " else "") + Fmt.money(sum.fundCash), Icons.Rounded.AccountBalanceWallet,
                        if (sum.fundCash < 0) m.due else m.paid, if (sum.fundCash < 0) m.dueBg else m.paidBg, Modifier.weight(1f))
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    StatTile("অন্যান্য খরচ", Fmt.money(sum.totalShared), Icons.AutoMirrored.Rounded.ReceiptLong, m.due, m.dueBg, Modifier.weight(1f),
                        sub = "মাথাপিছু " + Fmt.money(sum.sharedPerMember))
                    StatTile("সদস্য", Fmt.num(sum.members.size) + " জন", Icons.Rounded.Groups, m.info, m.infoBg, Modifier.weight(1f))
                }
            }
        }

        val owe = sum.members.filter { it.balance < 0 }.sortedBy { it.balance }
        if (owe.isNotEmpty()) item {
            SectionTitle("যাদের টাকা দিতে হবে", Modifier.padding(start = 20.dp, end = 8.dp, top = 10.dp))
            AppCard(Modifier.padding(horizontal = 16.dp), padding = PaddingValues(vertical = 4.dp)) {
                owe.take(6).forEachIndexed { i, ms ->
                    if (i > 0) HorizontalDivider(Modifier.padding(start = 74.dp), color = m.cardBorder)
                    MemberLine(ms.member.name, "মিল " + Fmt.meals(ms.mealHalves) + " · জমা " + Fmt.money(ms.given), ms.balance) { onOpenMember(ms.member.id) }
                }
            }
        }
        val get = sum.members.filter { it.balance > 0 }.sortedByDescending { it.balance }
        if (get.isNotEmpty()) item {
            SectionTitle("যারা টাকা ফেরত পাবে", Modifier.padding(start = 20.dp, end = 8.dp, top = 10.dp))
            AppCard(Modifier.padding(horizontal = 16.dp), padding = PaddingValues(vertical = 4.dp)) {
                get.take(6).forEachIndexed { i, ms ->
                    if (i > 0) HorizontalDivider(Modifier.padding(start = 74.dp), color = m.cardBorder)
                    MemberLine(ms.member.name, "মিল " + Fmt.meals(ms.mealHalves) + " · জমা " + Fmt.money(ms.given), ms.balance) { onOpenMember(ms.member.id) }
                }
            }
        }
    }
}

@Composable
fun MemberLine(name: String, sub: String, balance: Long, onClick: () -> Unit) {
    val lbl = balanceLabel(balance)
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Avatar(name, 44.dp)
        Spacer(Modifier.width(14.dp))
        Column(Modifier.weight(1f)) {
            Text(name, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
        }
        Column(horizontalAlignment = Alignment.End) {
            if (balance != 0L) Text(Fmt.money(balance), color = lbl.color, style = MaterialTheme.typography.titleSmall)
            Text(lbl.text, color = lbl.color, style = MaterialTheme.typography.labelSmall)
        }
    }
}

@Composable
private fun QuickAction(label: String, icon: ImageVector, fg: Color, bg: Color, onClick: () -> Unit) {
    Column(
        Modifier.clip(RoundedCornerShape(16.dp)).clickable(onClick = onClick).padding(horizontal = 6.dp, vertical = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        IconBadge(icon, fg, bg, size = 52.dp, iconSize = 26.dp)
        Spacer(Modifier.height(6.dp))
        Text(label, style = MaterialTheme.typography.labelMedium, textAlign = TextAlign.Center)
    }
}

@Composable
fun StatTile(label: String, value: String, icon: ImageVector, fg: Color, bg: Color, modifier: Modifier = Modifier, sub: String? = null) {
    AppCard(modifier, padding = PaddingValues(14.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconBadge(icon, fg, bg, size = 34.dp, iconSize = 18.dp)
            Spacer(Modifier.width(8.dp))
            Text(label, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Spacer(Modifier.height(8.dp))
        Text(value, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, maxLines = 1)
        if (sub != null) Text(sub, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}
