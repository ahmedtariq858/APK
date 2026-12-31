package com.guesttally.app.ui

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.guesttally.app.R
import com.guesttally.app.domain.EventFunction
import com.guesttally.app.domain.Group
import com.guesttally.app.domain.GuestFilter
import com.guesttally.app.domain.Household
import com.guesttally.app.domain.Invitation
import com.guesttally.app.domain.MAX_PEOPLE
import com.guesttally.app.domain.PlanDetails
import com.guesttally.app.domain.PlanType
import com.guesttally.app.domain.Problem
import com.guesttally.app.domain.Reply
import com.guesttally.app.domain.Side
import com.guesttally.app.ui.components.CheckRow
import com.guesttally.app.ui.components.Chip
import com.guesttally.app.ui.components.ChoiceChips
import com.guesttally.app.ui.components.ConfirmDialog
import com.guesttally.app.ui.components.Empty
import com.guesttally.app.ui.components.ErrorText
import com.guesttally.app.ui.components.FormScreen
import com.guesttally.app.ui.components.IconAction
import com.guesttally.app.ui.components.Muted
import com.guesttally.app.ui.components.Panel
import com.guesttally.app.ui.components.PlainScreen
import com.guesttally.app.ui.components.SectionTitle
import com.guesttally.app.ui.components.Sheet
import com.guesttally.app.ui.components.Stepper
import com.guesttally.app.ui.components.TextInput
import com.guesttally.app.ui.components.WideButton
import com.guesttally.app.ui.components.icon
import com.guesttally.app.ui.components.label
import com.guesttally.app.ui.components.readableWidth
import com.guesttally.app.ui.components.rememberFormatter
import com.guesttally.app.ui.theme.functionColors

@Composable
fun peopleText(count: Int) = pluralStringResource(R.plurals.people, count, rememberFormatter().number(count))

@Composable
fun sizeText(adults: Int, children: Int): String {
    val format = rememberFormatter()
    val first = pluralStringResource(R.plurals.adults, adults, format.number(adults))
    if (children == 0) return first
    val second = pluralStringResource(R.plurals.children_count, children, format.number(children))
    return if (adults == 0) second else stringResource(R.string.size_both, first, second)
}

