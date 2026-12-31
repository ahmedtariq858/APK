package com.guesttally.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.guesttally.app.R
import com.guesttally.app.domain.EventFunction
import com.guesttally.app.domain.Headcount
import com.guesttally.app.domain.Plan
import com.guesttally.app.domain.PlanDetails
import com.guesttally.app.domain.Task
import com.guesttally.app.ui.components.LinkRow
import com.guesttally.app.ui.components.Meter
import com.guesttally.app.ui.components.Muted
import com.guesttally.app.ui.components.Panel
import com.guesttally.app.ui.components.SectionTitle
import com.guesttally.app.ui.components.Sheet
import com.guesttally.app.ui.components.alponaCorner
import com.guesttally.app.ui.components.readableWidth
import com.guesttally.app.ui.components.rememberFormatter
import com.guesttally.app.ui.theme.extraColors
import com.guesttally.app.ui.theme.functionColors
import java.time.LocalDate
import java.time.temporal.ChronoUnit

class HomeActions(
    val onPlan: (Long) -> Unit,
    val onEvent: () -> Unit,
    val onNewPlan: () -> Unit,
    val onSettings: () -> Unit,
    val onFunction: (Long) -> Unit,
    val onTask: (Task) -> Unit,
    val onBudget: () -> Unit,
    val onGifts: () -> Unit,
)

@Composable
fun HomeScreen(details: PlanDetails, plans: List<Plan>, today: LocalDate, actions: HomeActions, tabs: TabFrame) {
    val format = rememberFormatter()
    var choosing by rememberSaveable { mutableStateOf(false) }
    tabs.Show(
        title = {
            TextButton({ choosing = true }, contentPadding = PaddingValues(12.dp, 8.dp)) {
                Text(
                    details.plan.name, Modifier.weight(1f, fill = false), MaterialTheme.colorScheme.onSurface,
                    style = MaterialTheme.typography.titleLarge, maxLines = 1, overflow = TextOverflow.Ellipsis,
                )
                Icon(painterResource(R.drawable.ic_down), stringResource(R.string.your_events), Modifier.padding(start = 6.dp))
            }
        },
        onSettings = actions.onSettings,
    ) { padding ->
        val next = remember(details.functions, today) { details.nextFunction(today) }
        val tasks = remember(details.tasks) { details.openTasks().take(2) }
        LazyColumn(
            Modifier.fillMaxSize(), contentPadding = PaddingValues(16.dp, padding.calculateTopPadding(), 16.dp, padding.calculateBottomPadding() + 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            item("hero") { Hero(next, today, Modifier.readableWidth()) }
            items(details.functions, { it.id }) { function ->
                FunctionCard(function, details.headcount(function.id), Modifier.readableWidth().padding(top = 10.dp)) { actions.onFunction(function.id) }
            }
            item("tasks") {
                Column(Modifier.readableWidth()) {
                    SectionTitle(stringResource(R.string.next_tasks))
                    if (tasks.isEmpty()) Muted(stringResource(R.string.nothing_left))
                    tasks.forEach { TaskRow(it, today, { actions.onTask(it) }) }
                    SectionTitle(stringResource(R.string.money))
                    LinkRow(
                        stringResource(R.string.still_to_pay_amount, format.money(details.totalOwed, details.plan.currency)),
                        actions.onBudget,
                        subtitle = stringResource(R.string.paid_so_far, format.money(details.totalPaid, details.plan.currency)),
                    )
                    LinkRow(
                        stringResource(R.string.gifts), actions.onGifts,
                        subtitle = if (details.gifts.isEmpty()) stringResource(R.string.no_gifts)
                        else stringResource(R.string.gifts_thanked, format.number(details.gifts.count { it.thanked }), format.number(details.gifts.size)),
                        leading = R.drawable.ic_gift,
                    )
                }
            }
        }
    }
    if (choosing) {
        Sheet(
            stringResource(R.string.your_events), { choosing = false },
            actions = {
                TextButton({ choosing = false; actions.onEvent() }, Modifier.heightIn(min = 48.dp)) { Text(stringResource(R.string.event_details)) }
                Button({ choosing = false; actions.onNewPlan() }, Modifier.heightIn(min = 48.dp)) { Text(stringResource(R.string.new_event)) }
            },
        ) {
            plans.forEach { plan ->
                OptionRow(plan.name, plan.id == details.plan.id) { choosing = false; actions.onPlan(plan.id) }
            }
        }
    }
}

@Composable
private fun Hero(next: EventFunction?, today: LocalDate, modifier: Modifier) {
    val format = rememberFormatter()
    Surface(modifier, RoundedCornerShape(26.dp), extraColors.hero, Color.White) {
        Box(Modifier.heightIn(min = 176.dp), contentAlignment = Alignment.BottomStart) {
            Box(Modifier.matchParentSize().clip(RoundedCornerShape(26.dp)).alponaCorner(Color.White.copy(alpha = .62f)))
            Column(Modifier.padding(20.dp, 18.dp).widthIn(max = 190.dp * LocalDensity.current.fontScale.coerceAtLeast(1f)).semantics(mergeDescendants = true) { }) {
                val days = next?.date?.let { ChronoUnit.DAYS.between(today, it).toInt() }
                val (big, small) = when (days) {
                    null -> stringResource(R.string.pick_date) to stringResource(R.string.pick_date_text)
                    0 -> stringResource(R.string.today) to next.name
                    else -> format.number(days) to pluralStringResource(R.plurals.days_to, days, next.name)
                }
                val type = MaterialTheme.typography
                Text(big, style = if (days != null && days > 0) type.displayLarge else type.headlineLarge)
                Text(small, style = type.titleMedium)
            }
        }
    }
}

@Composable
private fun FunctionCard(function: EventFunction, count: Headcount, modifier: Modifier, onClick: () -> Unit) {
    val format = rememberFormatter()
    Panel(functionColors(function.position), modifier, onClick) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Column(Modifier.weight(1f)) {
                Text(function.name, style = MaterialTheme.typography.titleLarge)
                Text(whenText(function), style = MaterialTheme.typography.bodyMedium)
            }
            // The sentence below says the same number, so screen readers skip this one.
            Text(
                format.number(count.confirmed), Modifier.clearAndSetSemantics { },
                style = MaterialTheme.typography.displaySmall, fontWeight = FontWeight.ExtraBold,
            )
        }
        Meter(if (count.possible == 0) 0f else count.confirmed.toFloat() / count.possible, Modifier.padding(vertical = 8.dp))
        Text(
            if (count.possible == 0) stringResource(R.string.no_guests_invited)
            else pluralStringResource(
                R.plurals.confirmed_possible, count.confirmed, format.number(count.confirmed), format.number(count.possible),
            ),
            style = MaterialTheme.typography.bodyMedium,
        )
    }
}

@Composable
fun whenText(function: EventFunction): String {
    val format = rememberFormatter()
    val date = function.date?.let(format::dayDate) ?: stringResource(R.string.no_date)
    return if (function.startMinute == null) date else date + ", " + format.time(function.startMinute)
}

/** Shown for the moment it takes to read the database. */
@Composable
fun LoadingScreen() {
    val text = stringResource(R.string.loading)
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        CircularProgressIndicator(Modifier.semantics { contentDescription = text })
    }
}
