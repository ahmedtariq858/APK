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
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.Call
import androidx.compose.material.icons.rounded.Chat
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Payments
import androidx.compose.material.icons.rounded.PersonOff
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.ShoppingBasket
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.khatabondhu.mess.container
import com.khatabondhu.mess.data.ExpenseKind
import com.khatabondhu.mess.data.MemberSummary
import com.khatabondhu.mess.ui.MonthViewModel
import com.khatabondhu.mess.ui.appViewModel
import com.khatabondhu.mess.ui.components.AppCard
import com.khatabondhu.mess.ui.components.Avatar
import com.khatabondhu.mess.ui.components.BigButton
import com.khatabondhu.mess.ui.components.ConfirmDialog
import com.khatabondhu.mess.ui.components.GradientHeader
import com.khatabondhu.mess.ui.components.IconBadge
import com.khatabondhu.mess.ui.components.PeriodSwitcher
import com.khatabondhu.mess.ui.components.SectionTitle
import com.khatabondhu.mess.ui.components.balanceLabel
import com.khatabondhu.mess.ui.theme.Money
import com.khatabondhu.mess.util.Dates
import com.khatabondhu.mess.util.Fmt
import com.khatabondhu.mess.util.Intents
import kotlinx.coroutines.launch

@Composable
fun MemberDetailScreen(
    id: Long,
    onBack: () -> Unit,
    onEdit: () -> Unit,
    onAddDeposit: () -> Unit,
    onAddBazar: () -> Unit,
    onEditExpense: (Int, Long) -> Unit,
    onEditDeposit: (Long) -> Unit,
) {
    val vm = appViewModel { MonthViewModel(it) }
    val s by vm.state.collectAsStateWithLifecycle()
    val ctx = LocalContext.current
    val c = ctx.container
    val scope = rememberCoroutineScope()
    val settings by c.settings.state.collectAsStateWithLifecycle()
    val member = s.members.firstOrNull { it.id == id }
    var menu by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }
    val m = Money.colors

    if (s.loaded && member == null) { onBack(); return }
    if (member == null) return
    val ms = s.summary.members.firstOrNull { it.member.id == id } ?: MemberSummary(member, 0, 0, 0, 0, 0)
    val bl = balanceLabel(ms.balance)
    val isCurrent = s.month == Dates.startOfMonth(System.currentTimeMillis())
    val reportText = memberReportText(settings.messName, Fmt.monthYear(s.month), ms, s.summary.mealRate, s.summary.sharedPerMember)

    val deposits = s.deposits.filter { it.memberId == id }
    val paidExpenses = s.expenses.filter { it.memberId == id }

    Box(Modifier.fillMaxSize()) {
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 110.dp)) {
            item {
                GradientHeader(
                    title = member.name,
                    subtitle = listOf(if (member.room.isNotBlank()) "রুম " + Fmt.digits(member.room) else "", Fmt.digits(member.phone))
                        .filter { it.isNotBlank() }.joinToString(" · ").ifBlank { null },
                    onBack = onBack,
                    actions = {
                        Box {
                            IconButton(onClick = { menu = true }) { Icon(Icons.Rounded.MoreVert, "আরও", tint = Color.White) }
                            DropdownMenu(menu, { menu = false }) {
                                DropdownMenuItem({ Text("তথ্য বদলান") }, { menu = false; onEdit() }, leadingIcon = { Icon(Icons.Rounded.Edit, null) })
                                DropdownMenuItem(
                                    { Text(if (member.active) "মেস ছেড়েছেন" else "আবার সদস্য করুন") },
                                    { menu = false; scope.launch { c.repo.saveMember(member.copy(active = !member.active)) } },
                                    leadingIcon = { Icon(if (member.active) Icons.Rounded.PersonOff else Icons.Rounded.PersonAdd, null) },
                                )
                                DropdownMenuItem({ Text("মুছে ফেলুন", color = m.due) }, { menu = false; confirmDelete = true }, leadingIcon = { Icon(Icons.Rounded.Delete, null, tint = m.due) })
                            }
                        }
                    },
                ) {
                    Spacer(Modifier.height(6.dp))
                    PeriodSwitcher(Fmt.monthYear(s.month), { vm.shiftMonth(-1) }, { vm.shiftMonth(1) }, isCurrent, { vm.thisMonth() })
                    Spacer(Modifier.height(14.dp))
                    Text(
                        when {
                            ms.balance > 0 -> "মেস থেকে ফেরত পাবেন"
                            ms.balance < 0 -> "মেসে আরও দিতে হবে"
                            else -> "হিসাব সমান"
                        },
                        color = Color.White.copy(alpha = 0.8f), style = MaterialTheme.typography.bodyMedium,
                    )
                    Text(Fmt.money(kotlin.math.abs(ms.balance)), color = Color.White, style = MaterialTheme.typography.displaySmall, fontWeight = FontWeight.Bold)
                    if (!member.active) Text("এই সদস্য মেস ছেড়েছেন", color = Color.White.copy(alpha = 0.8f), style = MaterialTheme.typography.labelMedium)
                }
            }
            item {
                Row(Modifier.padding(horizontal = 16.dp, vertical = 14.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    val hasPhone = member.phone.isNotBlank()
                    ActionTile("কল", Icons.Rounded.Call, m.paid, m.paidBg, hasPhone, Modifier.weight(1f)) { Intents.call(ctx, member.phone) }
                    ActionTile("SMS", Icons.AutoMirrored.Rounded.Send, m.info, m.infoBg, hasPhone, Modifier.weight(1f)) { Intents.sms(ctx, member.phone, reportText) }
                    ActionTile("WhatsApp", Icons.Rounded.Chat, Color(0xFF16A34A), Color(0xFFDCFCE7), hasPhone, Modifier.weight(1f)) { Intents.whatsapp(ctx, member.phone, reportText) }
                    ActionTile("শেয়ার", Icons.Rounded.Share, m.warn, m.warnBg, true, Modifier.weight(1f)) { Intents.share(ctx, reportText) }
                }
            }
            item {
                AppCard(Modifier.padding(horizontal = 16.dp)) {
                    Text("এই মাসের হিসাব", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(8.dp))
                    BreakRow("মোট মিল", Fmt.meals(ms.mealHalves) + "টি")
                    BreakRow("মিল খরচ (" + Fmt.meals(ms.mealHalves) + " × " + Fmt.rate(s.summary.mealRate) + ")", Fmt.money(ms.mealCost))
                    BreakRow("অন্যান্য খরচের ভাগ", Fmt.money(ms.sharedShare))
                    HorizontalDivider(Modifier.padding(vertical = 6.dp), color = m.cardBorder)
                    BreakRow("মোট খরচ", Fmt.money(ms.totalCost), bold = true)
                    BreakRow("জমা দিয়েছেন", Fmt.money(ms.deposit))
                    if (ms.selfPaid > 0) BreakRow("নিজের টাকায় খরচ করেছেন", Fmt.money(ms.selfPaid))
                    BreakRow("মোট দিয়েছেন", Fmt.money(ms.given), bold = true)
                    HorizontalDivider(Modifier.padding(vertical = 6.dp), color = m.cardBorder)
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(bl.text, style = MaterialTheme.typography.titleMedium, color = bl.color, modifier = Modifier.weight(1f))
                        Text(Fmt.money(kotlin.math.abs(ms.balance)), style = MaterialTheme.typography.titleMedium, color = bl.color)
                    }
                }
            }
            item { SectionTitle("জমা (" + Fmt.num(deposits.size.toLong()) + ")", Modifier.padding(start = 20.dp, end = 20.dp, top = 18.dp, bottom = 6.dp)) }
            item {
                AppCard(Modifier.padding(horizontal = 16.dp), padding = PaddingValues(vertical = 4.dp)) {
                    if (deposits.isEmpty()) Text("এই মাসে কোনো জমা নেই", Modifier.padding(16.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
                    deposits.forEachIndexed { i, d ->
                        if (i > 0) HorizontalDivider(Modifier.padding(start = 70.dp), color = m.cardBorder)
                        EntryRow(Icons.Rounded.Payments, m.warn, m.warnBg, "জমা", listOf(Fmt.relativeDay(d.date), d.note).filter { it.isNotBlank() }.joinToString(" · "), Fmt.money(d.amount)) { onEditDeposit(d.id) }
                    }
                }
            }
            if (paidExpenses.isNotEmpty()) {
                item { SectionTitle("বাজার ও খরচ করেছেন (" + Fmt.num(paidExpenses.size.toLong()) + ")", Modifier.padding(start = 20.dp, end = 20.dp, top = 18.dp, bottom = 6.dp)) }
                item {
                    AppCard(Modifier.padding(horizontal = 16.dp), padding = PaddingValues(vertical = 4.dp)) {
                        paidExpenses.forEachIndexed { i, e ->
                            if (i > 0) HorizontalDivider(Modifier.padding(start = 70.dp), color = m.cardBorder)
                            val title = if (e.kind == ExpenseKind.BAZAR) "বাজার" else e.category.ifBlank { "অন্যান্য" }
                            val sub = listOf(Fmt.relativeDay(e.date), if (e.selfPaid) "নিজের টাকায়" else "মেসের টাকায়", e.note).filter { it.isNotBlank() }.joinToString(" · ")
                            EntryRow(Icons.Rounded.ShoppingBasket, m.paid, m.paidBg, title, sub, Fmt.money(e.amount)) { onEditExpense(e.kind, e.id) }
                        }
                    }
                }
            }
        }
        Surface(Modifier.align(Alignment.BottomCenter).fillMaxWidth(), color = MaterialTheme.colorScheme.background, shadowElevation = 8.dp) {
            Row(Modifier.navigationBarsPadding().padding(16.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                BigButton("জমা নিন", onAddDeposit, Modifier.weight(1f), color = m.warn, icon = Icons.Rounded.Payments)
                BigButton("বাজার", onAddBazar, Modifier.weight(1f), color = m.paid, icon = Icons.Rounded.ShoppingBasket)
            }
        }
    }

    if (confirmDelete) ConfirmDialog(
        "সদস্য মুছবেন?",
        "${member.name}-এর সব মিল ও জমার হিসাব মুছে যাবে। শুধু মেস ছেড়ে গেলে মুছবেন না — মেনু থেকে \"মেস ছেড়েছেন\" বেছে নিন, তাহলে আগের মাসের হিসাব ঠিক থাকবে।",
        "মুছে ফেলুন",
        { scope.launch { c.repo.deleteMember(member); onBack() } },
        { confirmDelete = false },
    )
}

fun memberReportText(mess: String, month: String, ms: MemberSummary, rate: Double, sharedPer: Long): String = buildString {
    append("${ms.member.name}, ")
    append(if (mess.isNotBlank()) "$mess — " else "")
    append("$month-এর মেসের হিসাব:\n")
    append("মিল: ${Fmt.meals(ms.mealHalves)}টি × ${Fmt.rate(rate)} = ${Fmt.money(ms.mealCost)}\n")
    if (ms.sharedShare > 0) append("অন্যান্য খরচের ভাগ: ${Fmt.money(ms.sharedShare)}\n")
    append("মোট খরচ: ${Fmt.money(ms.totalCost)}\n")
    append("দিয়েছেন: ${Fmt.money(ms.given)}\n")
    append(
        when {
            ms.balance < 0 -> "আরও দিতে হবে: ${Fmt.money(-ms.balance)}"
            ms.balance > 0 -> "ফেরত পাবেন: ${Fmt.money(ms.balance)}"
            else -> "হিসাব সমান ✅"
        }
    )
    append("\n\n— মেস বন্ধু অ্যাপ থেকে")
}

@Composable
private fun ActionTile(label: String, icon: ImageVector, fg: Color, bg: Color, enabled: Boolean, modifier: Modifier, onClick: () -> Unit) {
    AppCard(modifier, onClick = if (enabled) onClick else null, padding = PaddingValues(vertical = 12.dp)) {
        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
            IconBadge(icon, if (enabled) fg else fg.copy(alpha = 0.35f), bg, size = 38.dp, iconSize = 20.dp)
            Spacer(Modifier.height(6.dp))
            Text(label, style = MaterialTheme.typography.labelMedium, color = if (enabled) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun BreakRow(label: String, value: String, bold: Boolean = false) {
    Row(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
        Text(label, Modifier.weight(1f), style = if (bold) MaterialTheme.typography.titleSmall else MaterialTheme.typography.bodyMedium,
            color = if (bold) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = if (bold) MaterialTheme.typography.titleSmall else MaterialTheme.typography.bodyMedium)
    }
}

@Composable
fun EntryRow(icon: ImageVector, fg: Color, bg: Color, title: String, sub: String, amount: String, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        IconBadge(icon, fg, bg)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleSmall)
            if (sub.isNotBlank()) Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
        }
        Text(amount, color = fg, style = MaterialTheme.typography.titleSmall)
    }
}
