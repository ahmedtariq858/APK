package com.khatabondhu.app.ui.screens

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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.LocalShipping
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.ExtendedFloatingActionButton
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.khatabondhu.app.data.PartyType
import com.khatabondhu.app.data.PartyWithBalance
import com.khatabondhu.app.ui.PartiesViewModel
import com.khatabondhu.app.ui.appViewModel
import com.khatabondhu.app.ui.components.AppCard
import com.khatabondhu.app.ui.components.AppTextField
import com.khatabondhu.app.ui.components.Avatar
import com.khatabondhu.app.ui.components.EmptyState
import com.khatabondhu.app.ui.components.GradientHeader
import com.khatabondhu.app.ui.components.PillToggle
import com.khatabondhu.app.ui.components.SelectChip
import com.khatabondhu.app.ui.theme.Money
import com.khatabondhu.app.util.Fmt

@Composable
fun PartiesScreen(onOpenParty: (Long) -> Unit, onAddParty: (Int) -> Unit) {
    val vm = appViewModel { PartiesViewModel(it.repo, PartyType.CUSTOMER) }
    val s by vm.state.collectAsStateWithLifecycle()
    val isCustomer = s.type == PartyType.CUSTOMER
    val m = Money.colors

    Box(Modifier.fillMaxSize()) {
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 96.dp)) {
            item {
                GradientHeader(
                    title = "বাকির খাতা",
                    subtitle = Fmt.num(s.count) + if (isCustomer) " জন কাস্টমার" else " জন সাপ্লায়ার",
                ) {
                    Spacer(Modifier.height(6.dp))
                    PillToggle(listOf("কাস্টমার", "সাপ্লায়ার"), s.type, { vm.type.value = it }, onDark = true, modifier = Modifier.fillMaxWidth())
                    Spacer(Modifier.height(14.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        SummaryBox(if (isCustomer) "মোট পাবো" else "মোট দেবো", Fmt.money(s.totalPositive), Modifier.weight(1f))
                        SummaryBox(if (isCustomer) "অগ্রিম নিয়েছি" else "অগ্রিম দিয়েছি", Fmt.money(s.totalNegative), Modifier.weight(1f))
                    }
                }
            }
            item {
                AppTextField(
                    value = s.query, onValueChange = { vm.query.value = it },
                    label = "নাম বা মোবাইল নম্বর দিয়ে খুঁজুন",
                    leading = Icons.Rounded.Search,
                    trailing = if (s.query.isNotEmpty()) ({
                        IconButton(onClick = { vm.query.value = "" }) { Icon(Icons.Rounded.Close, "মুছুন") }
                    }) else null,
                    modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 16.dp),
                )
                LazyRow(
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    itemsIndexed(listOf(if (isCustomer) "বেশি বাকি" else "বেশি দেনা", "সাম্প্রতিক", "নাম অনুযায়ী")) { i, label ->
                        SelectChip(label, s.sort == i, { vm.sort.value = i })
                    }
                }
            }
            if (s.loaded && s.items.isEmpty()) {
                item {
                    if (s.query.isNotBlank()) EmptyState(Icons.Rounded.Search, "কিছু পাওয়া যায়নি", "অন্য নাম বা নম্বর দিয়ে খুঁজে দেখুন")
                    else EmptyState(
                        if (isCustomer) Icons.Rounded.Groups else Icons.Rounded.LocalShipping,
                        if (isCustomer) "এখনো কোনো কাস্টমার নেই" else "এখনো কোনো সাপ্লায়ার নেই",
                        if (isCustomer) "নিচের বাটনে চাপ দিয়ে প্রথম কাস্টমার যোগ করুন। এরপর বাকি ও জমার হিসাব রাখুন সহজে।"
                        else "যাদের কাছ থেকে মাল কেনেন, তাদের যোগ করুন। কত দেনা আছে সবসময় জানবেন।",
                    )
                }
            }
            items(s.items, key = { it.party.id }) { p ->
                PartyRow(p, Modifier.padding(horizontal = 16.dp, vertical = 5.dp)) { onOpenParty(p.party.id) }
            }
        }
        ExtendedFloatingActionButton(
            onClick = { onAddParty(s.type) },
            icon = { Icon(Icons.Rounded.PersonAdd, null) },
            text = { Text(if (isCustomer) "নতুন কাস্টমার" else "নতুন সাপ্লায়ার") },
            containerColor = MaterialTheme.colorScheme.primary,
            contentColor = Color.White,
            shape = RoundedCornerShape(18.dp),
            modifier = Modifier.align(Alignment.BottomEnd).padding(16.dp),
        )
    }
}

@Composable
private fun SummaryBox(label: String, value: String, modifier: Modifier) {
    Column(
        modifier.clip(RoundedCornerShape(16.dp)).background(Color.White.copy(alpha = 0.14f))
            .padding(horizontal = 14.dp, vertical = 10.dp)
    ) {
        Text(label, color = Color.White.copy(alpha = 0.8f), style = MaterialTheme.typography.labelMedium)
        Text(value, color = Color.White, style = MaterialTheme.typography.titleLarge, maxLines = 1)
    }
}

data class BalanceLabel(val text: String, val color: Color)

@Composable
fun balanceLabel(type: Int, balance: Long): BalanceLabel {
    val m = Money.colors
    return when {
        balance == 0L -> BalanceLabel("হিসাব পরিষ্কার", MaterialTheme.colorScheme.onSurfaceVariant)
        type == PartyType.CUSTOMER && balance > 0 -> BalanceLabel("পাবো", m.due)
        type == PartyType.CUSTOMER -> BalanceLabel("অগ্রিম নিয়েছি", m.paid)
        balance > 0 -> BalanceLabel("দেবো", m.warn)
        else -> BalanceLabel("অগ্রিম দিয়েছি", m.info)
    }
}

@Composable
private fun PartyRow(p: PartyWithBalance, modifier: Modifier, onClick: () -> Unit) {
    val lbl = balanceLabel(p.party.type, p.balance)
    AppCard(modifier.fillMaxWidth(), onClick = onClick, padding = PaddingValues(horizontal = 14.dp, vertical = 12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Avatar(p.party.name)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(p.party.name, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
                val sub = p.lastDate?.let { "শেষ লেনদেন: " + Fmt.relativeDay(it) }
                    ?: p.party.phone.takeIf { it.isNotBlank() }?.let { Fmt.digits(it) }
                    ?: "কোনো লেনদেন নেই"
                Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
            }
            Column(horizontalAlignment = Alignment.End) {
                if (p.balance != 0L) Text(Fmt.money(p.balance), color = lbl.color, style = MaterialTheme.typography.titleMedium)
                Text(lbl.text, color = lbl.color, style = MaterialTheme.typography.labelSmall)
            }
        }
    }
}