@Composable
fun GuestsScreen(
    details: PlanDetails,
    filter: GuestFilter,
    onFilter: (GuestFilter) -> Unit,
    onAdd: () -> Unit,
    onOpen: (Long) -> Unit,
    onSettings: () -> Unit,
    tabs: TabFrame,
) {
    val format = rememberFormatter()
    var sheet by rememberSaveable { mutableStateOf("") }
    val any = details.households.isNotEmpty()
    // The chosen function may have been deleted since.
    val active = if (details.functions.any { it.id == filter.functionId }) filter else filter.copy(functionId = null)
    tabs.Show(onSettings = onSettings, add = if (any) R.string.add_guests else null, onAdd = onAdd) { padding ->
        if (!any) {
            Empty(R.string.no_guests, R.string.no_guests_text, Modifier.padding(padding)) {
                Button(onAdd, Modifier.heightIn(min = 48.dp)) { Text(stringResource(R.string.add_first_guests)) }
            }
            return@Show
        }
        val found = remember(details.households, active) { active.apply(details.households) }
        val people = remember(found) { active.people(found) }
        val functions = remember(details.functions) { details.functions.associateBy { it.id } }
        LazyColumn(
            Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 96.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            item("search") {
                Column(Modifier.readableWidth()) {
                    OutlinedTextField(
                        filter.query, { onFilter(filter.copy(query = it.take(100))) }, Modifier.fillMaxWidth(),
                        placeholder = { Text(stringResource(R.string.search_guests)) },
                        leadingIcon = { Icon(painterResource(R.drawable.ic_search), null) },
                        trailingIcon = if (filter.query.isEmpty()) null else ({
                            val label = stringResource(R.string.clear_field, stringResource(R.string.search_guests))
                            IconAction(R.drawable.ic_close, label) { onFilter(filter.copy(query = "")) }
                        }),
                        singleLine = true, shape = RoundedCornerShape(16.dp),
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                    )
                    Row(Modifier.horizontalScroll(rememberScrollState()).padding(top = 6.dp), Arrangement.spacedBy(8.dp)) {
                        Chip(stringResource(R.string.all), active.functionId == null) { onFilter(filter.copy(functionId = null)) }
                        details.functions.forEach { f ->
                            Chip(f.name, active.functionId == f.id) { onFilter(filter.copy(functionId = f.id)) }
                        }
                    }
                    Row(Modifier.horizontalScroll(rememberScrollState()).padding(top = 4.dp), Arrangement.spacedBy(8.dp)) {
                        Chip(stringResource(filter.reply?.label ?: R.string.any_reply), filter.reply != null) { sheet = "reply" }
                        Chip(stringResource(filter.group?.label ?: R.string.any_group), filter.group != null) { sheet = "group" }
                    }
                    if (found.isNotEmpty()) {
                        Muted(
                            stringResource(
                                R.string.size_both, peopleText(people),
                                pluralStringResource(R.plurals.households, found.size, format.number(found.size)),
                            ),
                            Modifier.padding(vertical = 4.dp),
                        )
                    }
                }
            }
            if (found.isEmpty()) {
                item("none") {
                    Empty(R.string.no_matches, R.string.no_matches_text) {
                        FilledTonalButton({ onFilter(GuestFilter()) }) { Text(stringResource(R.string.clear_filters)) }
                    }
                }
            }
            items(found, { it.id }) { HouseholdRow(it, functions, active.functionId, Modifier.readableWidth()) { onOpen(it.id) } }
        }
    }
    when (sheet) {
        "reply" -> FilterSheet(R.string.show_replies, R.string.any_reply, Reply.entries, filter.reply, { it.label }, { sheet = "" }) { onFilter(filter.copy(reply = it)) }
        "group" -> FilterSheet(R.string.show_group, R.string.any_group, Group.entries, filter.group, { it.label }, { sheet = "" }) { onFilter(filter.copy(group = it)) }
    }
}

@Composable
private fun <T> FilterSheet(title: Int, any: Int, options: List<T>, selected: T?, label: (T) -> Int, onClose: () -> Unit, onSelect: (T?) -> Unit) {
    Sheet(stringResource(title), onClose) {
        OptionRow(stringResource(any), selected == null) { onSelect(null); onClose() }
        options.forEach { OptionRow(stringResource(label(it)), it == selected) { onSelect(it); onClose() } }
    }
}

