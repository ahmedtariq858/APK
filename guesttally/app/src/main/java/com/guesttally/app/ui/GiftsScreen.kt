package com.guesttally.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import com.guesttally.app.R
import com.guesttally.app.domain.Gift
import com.guesttally.app.domain.GuestFilter
import com.guesttally.app.domain.Numbers
import com.guesttally.app.domain.PlanDetails
import com.guesttally.app.ui.components.BackArrow
import com.guesttally.app.ui.components.CancelAndConfirm
import com.guesttally.app.ui.components.Chip
import com.guesttally.app.ui.components.ConfirmDialog
import com.guesttally.app.ui.components.Empty
import com.guesttally.app.ui.components.IconAction
import com.guesttally.app.ui.components.MoneyInput
import com.guesttally.app.ui.components.Muted
import com.guesttally.app.ui.components.SectionTitle
import com.guesttally.app.ui.components.Sheet
import com.guesttally.app.ui.components.TextInput
import com.guesttally.app.ui.components.readableWidth
import com.guesttally.app.ui.components.rememberFormatter

@Composable
fun GiftsScreen(
    details: PlanDetails, onBack: () -> Unit, onThank: (Gift) -> Unit, onSave: (Gift) -> Unit, onDelete: (Long) -> Unit, snackbar: @Composable () -> Unit,
) {
    val format = rememberFormatter()
    // 0 adds a gift, any other number edits that gift, and null shows no sheet.
    var editing by rememberSaveable { mutableStateOf<Long?>(null) }
    var deleting by rememberSaveable { mutableLongStateOf(0L) }
    val any = details.gifts.isNotEmpty()
    Scaffold(
        topBar = { TopAppBar({ Text(stringResource(R.string.gifts)) }, navigationIcon = { BackArrow(onBack) }) },
        floatingActionButton = {
            if (any) {
                ExtendedFloatingActionButton(
                    { editing = 0 }, containerColor = MaterialTheme.colorScheme.primary, contentColor = MaterialTheme.colorScheme.onPrimary,
                ) {
                    Icon(painterResource(R.drawable.ic_add), null, Modifier.padding(end = 10.dp))
                    Text(stringResource(R.string.add_gift))
                }
            }
        },
        snackbarHost = snackbar,
    ) { padding ->
        if (!any) {
            Empty(R.string.no_gifts, R.string.no_gifts_text, Modifier.padding(padding)) {
                Button({ editing = 0 }, Modifier.heightIn(min = 48.dp)) { Text(stringResource(R.string.add_first_gift)) }
            }
            return@Scaffold
        }
        val (thanked, waiting) = remember(details.gifts) { details.gifts.partition { it.thanked } }
        val names = remember(details.households) { details.households.associate { it.id to it.name } }
        LazyColumn(
            Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 96.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            item("count") { Muted(stringResource(R.string.gifts_thanked, format.number(thanked.size), format.number(details.gifts.size)), Modifier.readableWidth()) }
            fun section(title: Int, gifts: List<Gift>) {
                if (gifts.isEmpty()) return
                item(title) { SectionTitle(stringResource(title), Modifier.readableWidth()) }
                items(gifts, { "g" + it.id }) {
                    GiftRow(it, names[it.householdId] ?: it.giver, details.plan.currency, { onThank(it) }, Modifier.readableWidth()) { editing = it.id }
                }
            }
            section(R.string.to_thank, waiting)
            section(R.string.thanked_title, thanked)
        }
    }
    editing?.let { id ->
        val gift = details.gifts.find { it.id == id }
        if (id == 0L || gift != null) {
            GiftSheet(gift, details, { editing = null }, { deleting = id; editing = null }) { onSave(it); editing = null }
        }
    }
    if (deleting != 0L) {
        ConfirmDialog(
            stringResource(R.string.delete_gift_title), stringResource(R.string.delete_task_text), stringResource(R.string.delete),
            { onDelete(deleting); deleting = 0 }, { deleting = 0 },
        )
    }
}

/** Tapping the row marks the giver as thanked. */
@Composable
private fun GiftRow(gift: Gift, giver: String, currency: String, onThank: () -> Unit, modifier: Modifier, onEdit: () -> Unit) {
    Column(modifier) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Row(
                Modifier.weight(1f).heightIn(min = 60.dp).toggleable(gift.thanked, role = Role.Checkbox) { onThank() }.padding(vertical = 8.dp),
                Arrangement.spacedBy(14.dp), Alignment.CenterVertically,
            ) {
                Checkbox(gift.thanked, null)
                Column {
                    Text(giver, style = MaterialTheme.typography.titleMedium)
                    val state = stringResource(if (gift.thanked) R.string.thanked else R.string.not_thanked)
                    Muted(stringResource(R.string.size_both, giftText(gift, currency), state))
                }
            }
            IconAction(R.drawable.ic_edit, stringResource(R.string.edit_task_named, giver), onClick = onEdit)
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
    }
}

/** What it is, how much, or both. */
@Composable
fun giftText(gift: Gift, currency: String): String {
    val format = rememberFormatter()
    return listOfNotNull(gift.what.ifEmpty { null }, gift.amountMinor?.let { format.money(it, currency) }).joinToString(", ")
}

@Composable
private fun GiftSheet(gift: Gift?, details: PlanDetails, onClose: () -> Unit, onDelete: () -> Unit, onSave: (Gift) -> Unit) {
    val format = rememberFormatter()
    var giver by rememberSaveable { mutableStateOf(gift?.let(details::giverOf).orEmpty()) }
    var household by rememberSaveable { mutableStateOf(gift?.householdId) }
    var what by rememberSaveable { mutableStateOf(gift?.what.orEmpty()) }
    var amount by rememberSaveable { mutableStateOf(format.input(gift?.amountMinor)) }
    var checked by rememberSaveable { mutableStateOf(false) }
    val minor = Numbers.parseMoney(amount)
    val badAmount = amount.isNotBlank() && minor == null
    val nothing = what.isBlank() && amount.isBlank()
    Sheet(
        stringResource(if (gift == null) R.string.add_gift else R.string.edit_gift), onClose,
        actions = {
            if (gift != null) {
                TextButton(onDelete, Modifier.heightIn(min = 48.dp)) { Text(stringResource(R.string.delete), color = MaterialTheme.colorScheme.error) }
            }
            CancelAndConfirm(stringResource(R.string.save), onClose) {
                if (giver.isBlank() || nothing || badAmount) checked = true
                else onSave(Gift(gift?.id ?: 0, household, giver.trim(), what.trim(), minor, gift?.thanked ?: false))
            }
        },
    ) {
        TextInput(
            giver, stringResource(R.string.gift_from), { giver = it; household = null },
            error = if (checked && giver.isBlank()) stringResource(R.string.enter_name) else null,
        )
        // Choosing a family links the gift to it, so a later change of name shows here too.
        val matches = remember(giver, household) {
            if (giver.isBlank() || household != null) emptyList() else GuestFilter(giver).apply(details.households).take(3)
        }
        if (matches.isNotEmpty()) {
            Muted(stringResource(R.string.from_guest_list), Modifier.padding(top = 8.dp))
            matches.forEach { h -> Chip(h.name, false) { giver = h.name; household = h.id } }
        }
        TextInput(
            what, stringResource(R.string.what_gift), { what = it },
            error = if (checked && nothing) stringResource(R.string.gift_or_amount) else null,
        )
        MoneyInput(
            amount, stringResource(R.string.gift_amount, Numbers.symbol(details.plan.currency).trim()),
            if (checked && badAmount) stringResource(R.string.bad_amount) else null,
        ) { amount = it }
    }
}
