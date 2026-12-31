package com.guesttally.app.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyGridItemSpanScope
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.guesttally.app.R
import com.guesttally.app.domain.EventFunction
import com.guesttally.app.domain.MAX_SEATS
import com.guesttally.app.domain.PlanDetails
import com.guesttally.app.domain.Reply
import com.guesttally.app.domain.SeatingTable
import com.guesttally.app.domain.Unseated
import com.guesttally.app.ui.components.CancelAndConfirm
import com.guesttally.app.ui.components.Chip
import com.guesttally.app.ui.components.Empty
import com.guesttally.app.ui.components.Muted
import com.guesttally.app.ui.components.Note
import com.guesttally.app.ui.components.SectionTitle
import com.guesttally.app.ui.components.Sheet
import com.guesttally.app.ui.components.Stepper
import com.guesttally.app.ui.components.TableArt
import com.guesttally.app.ui.components.label
import com.guesttally.app.ui.components.rememberFormatter
import com.guesttally.app.ui.theme.ColorPair
import com.guesttally.app.ui.theme.extraColors

class SeatingActions(
    val onFunction: (Long) -> Unit,
    val onGuests: () -> Unit,
    val onSettings: () -> Unit,
    val onAddTables: (functionId: Long, count: Int, seats: Int) -> Unit,
    val onSeats: (tableId: Long, change: Int) -> Unit,
    val onDeleteTable: (Long) -> Unit,
    val onUnseat: (tableId: Long, householdId: Long) -> Unit,
    val onPlace: (table: SeatingTable, householdId: Long, people: Int, over: Int) -> Unit,
)

@Composable
fun SeatingScreen(details: PlanDetails, chosen: Long?, actions: SeatingActions, tabs: TabFrame) {
    val function = details.functions.find { it.id == chosen }
        ?: details.functions.find { details.tablesFor(it.id).isNotEmpty() }
        ?: details.functions.first()
    var openTable by rememberSaveable { mutableLongStateOf(0L) }
    var placing by rememberSaveable { mutableLongStateOf(0L) }
    var adding by rememberSaveable { mutableStateOf(false) }
    val tables = remember(details.tables, function.id) { details.tablesFor(function.id) }
    val unseated = remember(details, function.id) { details.unseated(function.id) }

    tabs.Show(onSettings = actions.onSettings) { padding ->
        val whole: LazyGridItemSpanScope.() -> GridItemSpan = { GridItemSpan(maxLineSpan) }
        LazyVerticalGrid(
            GridCells.Adaptive(150.dp), Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 24.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            item("functions", whole) {
                Row(Modifier.horizontalScroll(rememberScrollState()), Arrangement.spacedBy(8.dp)) {
                    details.functions.forEach { Chip(it.name, it.id == function.id) { actions.onFunction(it.id) } }
                }
            }
            if (details.headcount(function.id).possible == 0) {
                item("empty", whole) {
                    Empty(R.string.nobody_to_seat, R.string.nobody_to_seat_text) {
                        FilledTonalButton(actions.onGuests, Modifier.heightIn(min = 48.dp)) { Text(stringResource(R.string.go_to_guests)) }
                    }
                }
                return@LazyVerticalGrid
            }
            item("summary", whole) { Summary(unseated.sumOf { it.people }) }
            items(tables, { it.id }) { TableCard(it, details.peopleAt(it.id)) { openTable = it.id } }
            item("add") {
                Surface(
                    { adding = true }, Modifier.heightIn(min = 170.dp), shape = RoundedCornerShape(20.dp),
                    border = BorderStroke(1.5.dp, MaterialTheme.colorScheme.outlineVariant), contentColor = MaterialTheme.colorScheme.primary,
                ) {
                    Column(Modifier.padding(12.dp), Arrangement.Center, Alignment.CenterHorizontally) {
                        Icon(painterResource(R.drawable.ic_add), null)
                        Text(stringResource(R.string.add_table), style = MaterialTheme.typography.titleMedium, textAlign = TextAlign.Center)
                    }
                }
            }
            if (unseated.isNotEmpty()) {
                item("title", whole) { SectionTitle(stringResource(R.string.not_seated)) }
                items(unseated, { "h" + it.household.id }, { GridItemSpan(maxLineSpan) }) { UnseatedRow(it, function) { placing = it.household.id } }
            }
        }
    }

    tables.find { it.id == openTable }?.let { table -> TableSheet(details, table, actions) { openTable = 0 } }
    unseated.find { it.household.id == placing && !adding }?.let { guest ->
        PlaceSheet(details, tables, guest, { adding = true }, { placing = 0 }) { table, people ->
            placing = 0
            actions.onPlace(table, guest.household.id, people, details.peopleAt(table.id) + people - table.seats)
        }
    }
    if (adding) {
        AddTablesSheet({ adding = false }) { count, seats ->
            adding = false
            actions.onAddTables(function.id, count, seats)
        }
    }
}

@Composable
private fun Summary(people: Int) {
    if (people == 0) {
        val c = MaterialTheme.colorScheme
        Note(stringResource(R.string.everyone_seated), ColorPair(c.tertiaryContainer, c.onTertiaryContainer), R.drawable.ic_check)
    } else {
        Note(pluralStringResource(R.plurals.need_table, people, rememberFormatter().number(people)), extraColors.turmeric, R.drawable.ic_warn)
    }
}

