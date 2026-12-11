package com.khatabondhu.app.ui

import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import com.khatabondhu.app.AppContainer
import com.khatabondhu.app.container
import com.khatabondhu.app.data.CashEntry
import com.khatabondhu.app.data.CashKind
import com.khatabondhu.app.data.EntryKind
import com.khatabondhu.app.data.KindTotal
import com.khatabondhu.app.data.LedgerEntry
import com.khatabondhu.app.data.LedgerEntryWithParty
import com.khatabondhu.app.data.PartyType
import com.khatabondhu.app.data.PartyWithBalance
import com.khatabondhu.app.data.Repository
import com.khatabondhu.app.util.Dates
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn

@Composable
inline fun <reified VM : ViewModel> appViewModel(key: String? = null, crossinline create: (AppContainer) -> VM): VM {
    val c = LocalContext.current.container
    return viewModel(key = key) { create(c) }
}

private fun <T> kotlinx.coroutines.flow.Flow<T>.state(vm: ViewModel, initial: T): StateFlow<T> =
    stateIn(vm.viewModelScope, SharingStarted.WhileSubscribed(5_000), initial)

// ------------------------------------------------------------------------------------------
// Shared presentation types
// ------------------------------------------------------------------------------------------

enum class TxType { SALE, EXPENSE, DUE_GIVEN, COLLECTED, BOUGHT_ON_DUE, PAID_SUPPLIER }

data class ActivityItem(
    val key: String,
    val type: TxType,
    val title: String,
    val note: String,
    val amount: Long,
    val date: Long,
    val partyId: Long? = null,
    val cashId: Long? = null,
)

fun ledgerType(partyType: Int, kind: Int): TxType = when {
    partyType == PartyType.CUSTOMER && kind == EntryKind.DUE -> TxType.DUE_GIVEN
    partyType == PartyType.CUSTOMER -> TxType.COLLECTED
    kind == EntryKind.DUE -> TxType.BOUGHT_ON_DUE
    else -> TxType.PAID_SUPPLIER
}

fun TxType.label(): String = when (this) {
    TxType.SALE -> "বিক্রি"
    TxType.EXPENSE -> "খরচ"
    TxType.DUE_GIVEN -> "বাকি দিলাম"
    TxType.COLLECTED -> "জমা পেলাম"
    TxType.BOUGHT_ON_DUE -> "বাকিতে কিনলাম"
    TxType.PAID_SUPPLIER -> "টাকা দিলাম"
}

/** Does this transaction bring cash into the drawer? (null = no cash movement) */
fun TxType.cashIn(): Boolean? = when (this) {
    TxType.SALE, TxType.COLLECTED -> true
    TxType.EXPENSE, TxType.PAID_SUPPLIER -> false
    TxType.DUE_GIVEN, TxType.BOUGHT_ON_DUE -> null
}

private fun LedgerEntryWithParty.toActivity() = ActivityItem(
    key = "l${entry.id}", type = ledgerType(partyType, entry.kind), title = partyName,
    note = entry.note, amount = entry.amount, date = entry.date, partyId = entry.partyId,
)

private fun CashEntry.toActivity() = ActivityItem(
    key = "c$id", type = if (kind == CashKind.SALE) TxType.SALE else TxType.EXPENSE,
    title = category.ifBlank { if (kind == CashKind.SALE) "বিক্রি" else "খরচ" },
    note = note, amount = amount, date = date, cashId = id,
)

data class PeriodTotals(
    val sale: Long = 0, val expense: Long = 0,
    val dueGiven: Long = 0, val collected: Long = 0,
    val boughtOnDue: Long = 0, val paidSupplier: Long = 0,
) {
    val cashIn get() = sale + collected
    val cashOut get() = expense + paidSupplier
    val net get() = cashIn - cashOut
}

private fun totalsOf(cash: List<CashEntry>, ledger: List<KindTotal>): PeriodTotals {
    fun l(pt: Int, k: Int) = ledger.firstOrNull { it.partyType == pt && it.kind == k }?.total ?: 0L
    return PeriodTotals(
        sale = cash.filter { it.kind == CashKind.SALE }.sumOf { it.amount },
        expense = cash.filter { it.kind == CashKind.EXPENSE }.sumOf { it.amount },
        dueGiven = l(PartyType.CUSTOMER, EntryKind.DUE),
        collected = l(PartyType.CUSTOMER, EntryKind.PAYMENT),
        boughtOnDue = l(PartyType.SUPPLIER, EntryKind.DUE),
        paidSupplier = l(PartyType.SUPPLIER, EntryKind.PAYMENT),
    )
}

// ------------------------------------------------------------------------------------------
// Dashboard
// ------------------------------------------------------------------------------------------

data class DashboardState(
    val loaded: Boolean = false,
    val receivable: Long = 0,
    val payable: Long = 0,
    val customerCount: Int = 0,
    val dueCustomerCount: Int = 0,
    val today: PeriodTotals = PeriodTotals(),
    val recent: List<ActivityItem> = emptyList(),
    val topDue: List<PartyWithBalance> = emptyList(),
)

