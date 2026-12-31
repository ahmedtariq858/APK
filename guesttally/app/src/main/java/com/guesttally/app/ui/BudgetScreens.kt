package com.guesttally.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.guesttally.app.R
import com.guesttally.app.domain.Cost
import com.guesttally.app.domain.CostCategory
import com.guesttally.app.domain.Numbers
import com.guesttally.app.domain.PlanDetails
import com.guesttally.app.domain.Problem
import com.guesttally.app.ui.components.CancelAndConfirm
import com.guesttally.app.ui.components.ChoiceChips
import com.guesttally.app.ui.components.ConfirmDialog
import com.guesttally.app.ui.components.DateField
import com.guesttally.app.ui.components.Empty
import com.guesttally.app.ui.components.FormScreen
import com.guesttally.app.ui.components.IconAction
import com.guesttally.app.ui.components.LinkRow
import com.guesttally.app.ui.components.Meter
import com.guesttally.app.ui.components.MoneyInput
import com.guesttally.app.ui.components.Muted
import com.guesttally.app.ui.components.Note
import com.guesttally.app.ui.components.Panel
import com.guesttally.app.ui.components.PlainScreen
import com.guesttally.app.ui.components.SectionTitle
import com.guesttally.app.ui.components.Sheet
import com.guesttally.app.ui.components.TextInput
import com.guesttally.app.ui.components.WideButton
import com.guesttally.app.ui.components.label
import com.guesttally.app.ui.components.readableWidth
import com.guesttally.app.ui.components.rememberFormatter
import com.guesttally.app.ui.theme.ColorPair
import com.guesttally.app.ui.theme.extraColors
import java.time.LocalDate

@Composable
private fun errorColors() = with(MaterialTheme.colorScheme) { ColorPair(errorContainer, onErrorContainer) }

/** The currency sign for a field label, without the space some currencies need. */
private fun sign(currency: String) = Numbers.symbol(currency).trim()

@Composable
fun BudgetScreen(
    details: PlanDetails, today: LocalDate, onBudget: (Long?) -> Unit, onAdd: () -> Unit, onOpen: (Long) -> Unit, onSettings: () -> Unit, tabs: TabFrame,
) {
    val format = rememberFormatter()
    val currency = details.plan.currency
    var editing by rememberSaveable { mutableStateOf(false) }
    val any = details.costs.isNotEmpty()
    tabs.Show(onSettings = onSettings, add = if (any) R.string.add_cost else null, onAdd = onAdd) { padding ->
        val groups = remember(details.costs) { details.costs.groupBy { it.category }.toSortedMap() }
        LazyColumn(
            Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 96.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            item("totals") {
                Column(Modifier.readableWidth()) {
                    Totals(details)
                    val over = details.totalExpected - (details.plan.budgetMinor ?: Long.MAX_VALUE)
                    if (over > 0) {
                        Note(stringResource(R.string.over_budget, format.money(over, currency)), errorColors(), R.drawable.ic_warn, Modifier.padding(top = 10.dp))
                    }
                    TextButton({ editing = true }, Modifier.heightIn(min = 48.dp)) { Text(stringResource(R.string.change_budget)) }
                    if (!any) {
                        Empty(R.string.no_costs, R.string.no_costs_text) {
                            Button(onAdd, Modifier.heightIn(min = 48.dp)) { Text(stringResource(R.string.add_first_cost)) }
                        }
                    }
                }
            }
            groups.forEach { (category, costs) ->
                item(category.name) { SectionTitle(stringResource(category.label), Modifier.readableWidth()) }
                items(costs, { it.id }) { CostRow(it, currency, today, Modifier.readableWidth()) { onOpen(it.id) } }
            }
        }
    }
    if (editing) {
        AmountSheet(
            stringResource(R.string.total_budget), currency, format.input(details.plan.budgetMinor), stringResource(R.string.budget_hint), { editing = false },
        ) { onBudget(it); editing = false }
    }
}

