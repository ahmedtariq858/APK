package com.khatabondhu.app.ui.screens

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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.CallMade
import androidx.compose.material.icons.automirrored.rounded.CallReceived
import androidx.compose.material.icons.automirrored.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Lightbulb
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.ShoppingCart
import androidx.compose.material.icons.rounded.Sms
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.khatabondhu.app.container
import com.khatabondhu.app.data.CashKind
import com.khatabondhu.app.data.PartyType
import com.khatabondhu.app.data.PartyWithBalance
import com.khatabondhu.app.ui.ActivityItem
import com.khatabondhu.app.ui.DashboardViewModel
import com.khatabondhu.app.ui.appViewModel
import com.khatabondhu.app.ui.components.AppCard
import com.khatabondhu.app.ui.components.Avatar
import com.khatabondhu.app.ui.components.GradientHeader
import com.khatabondhu.app.ui.components.HeaderAction
import com.khatabondhu.app.ui.components.IconBadge
import com.khatabondhu.app.ui.components.SectionTitle
import com.khatabondhu.app.ui.components.TxRow
import com.khatabondhu.app.ui.theme.Money
import com.khatabondhu.app.util.Fmt
import com.khatabondhu.app.util.Intents

@Composable
fun DashboardScreen(
    onSettings: () -> Unit,
    onAddCash: (Int) -> Unit,
    onAddParty: (Int) -> Unit,
    onOpenParty: (Long) -> Unit,
    onOpenParties: () -> Unit,
    onOpenActivity: (ActivityItem) -> Unit,
    onOpenCashbook: () -> Unit,
) {
    val vm = appViewModel { DashboardViewModel(it.repo) }
    val s by vm.state.collectAsStateWithLifecycle()
    val ctx = LocalContext.current
    val settings by ctx.container.settings.state.collectAsStateWithLifecycle()
    val m = Money.colors
    LaunchedEffect(Unit) { vm.refreshDay() }

    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 24.dp)) {
        item {
            val now = System.currentTimeMillis()
            GradientHeader(
                title = settings.shopName.ifBlank { "আমার দোকান" },
                subtitle = Fmt.weekday(now) + "বার, " + Fmt.date(now),
                actions = { HeaderAction(Icons.Rounded.Settings, "সেটিংস", onSettings) },
                bottomPadding = 22.dp,
            ) {
                Spacer(Modifier.height(10.dp))
                Text("মোট পাবো (কাস্টমারদের কাছে)", color = Color.White.copy(alpha = 0.85f), style = MaterialTheme.typography.bodyMedium)
                Text(Fmt.money(s.receivable), color = Color.White, style = MaterialTheme.typography.displaySmall)
                Text(
                    Fmt.num(s.dueCustomerCount) + " জনের কাছে বাকি আছে",
                    color = Color.White.copy(alpha = 0.8f), style = MaterialTheme.typography.bodySmall,
                )
                Spacer(Modifier.height(14.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    HeroMini("মোট দেবো", Fmt.money(s.payable), Modifier.weight(1f))
                    HeroMini("আজ হাতে নগদ", (if (s.today.net < 0) "- " else "") + Fmt.money(s.today.net), Modifier.weight(1f))
                }
            }
        }

        item {
            AppCard(Modifier.padding(horizontal = 16.dp).padding(top = 16.dp), padding = PaddingValues(vertical = 14.dp, horizontal = 8.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                    QuickAction("বিক্রি", Icons.Rounded.ShoppingCart, m.paid, m.paidBg) { onAddCash(CashKind.SALE) }
                    QuickAction("খরচ", Icons.AutoMirrored.Rounded.ReceiptLong, m.due, m.dueBg) { onAddCash(CashKind.EXPENSE) }
                    QuickAction("বাকি/জমা", Icons.Rounded.AccountBalanceWallet, m.warn, m.warnBg, onOpenParties)
                    QuickAction("কাস্টমার", Icons.Rounded.PersonAdd, m.info, m.infoBg) { onAddParty(PartyType.CUSTOMER) }
                }
            }
        }

        item {
            SectionTitle("আজকের হিসাব", Modifier.padding(start = 20.dp, end = 8.dp, top = 14.dp), action = "ক্যাশবই", onAction = onOpenCashbook)
            Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    StatTile("বিক্রি", s.today.sale, Icons.Rounded.ShoppingCart, m.paid, m.paidBg, Modifier.weight(1f))
                    StatTile("খরচ", s.today.expense, Icons.AutoMirrored.Rounded.ReceiptLong, m.due, m.dueBg, Modifier.weight(1f))
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    StatTile("জমা আদায়", s.today.collected, Icons.AutoMirrored.Rounded.CallReceived, m.info, m.infoBg, Modifier.weight(1f))
                    StatTile("বাকি দেওয়া", s.today.dueGiven, Icons.AutoMirrored.Rounded.CallMade, m.warn, m.warnBg, Modifier.weight(1f))
                }
            }
        }

        if (s.loaded && s.customerCount == 0 && s.recent.isEmpty()) {
            item { WelcomeTips(Modifier.padding(16.dp)) }
        }

        if (s.topDue.isNotEmpty()) {
            item {
                SectionTitle("যাদের কাছে বেশি পাবো", Modifier.padding(start = 20.dp, end = 8.dp, top = 10.dp), action = "সব দেখুন", onAction = onOpenParties)
                AppCard(Modifier.padding(horizontal = 16.dp), padding = PaddingValues(vertical = 4.dp)) {
                    s.topDue.forEachIndexed { i, p ->
                        if (i > 0) HorizontalDivider(Modifier.padding(start = 74.dp), color = m.cardBorder)
                        DueRow(p, onClick = { onOpenParty(p.party.id) }) {
                            val text = Intents.reminderText(p.party.name, Fmt.money(p.balance), settings.shopName, settings.shopPhone)
                            if (p.party.phone.isNotBlank()) Intents.sms(ctx, p.party.phone, text) else Intents.share(ctx, text)
                        }
                    }
                }
            }
        }

        if (s.recent.isNotEmpty()) {
            item {
                SectionTitle("সাম্প্রতিক লেনদেন", Modifier.padding(start = 20.dp, end = 8.dp, top = 10.dp))
            }
            item {
                AppCard(Modifier.padding(horizontal = 16.dp), padding = PaddingValues(vertical = 4.dp)) {
                    s.recent.forEachIndexed { i, a ->
                        if (i > 0) HorizontalDivider(Modifier.padding(start = 70.dp), color = m.cardBorder)
                        TxRow(a, onClick = { onOpenActivity(a) })
                    }
                }
            }
        }
    }
}