@Composable
private fun TableCard(table: SeatingTable, people: Int, onClick: () -> Unit) {
    val format = rememberFormatter()
    Surface(
        onClick, Modifier.semantics(mergeDescendants = true) { }, shape = RoundedCornerShape(20.dp),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Column(Modifier.fillMaxWidth().padding(12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Box(Modifier.clearAndSetSemantics { }, contentAlignment = Alignment.Center) {
                TableArt(people, table.seats)
                val c = MaterialTheme.colorScheme
                Text(
                    format.number(people), style = MaterialTheme.typography.titleLarge,
                    color = if (people == 0) c.onSurface else if (people > table.seats) c.onError else c.onPrimary,
                )
            }
            Text(stringResource(R.string.table_n, format.number(table.number)), style = MaterialTheme.typography.titleMedium)
            val over = people - table.seats
            Text(
                if (over > 0) stringResource(R.string.over_limit, format.number(over))
                else stringResource(R.string.seats_taken, format.number(people), format.number(table.seats)),
                color = if (over > 0) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant,
                style = MaterialTheme.typography.bodyMedium, textAlign = TextAlign.Center,
            )
        }
    }
}

@Composable
private fun UnseatedRow(guest: Unseated, function: EventFunction, onPlace: () -> Unit) {
    val reply = guest.household.invitation(function.id)?.reply
    val label = stringResource(R.string.place_who, guest.household.name)
    Column {
        Row(Modifier.padding(bottom = 10.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(guest.household.name, style = MaterialTheme.typography.titleMedium)
                val people = peopleText(guest.people)
                Muted(
                    if (reply == null || reply == Reply.COMING) people
                    else stringResource(R.string.size_both, people, stringResource(reply.label).replaceFirstChar { it.lowercase() }),
                )
            }
            FilledTonalButton(onPlace, Modifier.heightIn(min = 48.dp).label(label)) { Text(stringResource(R.string.place)) }
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
    }
}

@Composable
private fun TableSheet(details: PlanDetails, table: SeatingTable, actions: SeatingActions, onClose: () -> Unit) {
    val names = remember(details.households) { details.households.associate { it.id to it.name } }
    Sheet(
        stringResource(R.string.table_n, rememberFormatter().number(table.number)), onClose,
        actions = {
            TextButton({ onClose(); actions.onDeleteTable(table.id) }, Modifier.heightIn(min = 48.dp)) {
                Text(stringResource(R.string.delete_table), color = MaterialTheme.colorScheme.error)
            }
            Button(onClose, Modifier.heightIn(min = 48.dp)) { Text(stringResource(R.string.done)) }
        },
    ) {
        Stepper(stringResource(R.string.seats), table.seats, range = 1..MAX_SEATS) { actions.onSeats(table.id, it) }
        val here = details.seatingsAt(table.id)
        if (here.isEmpty()) Muted(stringResource(R.string.table_empty))
        here.forEach { seating ->
            val name = names[seating.householdId].orEmpty()
            val label = stringResource(R.string.remove_who, name)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f).padding(vertical = 8.dp)) {
                    Text(name, style = MaterialTheme.typography.titleMedium)
                    Muted(peopleText(seating.people))
                }
                TextButton({ actions.onUnseat(table.id, seating.householdId) }, Modifier.heightIn(min = 48.dp).label(label)) {
                    Text(stringResource(R.string.remove))
                }
            }
        }
    }
}

@Composable
private fun PlaceSheet(
    details: PlanDetails, tables: List<SeatingTable>, guest: Unseated, onAddTable: () -> Unit, onClose: () -> Unit, onPlace: (SeatingTable, Int) -> Unit,
) {
    val format = rememberFormatter()
    var people by rememberSaveable(guest.people) { mutableIntStateOf(guest.people) }
    Sheet(
        guest.household.name, onClose,
        actions = {
            TextButton(onClose, Modifier.heightIn(min = 48.dp)) { Text(stringResource(R.string.cancel)) }
            if (tables.isEmpty()) Button(onAddTable, Modifier.heightIn(min = 48.dp)) { Text(stringResource(R.string.add_table)) }
        },
    ) {
        Stepper(stringResource(R.string.people_to_place), people, range = 1..guest.people) { people += it }
        SectionTitle(stringResource(R.string.choose_table))
        if (tables.isEmpty()) Muted(stringResource(R.string.add_table_first))
        tables.forEach { table ->
            val free = table.seats - details.peopleAt(table.id)
            Column(Modifier.fillMaxWidth().clickable(role = Role.Button) { onPlace(table, people) }) {
                Row(Modifier.heightIn(min = 56.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(stringResource(R.string.table_n, format.number(table.number)), Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
                    Muted(if (free > 0) stringResource(R.string.seats_free, format.number(free)) else stringResource(R.string.full))
                }
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            }
        }
    }
}

@Composable
private fun AddTablesSheet(onClose: () -> Unit, onAdd: (Int, Int) -> Unit) {
    var count by rememberSaveable { mutableIntStateOf(1) }
    var seats by rememberSaveable { mutableIntStateOf(10) }
    Sheet(stringResource(R.string.add_tables), onClose, actions = { CancelAndConfirm(stringResource(R.string.add), onClose) { onAdd(count, seats) } }) {
        Stepper(stringResource(R.string.how_many_tables), count, range = 1..50) { count += it }
        Stepper(stringResource(R.string.seats_each), seats, range = 1..MAX_SEATS) { seats += it }
    }
}
