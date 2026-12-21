package com.khatabondhu.mess.ui.screens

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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.khatabondhu.mess.ui.MealDayViewModel
import com.khatabondhu.mess.ui.appViewModel
import com.khatabondhu.mess.ui.components.AppCard
import com.khatabondhu.mess.ui.components.Avatar
import com.khatabondhu.mess.ui.components.BigButton
import com.khatabondhu.mess.ui.components.ConfirmDialog
import com.khatabondhu.mess.ui.components.EmptyState
import com.khatabondhu.mess.ui.components.GradientHeader
import com.khatabondhu.mess.ui.components.HeroBox
import com.khatabondhu.mess.ui.components.MealStepper
import com.khatabondhu.mess.ui.components.PeriodSwitcher
import com.khatabondhu.mess.ui.components.SelectChip
import com.khatabondhu.mess.ui.theme.Money
import com.khatabondhu.mess.util.Dates
import com.khatabondhu.mess.util.Fmt

@Composable
fun MealsScreen(onAddMember: () -> Unit) {
    val vm = appViewModel { MealDayViewModel(it) }
    val s by vm.state.collectAsStateWithLifecycle()
    val m = Money.colors
    val today = Dates.startOfDay(System.currentTimeMillis())
    val label = when (s.day) {
        today -> "আজ, " + Fmt.dateShort(s.day)
        today - Dates.DAY -> "গতকাল, " + Fmt.dateShort(s.day)
        today + Dates.DAY -> "আগামীকাল, " + Fmt.dateShort(s.day)
        else -> Fmt.date(s.day)
    } + " (" + Fmt.weekday(s.day) + ")"
    var confirm by remember { mutableStateOf<Pair<String, () -> Unit>?>(null) }
    val hasAny = s.dayTotal > 0
    fun guarded(text: String, action: () -> Unit) { if (hasAny) confirm = text to action else action() }

    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 24.dp)) {
        item {
            GradientHeader(title = "মিল হিসাব", subtitle = "প্রতিদিন কে কয়টা মিল খেলেন") {
                Spacer(Modifier.height(6.dp))
                PeriodSwitcher(label, { vm.shiftDay(-1) }, { vm.shiftDay(1) }, s.day == today, { vm.setDay(System.currentTimeMillis()) })
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    HeroBox("এই দিনের মোট মিল", Fmt.meals(s.dayTotal), Modifier.weight(1f))
                    HeroBox("সদস্য", Fmt.num(s.rows.size) + " জন", Modifier.weight(1f))
                }
            }
        }
        if (s.loaded && s.rows.isEmpty()) {
            item {
                EmptyState(Icons.Rounded.Groups, "কোনো সদস্য নেই", "মিল লিখতে আগে সদস্য যোগ করুন।") {
                    BigButton("সদস্য যোগ করুন", onAddMember, icon = Icons.Rounded.PersonAdd)
                }
            }
            return@LazyColumn
        }
        item {
            Text(
                "এক চাপে সবার মিল বসান", style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(start = 20.dp, top = 16.dp),
            )
            LazyRow(contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                item { SelectChip("সবাই ১টি", false, { guarded("সবার মিল ১টি করে বসানো হবে।") { vm.fillAll(2) } }) }
                item { SelectChip("সবাই ২টি", false, { guarded("সবার মিল ২টি করে বসানো হবে।") { vm.fillAll(4) } }) }
                item { SelectChip("সবাই ৩টি", false, { guarded("সবার মিল ৩টি করে বসানো হবে।") { vm.fillAll(6) } }) }
                item { SelectChip("গতকালের মতো", false, { guarded("গতকালের মিল এই দিনে কপি হবে।") { vm.copyPrevious() } }) }
                item { SelectChip("সব মুছুন", false, { guarded("এই দিনের সব মিল মুছে যাবে।") { vm.fillAll(0) } }, accent = m.due) }
            }
        }
        item {
            AppCard(Modifier.padding(horizontal = 16.dp), padding = PaddingValues(vertical = 4.dp)) {
                s.rows.forEachIndexed { i, r ->
                    if (i > 0) HorizontalDivider(Modifier.padding(start = 74.dp), color = m.cardBorder)
                    Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                        Avatar(r.member.name, 44.dp)
                        Spacer(Modifier.width(12.dp))
                        Column(Modifier.weight(1f)) {
                            Text(r.member.name, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text("এ মাসে " + Fmt.meals(r.monthHalves) + " মিল", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        MealStepper(r.halves) { vm.set(r.member.id, it) }
                    }
                }
            }
            Text(
                "প্রতি চাপে ½ মিল বাড়ে বা কমে। পরিবর্তন সাথে সাথে সেভ হয়।",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(horizontal = 20.dp, vertical = 10.dp),
            )
        }
    }

    confirm?.let { (text, action) ->
        ConfirmDialog("নিশ্চিত?", "$text এই দিনে আগে লেখা মিল বদলে যাবে।", "হ্যাঁ", onConfirm = action, onDismiss = { confirm = null }, destructive = false)
    }
}