@Composable
private fun HouseholdRow(household: Household, functions: Map<Long, EventFunction>, only: Long?, modifier: Modifier, onClick: () -> Unit) {
    Column(modifier.clickable(role = Role.Button, onClick = onClick)) {
        Row(Modifier.padding(vertical = 12.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(household.name, style = MaterialTheme.typography.titleMedium)
                Muted(sizeText(household.adults, household.children))
                FlowRow(Modifier.padding(top = 4.dp), Arrangement.spacedBy(6.dp), Arrangement.spacedBy(6.dp)) {
                    household.invitations.sortedBy { functions[it.functionId]?.position }.forEach { invitation ->
                        val function = functions[invitation.functionId]
                        if (function != null && (only == null || only == function.id)) ReplyTag(function, invitation)
                    }
                }
            }
            Icon(painterResource(R.drawable.ic_next), null)
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
    }
}

@Composable
private fun ReplyTag(function: EventFunction, invitation: Invitation) {
    val colors = functionColors(function.position)
    val reply = if (invitation.reply == Reply.COMING) {
        stringResource(R.string.coming_count, rememberFormatter().number(invitation.expected))
    } else {
        stringResource(invitation.reply.label).replaceFirstChar { it.lowercase() }
    }
    Surface(shape = RoundedCornerShape(8.dp), color = colors.container, contentColor = colors.content) {
        Row(Modifier.padding(8.dp, 3.dp), Arrangement.spacedBy(5.dp), Alignment.CenterVertically) {
            Icon(painterResource(invitation.reply.icon), null, Modifier.size(15.dp))
            Text(stringResource(R.string.tag_reply, function.name, reply), style = MaterialTheme.typography.labelMedium)
        }
    }
}

class HouseholdActions(
    val onBack: () -> Unit,
    val onEdit: () -> Unit,
    val onDelete: () -> Unit,
    val onReply: (Long, Reply) -> Unit,
    val onComing: (Long, Int, Int) -> Unit,
    val onNoApp: () -> Unit,
)

@Composable
fun HouseholdScreen(details: PlanDetails, household: Household, actions: HouseholdActions, snackbar: @Composable () -> Unit) {
    val context = LocalContext.current
    var deleting by rememberSaveable { mutableStateOf(false) }
    PlainScreen(
        household.name, actions.onBack, snackbar = snackbar,
        actions = {
            IconAction(R.drawable.ic_edit, stringResource(R.string.edit), onClick = actions.onEdit)
            IconAction(R.drawable.ic_delete, stringResource(R.string.delete)) { deleting = true }
        },
    ) {
        Text(sizeText(household.adults, household.children), style = MaterialTheme.typography.bodyLarge)
        val group = stringResource(household.group.label)
        Muted(if (details.plan.type == PlanType.WEDDING) stringResource(R.string.size_both, group, stringResource(household.side.label)) else group)
        if (household.phone.isNotEmpty()) {
            FilledTonalButton(
                {
                    // Opens the dialler with the number filled in. The user decides whether to call.
                    try {
                        context.startActivity(Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", household.phone, null)))
                    } catch (_: ActivityNotFoundException) {
                        actions.onNoApp()
                    }
                },
                Modifier.padding(top = 8.dp).heightIn(min = 48.dp),
            ) {
                Icon(painterResource(R.drawable.ic_call), null, Modifier.padding(end = 8.dp))
                Text(stringResource(R.string.call_number, household.phone))
            }
        }
        if (household.notes.isNotEmpty()) Text(household.notes, Modifier.padding(top = 10.dp), style = MaterialTheme.typography.bodyLarge)
        SectionTitle(stringResource(R.string.replies))
        val invited = details.functions.mapNotNull { f -> household.invitation(f.id)?.let { f to it } }
        if (invited.isEmpty()) Muted(stringResource(R.string.no_invitations))
        invited.forEach { (function, invitation) -> ReplyCard(details, household, function, invitation, actions) }
        val gifts = details.gifts.filter { it.householdId == household.id }
        if (gifts.isNotEmpty()) {
            SectionTitle(stringResource(R.string.gifts))
            gifts.forEach { gift ->
                val state = stringResource(if (gift.thanked) R.string.thanked else R.string.not_thanked)
                Text(stringResource(R.string.size_both, giftText(gift, details.plan.currency), state), Modifier.padding(vertical = 4.dp), style = MaterialTheme.typography.bodyLarge)
            }
        }
    }
    if (deleting) {
        ConfirmDialog(
            stringResource(R.string.delete_guests_title), stringResource(R.string.delete_guests_text), stringResource(R.string.delete),
            { deleting = false; actions.onDelete() }, { deleting = false },
        )
    }
}

@Composable
private fun ReplyCard(details: PlanDetails, household: Household, function: EventFunction, invitation: Invitation, actions: HouseholdActions) {
    val format = rememberFormatter()
    val numbers = remember(details.tables) { details.tables.associate { it.id to it.number } }
    Panel(functionColors(function.position), Modifier.padding(bottom = 10.dp)) {
        Text(function.name, style = MaterialTheme.typography.titleLarge)
        Text(stringResource(invitation.reply.label), style = MaterialTheme.typography.bodyMedium)
        FlowRow(Modifier.padding(top = 6.dp), Arrangement.spacedBy(8.dp), Arrangement.spacedBy(4.dp)) {
            for ((reply, text) in listOf(
                Reply.INVITED to R.string.invited, Reply.COMING to R.string.reply_coming, Reply.DECLINED to R.string.reply_declined,
            )) {
                Chip(stringResource(text), invitation.reply == reply) {
                    // A second tap on Invited takes it back, for when it was tapped by mistake.
                    actions.onReply(function.id, if (reply == Reply.INVITED && invitation.reply == reply) Reply.NOT_SENT else reply)
                }
            }
        }
        if (invitation.reply == Reply.COMING) {
            Stepper(stringResource(R.string.adults_coming), invitation.comingAdults, range = 0..MAX_PEOPLE) { actions.onComing(function.id, it, 0) }
            Stepper(stringResource(R.string.children_coming), invitation.comingChildren, range = 0..MAX_PEOPLE) { actions.onComing(function.id, 0, it) }
        }
        if (invitation.reply != Reply.DECLINED) {
            val tables = details.seatingsOf(household.id, function.id).mapNotNull { numbers[it.tableId] }.sorted()
            Text(
                if (tables.isEmpty()) stringResource(R.string.no_table)
                else stringResource(R.string.at_table, tables.joinToString { format.number(it) }),
                Modifier.padding(top = 4.dp), style = MaterialTheme.typography.bodyMedium,
            )
        }
    }
}

@Composable
fun HouseholdFormScreen(vm: HouseholdFormViewModel, details: PlanDetails, onClose: () -> Unit, onSaved: (Boolean) -> Unit, snackbar: @Composable () -> Unit) {
    val d = vm.draft ?: return LoadingScreen()
    val isNew = d.id == 0L
    FormScreen(
        stringResource(if (isNew) R.string.add_guests else R.string.edit_guests), vm.dirty, onClose, snackbar = snackbar,
        bottom = {
            WideButton(stringResource(R.string.save), !vm.saving) { vm.save(another = false) { onSaved(false) } }
            if (isNew) {
                TextButton({ vm.save(another = true) { onSaved(true) } }, Modifier.heightIn(min = 48.dp), enabled = !vm.saving) {
                    Text(stringResource(R.string.save_another))
                }
            }
        },
    ) {
        TextInput(
            d.name, stringResource(R.string.family_or_person), { v -> vm.edit { it?.copy(name = v) } },
            error = if (Problem.NO_NAME in vm.problems) stringResource(R.string.enter_name) else null,
        )
        Stepper(stringResource(R.string.adults), d.adults, Modifier.padding(top = 8.dp), 0..MAX_PEOPLE - d.children) { c -> vm.edit { it?.copy(adults = it.adults + c) } }
        Stepper(stringResource(R.string.children), d.children, range = 0..MAX_PEOPLE - d.adults) { c -> vm.edit { it?.copy(children = it.children + c) } }
        ErrorText(if (Problem.NO_PEOPLE in vm.problems) stringResource(R.string.need_person) else null)
        SectionTitle(stringResource(R.string.invite_to))
        details.functions.forEach { f ->
            CheckRow(f.name, f.id in d.invitedTo) { on ->
                vm.edit { it?.copy(invitedTo = if (on) it.invitedTo + f.id else it.invitedTo - f.id) }
            }
        }
        SectionTitle(stringResource(R.string.group))
        ChoiceChips(Group.entries, d.group, { stringResource(it.label) }) { v -> vm.edit { it?.copy(group = v) } }
        if (details.plan.type == PlanType.WEDDING) {
            SectionTitle(stringResource(R.string.side))
            ChoiceChips(Side.entries, d.side, { stringResource(it.label) }) { v -> vm.edit { it?.copy(side = v) } }
        }
        TextInput(
            d.phone, stringResource(R.string.phone_optional), { v -> vm.edit { it?.copy(phone = v) } }, Modifier.padding(top = 8.dp),
            maxLength = 30, keyboard = KeyboardType.Phone,
        )
        TextInput(d.notes, stringResource(R.string.notes_optional), { v -> vm.edit { it?.copy(notes = v) } }, maxLength = 500, singleLine = false)
    }
    if (vm.askAboutSize != null) {
        ConfirmDialog(
            stringResource(R.string.size_title), stringResource(R.string.size_text), stringResource(R.string.update), danger = false,
            onConfirm = { vm.answerSize(true) { onSaved(false) } },
            onDismiss = { vm.answerSize(false) { onSaved(false) } },
            dismiss = stringResource(R.string.keep_old),
        )
    }
    SaveFailedDialog(vm.saveFailed) { vm.saveFailed = false }
}
