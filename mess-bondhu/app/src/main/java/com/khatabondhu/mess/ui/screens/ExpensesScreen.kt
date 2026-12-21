package com.khatabondhu.mess.ui.screens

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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Payments
import androidx.compose.material.icons.rounded.ShoppingBasket
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.khatabondhu.mess.data.ExpenseKind
import com.khatabondhu.mess.ui.MonthViewModel
import com.khatabondhu.mess.ui.appViewModel
import com.khatabondhu.mess.ui.components.AppCard
import com.khatabondhu.mess.ui.components.EmptyState
import com.khatabondhu.mess.ui.components.GradientHeader
import com.khatabondhu.mess.ui.components.HeroBox
import com.khatabondhu.mess.ui.components.IconBadge
import com.khatabondhu.mess.ui.components.PeriodSwitcher
import com.khatabondhu.mess.ui.components.PillToggle
import com.khatabondhu.mess.ui.components.Tag
import com.khatabondhu.mess.ui.theme.Money
import com.khatabondhu.mess.util.Dates
import com.khatabondhu.mess.util.Fmt

/** Tab 0 = বাজার, 1 = অন্যান্য খরচ, 2 = জমা */
@Composable
fun ExpensesScreen(onAddExpense: (Int) -> Unit, onEditExpense: (Int, Long) -> Unit, onAddDeposit: () -> Unit, onEditDeposit: (Long) -> Unit) {
    val vm = appViewModel { MonthViewModel(it) }
    val s by vm.state.collectAsStateWithLifecycle()
    var tab by rememberSaveable { mutableIntStateOf(0) }
    val m = Money.colors
    val isCurrent = s.month == Dates.startOfMonth(System.currentTimeMillis())
    val sum = s.summary

    data class Row(val key: String, val icon: ImageVector, val fg: Color, val bg: Color, val title: String, val sub: String, val amount: Long, val tag: String?, val open: () -> Unit)

    val rows: List<Row> = when (tab) {
        0 -> s.expenses.filter { it.kind == ExpenseKind.BAZAR }.map { e ->
            Row("e${e.id}", Icons.Rounded.ShoppingBasket, m.paid, m.paidBg,
                if (e.memberId != null) s.memberName(e.memberId) + "-এর বাজার" else "বাজার",
                listOf(Fmt.relativeDay(e.date), e.note).filter { it.isNotBlank() }.joinToString(" · "),
                e.amount, if (e.selfPaid) "নিজের টাকায়" else null) { onEditExpense(e.kind, e.id) }
        }
        1 -> s.expenses.filter { it.kind == ExpenseKind.SHARED }.map { e ->
            Row("e${e.id}", Icons.AutoMirrored.Rounded.ReceiptLong, m.due, m.dueBg, e.category.ifBlank { "অন্যান্য" },
                listOf(Fmt.relativeDay(e.date), e.note).filter { it.isNotBlank() }.joinToString(" · "),
                e.amount, if (e.selfPaid) s.memberName(e.memberId) + " দিয়েছেন" else null) { onEditExpense(e.kind, e.id) }
        }
        else -> s.deposits.map { d ->
            Row("d${d.id}", Icons.Rounded.Payments, m.warn, m.warnBg, s.memberName(d.memberId),
                listOf(Fmt.relativeDay(d.date), d.note).filter { it.isNotBlank() }.joinToString(" · "), d.amount, null) { onEditDeposit(d.id) }
        }
    }
    val total = rows.sumOf { it.amount }

    Box(Modifier.fillMaxSize()) {
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 96.dp)) {
            item {
                GradientHeader(title = "খরচ ও জমা", subtitle = "বাজার, বিল আর সদস্যদের জমা") {
                    Spacer(Modifier.height(6.dp))
                    PeriodSwitcher(Fmt.monthYear(s.month), { vm.shiftMonth(-1) }, { vm.shiftMonth(1) }, isCurrent, { vm.thisMonth() })
                    Spacer(Modifier.height(10.dp))
                    PillToggle(listOf("বাজার", "অন্যান্য খরচ", "জমা"), tab, { tab = it }, onDark = true, modifier = Modifier.fillMaxWidth())
                    Spacer(Modifier.height(12.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        when (tab) {
                            0 -> { HeroBox("মোট বাজার", Fmt.money(total), Modifier.weight(1f)); HeroBox("মিল রেট", Fmt.rate(sum.mealRate), Modifier.weight(1f)) }
                            1 -> { HeroBox("মোট অন্যান্য খরচ", Fmt.money(total), Modifier.weight(1f)); HeroBox("মাথাপিছু", Fmt.money(sum.sharedPerMember), Modifier.weight(1f)) }
                            else -> { HeroBox("মোট জমা", Fmt.money(total), Modifier.weight(1f)); HeroBox("ম্যানেজারের হাতে", (if (sum.fundCash < 0) "- " else "") + Fmt.money(sum.fundCash), Modifier.weight(1f)) }
                        }
                    }
                }
            }
            if (s.loaded && rows.isEmpty()) item {
                when (tab) {
                    0 -> EmptyState(Icons.Rounded.ShoppingBasket, "এই মাসে কোনো বাজার নেই", "প্রতিবার বাজার করার পর টাকার পরিমাণ লিখুন। মোট বাজার আর মোট মিল থেকে মিল রেট বের হবে।")
                    1 -> EmptyState(Icons.AutoMirrored.Rounded.ReceiptLong, "কোনো অন্যান্য খরচ নেই", "ঘর ভাড়া, বিদ্যুৎ, গ্যাস, খালার বেতনের মতো খরচ লিখুন। এগুলো সবার মধ্যে সমান ভাগ হবে।")
                    else -> EmptyState(Icons.Rounded.Payments, "এই মাসে কোনো জমা নেই", "সদস্যরা ম্যানেজারকে যে টাকা দেন, তা এখানে লিখুন।")
                }
            } else item {
                AppCard(Modifier.padding(16.dp), padding = PaddingValues(vertical = 4.dp)) {
                    rows.forEachIndexed { i, r ->
                        if (i > 0) HorizontalDivider(Modifier.padding(start = 70.dp), color = m.cardBorder)
                        androidx.compose.foundation.layout.Row(
                            Modifier.fillMaxWidth().clickable(onClick = r.open).padding(horizontal = 16.dp, vertical = 11.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            IconBadge(r.icon, r.fg, r.bg)
                            Spacer(Modifier.width(12.dp))
                            Column(Modifier.weight(1f)) {
                                Text(r.title, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(r.sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            Column(horizontalAlignment = Alignment.End) {
                                Text(Fmt.money(r.amount), color = r.fg, style = MaterialTheme.typography.titleSmall)
                                if (r.tag != null) Tag(r.tag, m.info, m.infoBg)
                            }
                        }
                    }
                }
            }
        }
        ExtendedFloatingActionButton(
            onClick = { when (tab) { 0 -> onAddExpense(ExpenseKind.BAZAR); 1 -> onAddExpense(ExpenseKind.SHARED); else -> onAddDeposit() } },
            icon = { Icon(Icons.Rounded.Add, null) },
            text = { Text(when (tab) { 0 -> "বাজার যোগ"; 1 -> "খরচ যোগ"; else -> "জমা যোগ" }) },
            containerColor = MaterialTheme.colorScheme.primary, contentColor = Color.White,
            shape = RoundedCornerShape(18.dp),
            modifier = Modifier.align(Alignment.BottomEnd).padding(16.dp),
        )
    }
}