@OptIn(ExperimentalCoroutinesApi::class)
class DashboardViewModel(repo: Repository) : ViewModel() {
    private val day = MutableStateFlow(Dates.startOfDay(System.currentTimeMillis()))
    fun refreshDay() { day.value = Dates.startOfDay(System.currentTimeMillis()) }

    private val todayTotals = day.flatMapLatest { d ->
        combine(repo.cashBetween(d, d + Dates.DAY - 1), repo.ledgerTotals(d, d + Dates.DAY - 1)) { c, l -> totalsOf(c, l) }
    }

    private val recent = combine(repo.recentLedger(12), repo.recentCash(12)) { l, c ->
        (l.map { it.toActivity() } + c.map { it.toActivity() })
            .sortedWith(compareByDescending<ActivityItem> { it.date }.thenByDescending { it.key })
            .take(8)
    }

    val state: StateFlow<DashboardState> = combine(repo.partiesWithBalance, todayTotals, recent) { parties, today, rec ->
        val customers = parties.filter { it.party.type == PartyType.CUSTOMER }
        val suppliers = parties.filter { it.party.type == PartyType.SUPPLIER }
        DashboardState(
            loaded = true,
            receivable = customers.sumOf { maxOf(0L, it.balance) },
            payable = suppliers.sumOf { maxOf(0L, it.balance) },
            customerCount = customers.size,
            dueCustomerCount = customers.count { it.balance > 0 },
            today = today,
            recent = rec,
            topDue = customers.filter { it.balance > 0 }.sortedByDescending { it.balance }.take(4),
        )
    }.state(this, DashboardState())
}

// ------------------------------------------------------------------------------------------
// Party list
// ------------------------------------------------------------------------------------------

data class PartiesState(
    val loaded: Boolean = false,
    val type: Int = PartyType.CUSTOMER,
    val query: String = "",
    val sort: Int = 0,
    val items: List<PartyWithBalance> = emptyList(),
    val totalPositive: Long = 0,
    val totalNegative: Long = 0,
    val count: Int = 0,
)

class PartiesViewModel(repo: Repository, initialType: Int) : ViewModel() {
    val type = MutableStateFlow(initialType)
    val query = MutableStateFlow("")
    /** 0 = বেশি বাকি, 1 = সাম্প্রতিক, 2 = নাম */
    val sort = MutableStateFlow(0)

    val state: StateFlow<PartiesState> = combine(repo.partiesWithBalance, type, query, sort) { all, t, q, s ->
        val ofType = all.filter { it.party.type == t }
        val filtered = ofType.filter {
            q.isBlank() || it.party.name.contains(q.trim(), ignoreCase = true) || it.party.phone.contains(q.trim())
        }
        val sorted = when (s) {
            0 -> filtered.sortedWith(compareByDescending<PartyWithBalance> { it.balance }.thenBy { it.party.name })
            1 -> filtered.sortedByDescending { it.lastDate ?: it.party.createdAt }
            else -> filtered.sortedBy { it.party.name.lowercase() }
        }
        PartiesState(
            loaded = true, type = t, query = q, sort = s, items = sorted,
            totalPositive = ofType.sumOf { maxOf(0L, it.balance) },
            totalNegative = ofType.sumOf { maxOf(0L, -it.balance) },
            count = ofType.size,
        )
    }.state(this, PartiesState(type = initialType))
}

// ------------------------------------------------------------------------------------------
// Party detail (ledger with running balance)
// ------------------------------------------------------------------------------------------

data class LedgerRow(val entry: LedgerEntry, val runningBalance: Long)

data class PartyDetailState(
    val loaded: Boolean = false,
    val party: PartyWithBalance? = null,
    /** newest first */
    val rows: List<LedgerRow> = emptyList(),
    val totalDue: Long = 0,
    val totalPaid: Long = 0,
)

class PartyDetailViewModel(repo: Repository, partyId: Long) : ViewModel() {
    val state: StateFlow<PartyDetailState> = combine(repo.party(partyId), repo.ledgerFor(partyId)) { p, entries ->
        var run = 0L
        val rows = entries.map { e ->
            run += if (e.kind == EntryKind.DUE) e.amount else -e.amount
            LedgerRow(e, run)
        }.asReversed()
        PartyDetailState(
            loaded = true, party = p, rows = rows,
            totalDue = entries.filter { it.kind == EntryKind.DUE }.sumOf { it.amount },
            totalPaid = entries.filter { it.kind == EntryKind.PAYMENT }.sumOf { it.amount },
        )
    }.state(this, PartyDetailState())
}

// ------------------------------------------------------------------------------------------
// Cash book
// ------------------------------------------------------------------------------------------

data class CashbookState(
    val loaded: Boolean = false,
    val monthMode: Boolean = false,
    val anchor: Long = Dates.startOfDay(System.currentTimeMillis()),
    val items: List<ActivityItem> = emptyList(),
    val totals: PeriodTotals = PeriodTotals(),
)

