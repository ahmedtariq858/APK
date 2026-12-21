package com.khatabondhu.mess.ui

import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import com.khatabondhu.mess.AppContainer
import com.khatabondhu.mess.container
import com.khatabondhu.mess.data.Deposit
import com.khatabondhu.mess.data.Expense
import com.khatabondhu.mess.data.Meal
import com.khatabondhu.mess.data.Member
import com.khatabondhu.mess.data.MessCalc
import com.khatabondhu.mess.data.MonthSummary
import com.khatabondhu.mess.util.Dates
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

@Composable
inline fun <reified VM : ViewModel> appViewModel(key: String? = null, crossinline create: (AppContainer) -> VM): VM {
    val c = LocalContext.current.container
    return viewModel(key = key) { create(c) }
}

private fun <T> Flow<T>.state(vm: ViewModel, initial: T): StateFlow<T> =
    stateIn(vm.viewModelScope, SharingStarted.WhileSubscribed(5_000), initial)

fun monthRange(monthStart: Long): Pair<Long, Long> = monthStart to Dates.addMonths(monthStart, 1) - 1

// ------------------------------------------------------------------------------------------
// Whole-month data, shared by Home / Expenses / Members / Report
// ------------------------------------------------------------------------------------------

data class MonthData(
    val loaded: Boolean = false,
    val month: Long = Dates.startOfMonth(System.currentTimeMillis()),
    val members: List<Member> = emptyList(),
    val meals: List<Meal> = emptyList(),
    val expenses: List<Expense> = emptyList(),
    val deposits: List<Deposit> = emptyList(),
    val summary: MonthSummary = MonthSummary(),
) {
    fun memberName(id: Long?): String = members.firstOrNull { it.id == id }?.name ?: "—"
}

@OptIn(ExperimentalCoroutinesApi::class)
class MonthViewModel(private val c: AppContainer) : ViewModel() {
    val state: StateFlow<MonthData> = c.month.flatMapLatest { m ->
        val (from, to) = monthRange(m)
        combine(c.repo.members, c.repo.mealsBetween(from, to), c.repo.expensesBetween(from, to), c.repo.depositsBetween(from, to)) { mem, meals, ex, dep ->
            MonthData(true, m, mem, meals, ex, dep, MessCalc.compute(mem, meals, ex, dep))
        }
    }.state(this, MonthData())

    fun shiftMonth(delta: Int) { c.month.value = Dates.addMonths(c.month.value, delta) }
    fun thisMonth() { c.month.value = Dates.startOfMonth(System.currentTimeMillis()) }
}

// ------------------------------------------------------------------------------------------
// Daily meal entry
// ------------------------------------------------------------------------------------------

data class MealRow(val member: Member, val halves: Int, val monthHalves: Int)

data class MealDayState(
    val loaded: Boolean = false,
    val day: Long = Dates.startOfDay(System.currentTimeMillis()),
    val rows: List<MealRow> = emptyList(),
) {
    val dayTotal: Int get() = rows.sumOf { it.halves }
}

@OptIn(ExperimentalCoroutinesApi::class)
class MealDayViewModel(private val c: AppContainer) : ViewModel() {
    val day = MutableStateFlow(
        Dates.startOfDay(System.currentTimeMillis()).let { today ->
            // open on today if it's inside the selected month, else on the month's first day
            if (Dates.startOfMonth(today) == c.month.value) today else c.month.value
        }
    )

    val state: StateFlow<MealDayState> = day.flatMapLatest { d ->
        val (from, to) = monthRange(Dates.startOfMonth(d))
        combine(c.repo.members, c.repo.mealsBetween(from, to)) { members, meals ->
            val today = meals.filter { it.day == d }.associate { it.memberId to it.halves }
            val month = meals.groupBy { it.memberId }.mapValues { (_, v) -> v.sumOf { it.halves } }
            val rows = members.filter { it.active || (today[it.id] ?: 0) > 0 }
                .map { MealRow(it, today[it.id] ?: 0, month[it.id] ?: 0) }
            MealDayState(true, d, rows)
        }
    }.state(this, MealDayState())

    fun shiftDay(delta: Int) = setDay(Dates.addDays(day.value, delta))
    fun setDay(d: Long) {
        day.value = Dates.startOfDay(d)
        c.month.value = Dates.startOfMonth(d) // keep the other tabs on the same month
    }

    fun set(memberId: Long, halves: Int) = viewModelScope.launch {
        c.repo.setMeal(memberId, day.value, halves.coerceIn(0, 40))
    }

    /** Give every active member [halves] meals for the day (only where nothing is entered yet unless overwrite). */
    fun fillAll(halves: Int) = viewModelScope.launch {
        state.value.rows.filter { it.member.active }.forEach { c.repo.setMeal(it.member.id, day.value, halves) }
    }

    /** Copy the previous day's meals. */
    fun copyPrevious() = viewModelScope.launch {
        val prev = c.repo.mealsForDay(Dates.addDays(day.value, -1)).associate { it.memberId to it.halves }
        state.value.rows.forEach { c.repo.setMeal(it.member.id, day.value, prev[it.member.id] ?: 0) }
    }
}