@Composable
private fun HeroMini(label: String, value: String, modifier: Modifier) {
    Column(
        modifier.clip(RoundedCornerShape(16.dp)).background(Color.White.copy(alpha = 0.14f))
            .padding(horizontal = 14.dp, vertical = 10.dp)
    ) {
        Text(label, color = Color.White.copy(alpha = 0.8f), style = MaterialTheme.typography.labelMedium)
        Text(value, color = Color.White, style = MaterialTheme.typography.titleMedium, maxLines = 1)
    }
}

@Composable
private fun QuickAction(label: String, icon: ImageVector, fg: Color, bg: Color, onClick: () -> Unit) {
    Column(
        Modifier.clip(RoundedCornerShape(16.dp)).clickable(onClick = onClick).padding(horizontal = 8.dp, vertical = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        IconBadge(icon, fg, bg, size = 52.dp, iconSize = 26.dp)
        Spacer(Modifier.height(6.dp))
        Text(label, style = MaterialTheme.typography.labelMedium, textAlign = TextAlign.Center)
    }
}

@Composable
fun StatTile(label: String, amount: Long, icon: ImageVector, fg: Color, bg: Color, modifier: Modifier = Modifier) {
    AppCard(modifier, padding = PaddingValues(14.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconBadge(icon, fg, bg, size = 34.dp, iconSize = 18.dp)
            Spacer(Modifier.width(8.dp))
            Text(label, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Spacer(Modifier.height(8.dp))
        Text(Fmt.money(amount), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, maxLines = 1)
    }
}

@Composable
private fun DueRow(p: PartyWithBalance, onClick: () -> Unit, onRemind: () -> Unit) {
    val m = Money.colors
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Avatar(p.party.name, 44.dp)
        Spacer(Modifier.width(14.dp))
        Column(Modifier.weight(1f)) {
            Text(p.party.name, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(Fmt.money(p.balance), color = m.due, style = MaterialTheme.typography.titleSmall)
        }
        Row(
            Modifier.clip(RoundedCornerShape(50)).background(m.paidBg).clickable(onClick = onRemind)
                .padding(horizontal = 12.dp, vertical = 7.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(Icons.Rounded.Sms, null, tint = m.paid, modifier = Modifier.size(16.dp))
            Spacer(Modifier.width(6.dp))
            Text("তাগাদা", color = m.paid, style = MaterialTheme.typography.labelMedium)
        }
    }
}

@Composable
private fun WelcomeTips(modifier: Modifier) {
    val m = Money.colors
    AppCard(modifier) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconBadge(Icons.Rounded.Lightbulb, m.warn, m.warnBg)
            Spacer(Modifier.width(12.dp))
            Text("শুরু করুন ৩টি সহজ ধাপে", style = MaterialTheme.typography.titleMedium)
        }
        Spacer(Modifier.height(10.dp))
        listOf(
            "১. \"কাস্টমার\" বাটনে চাপ দিয়ে কাস্টমার যোগ করুন",
            "২. কাস্টমারের পাতায় গিয়ে \"বাকি দিলাম\" / \"জমা পেলাম\" লিখুন",
            "৩. প্রতিদিনের বিক্রি ও খরচ লিখে রাখুন – দিন শেষে হিসাব তৈরি!",
        ).forEach {
            Row(Modifier.padding(vertical = 3.dp)) {
                Icon(Icons.Rounded.ChevronRight, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(20.dp))
                Spacer(Modifier.width(4.dp))
                Text(it, style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}