@OptIn(ExperimentalCoroutinesApi::class)
class CashbookViewModel(repo: Repository) : ViewModel() {
    val monthMode = MutableStateFlow(false)
    val anchor = MutableStateFlow(Dates.startOfDay(System.currentTimeMillis()))

    fun shift(delta: Int) {
        anchor.value = if (monthMode.value) Dates.addMonths(Dates.startOfMonth(anchor.value), delta)
        else Dates.addDays(anchor.value, delta)
    }

    fun setMonthMode(m: Boolean) {
        monthMode.value = m
        if (m) anchor.value = Dates.startOfMonth(anchor.value)
    }

    fun goToday() { anchor.value = Dates.startOfDay(System.currentTimeMillis()); if (monthMode.value) anchor.value = Dates.startOfMonth(anchor.value) }

    val state: StateFlow<CashbookState> = combine(monthMode, anchor) { m, a -> m to a }.flatMapLatest { (m, a) ->
        val from = if (m) Dates.startOfMonth(a) else Dates.startOfDay(a)
        val to = if (m) Dates.addMonths(from, 1) - 1 else from + Dates.DAY - 1
        combine(repo.cashBetween(from, to), repo.ledgerBetween(from, to), repo.ledgerTotals(from, to)) { cash, ledger, lt ->
            // Cash book shows only movements that touch the cash drawer.
            val items = (cash.map { it.toActivity() } +
                ledger.map { it.toActivity() }.filter { it.type.cashIn() != null })
                .sortedWith(compareByDescending<ActivityItem> { it.date }.thenByDescending { it.key })
            CashbookState(loaded = true, monthMode = m, anchor = a, items = items, totals = totalsOf(cash, lt))
        }
    }.state(this, CashbookState())
}

// ------------------------------------------------------------------------------------------
// Reports
// ------------------------------------------------------------------------------------------

data class DayBar(val day: Long, val sale: Long, val expense: Long)
data class CategorySlice(val name: String, val amount: Long)

data class ReportState(
    val loaded: Boolean = false,
    val period: Int = 1,
    val from: Long = 0,
    val to: Long = 0,
    val totals: PeriodTotals = PeriodTotals(),
    val bars: List<DayBar> = emptyList(),
    val expenseByCategory: List<CategorySlice> = emptyList(),
    val saleByCategory: List<CategorySlice> = emptyList(),
    val receivable: Long = 0,
    val payable: Long = 0,
    val topDue: List<PartyWithBalance> = emptyList(),
)

@OptIn(ExperimentalCoroutinesApi::class)
class ReportsViewModel(repo: Repository) : ViewModel() {
    /** 0 = আজ, 1 = ৭ দিন, 2 = এই মাস, 3 = গত মাস */
    val period = MutableStateFlow(1)

    private fun range(p: Int): Pair<Long, Long> {
        val now = System.currentTimeMillis()
        val today = Dates.startOfDay(now)
        return when (p) {
            0 -> today to today + Dates.DAY - 1
            1 -> Dates.addDays(today, -6) to today + Dates.DAY - 1
            2 -> Dates.startOfMonth(now) to today + Dates.DAY - 1
            else -> {
                val thisMonth = Dates.startOfMonth(now)
                Dates.addMonths(thisMonth, -1) to thisMonth - 1
            }
        }
    }

    val state: StateFlow<ReportState> = period.flatMapLatest { p ->
        val (from, to) = range(p)
        combine(repo.cashBetween(from, to), repo.ledgerTotals(from, to), repo.partiesWithBalance) { cash, lt, parties ->
            val days = generateSequence(from) { Dates.addDays(it, 1) }.takeWhile { it <= to }.toList()
            val byDay = cash.groupBy { Dates.startOfDay(it.date) }
            val bars = days.map { d ->
                val list = byDay[d].orEmpty()
                DayBar(d, list.filter { it.kind == CashKind.SALE }.sumOf { it.amount }, list.filter { it.kind == CashKind.EXPENSE }.sumOf { it.amount })
            }
            fun slices(kind: Int) = cash.filter { it.kind == kind }
                .groupBy { it.category.ifBlank { "অন্যান্য" } }
                .map { (k, v) -> CategorySlice(k, v.sumOf { it.amount }) }
                .sortedByDescending { it.amount }
            val customers = parties.filter { it.party.type == PartyType.CUSTOMER }
            ReportState(
                loaded = true, period = p, from = from, to = to,
                totals = totalsOf(cash, lt), bars = bars,
                expenseByCategory = slices(CashKind.EXPENSE),
                saleByCategory = slices(CashKind.SALE),
                receivable = customers.sumOf { maxOf(0L, it.balance) },
                payable = parties.filter { it.party.type == PartyType.SUPPLIER }.sumOf { maxOf(0L, it.balance) },
                topDue = customers.filter { it.balance > 0 }.sortedByDescending { it.balance }.take(5),
            )
        }
    }.state(this, ReportState())
}