@Composable
private fun Totals(details: PlanDetails) {
    val format = rememberFormatter()
    val currency = details.plan.currency
    Panel(ColorPair(extraColors.hero, Color.White)) {
        Text(stringResource(R.string.still_to_pay), style = MaterialTheme.typography.bodyLarge)
        Text(format.money(details.totalOwed, currency), style = MaterialTheme.typography.displaySmall)
        Meter(if (details.totalExpected == 0L) 0f else details.totalPaid.toFloat() / details.totalExpected, Modifier.padding(vertical = 10.dp))
        FlowRow(Modifier.fillMaxWidth(), Arrangement.spacedBy(20.dp), Arrangement.spacedBy(6.dp)) {
            for ((label, amount) in listOf(
                R.string.paid to details.totalPaid, R.string.expected_cost to details.totalExpected, R.string.budget to details.plan.budgetMinor,
            )) {
                Column(Modifier.semantics(mergeDescendants = true) { }) {
                    Text(stringResource(label), style = MaterialTheme.typography.bodyMedium)
                    Text(amount?.let { format.money(it, currency) } ?: stringResource(R.string.not_set), style = MaterialTheme.typography.titleMedium)
                }
            }
        }
    }
}

@Composable
private fun CostRow(cost: Cost, currency: String, today: LocalDate, modifier: Modifier, onClick: () -> Unit) {
    val format = rememberFormatter()
    val late = cost.owed > 0 && cost.dueDate != null && cost.dueDate < today
    val left = format.money(cost.owed, currency)
    LinkRow(
        cost.name, onClick, modifier,
        subtitle = when {
            cost.owed == 0L -> stringResource(R.string.paid_in_full)
            cost.dueDate == null -> stringResource(R.string.left_to_pay, left)
            else -> stringResource(if (late) R.string.left_overdue else R.string.left_due, left, format.shortDate(cost.dueDate))
        },
        subtitleColor = if (late) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant,
        trailing = { Text(format.money(cost.expected, currency), style = MaterialTheme.typography.titleMedium) },
    )
}

/** Asks for one amount. [hint] being set means it may be left empty. */
@Composable
private fun AmountSheet(title: String, currency: String, start: String, hint: String?, onClose: () -> Unit, onSave: (Long?) -> Unit) {
    var text by rememberSaveable { mutableStateOf(start) }
    var wrong by rememberSaveable { mutableStateOf(false) }
    Sheet(
        title, onClose,
        actions = {
            CancelAndConfirm(stringResource(R.string.save), onClose) {
                val amount = Numbers.parseMoney(text)
                if (amount == null && text.isNotBlank()) wrong = true else onSave(amount)
            }
        },
    ) {
        MoneyInput(text, stringResource(R.string.amount_field, sign(currency)), if (wrong) stringResource(R.string.bad_amount) else null) { text = it; wrong = false }
        if (hint != null) Muted(hint, Modifier.padding(top = 4.dp))
    }
}

class CostActions(
    val onBack: () -> Unit,
    val onEdit: () -> Unit,
    val onDelete: () -> Unit,
    val onPay: (Long, LocalDate) -> Unit,
    val onDeletePayment: (Long) -> Unit,
)

@Composable
fun CostScreen(cost: Cost, currency: String, actions: CostActions, snackbar: @Composable () -> Unit) {
    val format = rememberFormatter()
    var deleting by rememberSaveable { mutableStateOf(false) }
    var deletingPayment by rememberSaveable { mutableLongStateOf(0L) }
    var paying by rememberSaveable { mutableStateOf(false) }
    PlainScreen(
        cost.name, actions.onBack, snackbar = snackbar,
        actions = {
            IconAction(R.drawable.ic_edit, stringResource(R.string.edit), onClick = actions.onEdit)
            IconAction(R.drawable.ic_delete, stringResource(R.string.delete)) { deleting = true }
        },
        bottom = { WideButton(stringResource(R.string.add_payment), icon = R.drawable.ic_add) { paying = true } },
    ) {
        Panel(ColorPair(extraColors.hero, Color.White)) {
            Text(stringResource(if (cost.owed > 0) R.string.still_to_pay else R.string.paid_in_full), style = MaterialTheme.typography.bodyLarge)
            Text(format.money(cost.owed, currency), style = MaterialTheme.typography.displaySmall)
            if (cost.dueDate != null) Text(stringResource(R.string.due_on, format.fullDate(cost.dueDate)), style = MaterialTheme.typography.bodyLarge)
        }
        if (cost.overpaid) Note(stringResource(R.string.overpaid), errorColors(), R.drawable.ic_warn, Modifier.padding(top = 10.dp))
        ValueRow(stringResource(R.string.category), stringResource(cost.category.label))
        ValueRow(stringResource(R.string.estimated), format.money(cost.estimatedMinor, currency))
        ValueRow(stringResource(R.string.actual), cost.actualMinor?.let { format.money(it, currency) } ?: stringResource(R.string.not_known))
        SectionTitle(stringResource(R.string.payments))
        if (cost.payments.isEmpty()) Muted(stringResource(R.string.no_payments))
        cost.payments.forEach { payment ->
            val amount = format.money(payment.amountMinor, currency)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f).padding(vertical = 8.dp)) {
                    Text(amount, style = MaterialTheme.typography.titleMedium)
                    Muted(format.fullDate(payment.paidOn))
                }
                IconAction(R.drawable.ic_delete, stringResource(R.string.delete_payment, amount)) { deletingPayment = payment.id }
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        }
    }
    if (paying) PaymentSheet(currency, { paying = false }) { amount, day -> paying = false; actions.onPay(amount, day) }
    if (deleting) {
        ConfirmDialog(
            stringResource(R.string.delete_cost_title), stringResource(R.string.delete_cost_text), stringResource(R.string.delete),
            { deleting = false; actions.onDelete() }, { deleting = false },
        )
    }
    if (deletingPayment != 0L) {
        ConfirmDialog(
            stringResource(R.string.delete_payment_title), stringResource(R.string.delete_payment_text), stringResource(R.string.delete),
            { actions.onDeletePayment(deletingPayment); deletingPayment = 0 }, { deletingPayment = 0 },
        )
    }
}

