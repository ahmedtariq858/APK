package com.khatabondhu.mess.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.khatabondhu.mess.ui.MonthViewModel
import com.khatabondhu.mess.ui.appViewModel
import com.khatabondhu.mess.ui.components.AppCard
import com.khatabondhu.mess.ui.components.EmptyState
import com.khatabondhu.mess.ui.components.GradientHeader
import com.khatabondhu.mess.ui.components.HeroBox
import com.khatabondhu.mess.ui.components.PeriodSwitcher
import com.khatabondhu.mess.util.Dates
import com.khatabondhu.mess.util.Fmt

@Composable
fun MembersScreen(onOpenMember: (Long) -> Unit, onAddMember: () -> Unit) {
    val vm = appViewModel { MonthViewModel(it) }
    val s by vm.state.collectAsStateWithLifecycle()
    val isCurrent = s.month == Dates.startOfMonth(System.currentTimeMillis())
    val sum = s.summary
    val inMonth = sum.members.map { it.member.id }.toSet()
    val others = s.members.filter { it.id !in inMonth }

    Box(Modifier.fillMaxSize()) {
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 96.dp)) {
            item {
                GradientHeader(title = "সদস্য", subtitle = Fmt.num(s.members.count { it.active }) + " জন বর্তমান সদস্য") {
                    Spacer(Modifier.height(6.dp))
                    PeriodSwitcher(Fmt.monthYear(s.month), { vm.shiftMonth(-1) }, { vm.shiftMonth(1) }, isCurrent, { vm.thisMonth() })
                    Spacer(Modifier.height(12.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        HeroBox("মোট পাবে", Fmt.money(sum.members.sumOf { maxOf(0L, it.balance) }), Modifier.weight(1f))
                        HeroBox("মোট দেবে", Fmt.money(sum.members.sumOf { maxOf(0L, -it.balance) }), Modifier.weight(1f))
                    }
                }
            }
            if (s.loaded && s.members.isEmpty()) item {
                EmptyState(Icons.Rounded.Groups, "এখনো কোনো সদস্য নেই", "নিচের বাটনে চাপ দিয়ে মেসের সদস্যদের যোগ করুন।")
            }
            item { Spacer(Modifier.height(10.dp)) }
            items(sum.members, key = { it.member.id }) { ms ->
                AppCard(Modifier.padding(horizontal = 16.dp, vertical = 5.dp).fillMaxWidth(), padding = PaddingValues(0.dp)) {
                    MemberLine(
                        ms.member.name + if (!ms.member.active) " (ছেড়েছেন)" else "",
                        "মিল " + Fmt.meals(ms.mealHalves) + " · খরচ " + Fmt.moneyShort(ms.totalCost) + " · দিয়েছেন " + Fmt.moneyShort(ms.given),
                        ms.balance,
                    ) { onOpenMember(ms.member.id) }
                }
            }
            if (others.isNotEmpty()) {
                item {
                    Text(
                        "মেস ছেড়েছেন (এই মাসে কোনো হিসাব নেই)", style = MaterialTheme.typography.labelLarge,
                        color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(start = 20.dp, top = 14.dp, bottom = 4.dp),
                    )
                }
                items(others, key = { "o${it.id}" }) { mem ->
                    AppCard(Modifier.padding(horizontal = 16.dp, vertical = 5.dp).fillMaxWidth(), padding = PaddingValues(0.dp)) {
                        MemberLine(mem.name, mem.phone.ifBlank { "—" }.let { Fmt.digits(it) }, 0L) { onOpenMember(mem.id) }
                    }
                }
            }
        }
        ExtendedFloatingActionButton(
            onClick = onAddMember,
            icon = { Icon(Icons.Rounded.PersonAdd, null) },
            text = { Text("নতুন সদস্য") },
            containerColor = MaterialTheme.colorScheme.primary, contentColor = Color.White,
            shape = RoundedCornerShape(18.dp),
            modifier = Modifier.align(Alignment.BottomEnd).padding(16.dp),
        )
    }
}