@Composable
private fun ValueRow(label: String, value: String) {
    FlowRow(
        Modifier.fillMaxWidth().heightIn(min = 52.dp).padding(vertical = 12.dp).semantics(mergeDescendants = true) { },
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(label, Modifier.padding(end = 12.dp), style = MaterialTheme.typography.bodyLarge)
        Text(value, style = MaterialTheme.typography.titleMedium)
    }
    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
}

@Composable
private fun PaymentSheet(currency: String, onClose: () -> Unit, onSave: (Long, LocalDate) -> Unit) {
    var text by rememberSaveable { mutableStateOf("") }
    var day by rememberSaveable { mutableLongStateOf(LocalDate.now().toEpochDay()) }
    var checked by rememberSaveable { mutableStateOf(false) }
    val amount = Numbers.parseMoney(text)
    val error = when {
        !checked -> null
        text.isBlank() -> R.string.enter_amount
        amount == null -> R.string.bad_amount
        amount == 0L -> R.string.amount_zero
        else -> null
    }
    Sheet(
        stringResource(R.string.add_payment), onClose,
        actions = {
            CancelAndConfirm(stringResource(R.string.save), onClose) {
                if (amount != null && amount > 0) onSave(amount, LocalDate.ofEpochDay(day)) else checked = true
            }
        },
    ) {
        MoneyInput(text, stringResource(R.string.amount_field, sign(currency)), error?.let { stringResource(it) }) { text = it; checked = false }
        DateField(day, stringResource(R.string.date_paid), { day = it ?: day }, required = true)
    }
}

@Composable
fun CostFormScreen(vm: CostFormViewModel, currency: String, onClose: () -> Unit, onSaved: () -> Unit) {
    val d = vm.draft ?: return LoadingScreen()
    FormScreen(
        stringResource(if (d.id == 0L) R.string.add_cost else R.string.edit_cost), vm.dirty, onClose,
        bottom = { WideButton(stringResource(R.string.save), !vm.saving) { vm.save(onSaved) } },
    ) {
        TextInput(
            d.name, stringResource(R.string.cost_for), { v -> vm.edit { it?.copy(name = v) } },
            error = if (Problem.NO_NAME in vm.problems) stringResource(R.string.enter_name) else null,
        )
        MoneyInput(
            d.estimated, stringResource(R.string.estimated_field, sign(currency)),
            when {
                Problem.NO_ESTIMATE in vm.problems -> stringResource(R.string.enter_amount)
                Problem.BAD_ESTIMATE in vm.problems -> stringResource(R.string.bad_amount)
                else -> null
            },
        ) { v -> vm.edit { it?.copy(estimated = v) } }
        MoneyInput(
            d.actual, stringResource(R.string.actual_field, sign(currency)),
            if (Problem.BAD_ACTUAL in vm.problems) stringResource(R.string.bad_amount) else null,
        ) { v -> vm.edit { it?.copy(actual = v) } }
        DateField(d.dueDay, stringResource(R.string.due_field), { v -> vm.edit { it?.copy(dueDay = v) } })
        SectionTitle(stringResource(R.string.category))
        ChoiceChips(CostCategory.entries, d.category, { stringResource(it.label) }) { v -> vm.edit { it?.copy(category = v) } }
    }
    SaveFailedDialog(vm.saveFailed) { vm.saveFailed = false }
}
