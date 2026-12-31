package com.guesttally.app.ui

import android.database.SQLException
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.guesttally.app.domain.Cost
import com.guesttally.app.domain.Gift
import com.guesttally.app.domain.GuestFilter
import com.guesttally.app.domain.Group
import com.guesttally.app.domain.Plan
import com.guesttally.app.domain.PlanDetails
import com.guesttally.app.domain.PlanRepository
import com.guesttally.app.domain.Reply
import com.guesttally.app.domain.SettingsRepository
import com.guesttally.app.domain.Task
import java.io.IOException
import java.time.LocalDate
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

sealed interface PlanState {
    data object Loading : PlanState
    data object NoPlans : PlanState
    data class Ready(val details: PlanDetails) : PlanState
}

/** The open plan, shared by all the main screens, and every quick change made on them. */
class PlanViewModel(
    private val repository: PlanRepository,
    private val settings: SettingsRepository,
    private val saved: SavedStateHandle,
) : ViewModel() {
    val plans = repository.plans.stateIn(viewModelScope, SharingStarted.Eagerly, emptyList())

    val state = combine(repository.plans, settings.settings) { plans, settings ->
        (plans.find { it.id == settings.selectedPlan } ?: plans.firstOrNull())?.id
    }.distinctUntilChanged().flatMapLatest { id ->
        if (id == null) flowOf(PlanState.NoPlans)
        // Null means it was deleted a moment ago, and the next plan is on its way.
        else repository.observe(id).map { if (it == null) PlanState.Loading else PlanState.Ready(it) }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), PlanState.Loading)

    /** Sent when a change could not be saved, usually because the phone is full. */
    private val failures = Channel<Unit>(Channel.CONFLATED)
    val failed = failures.receiveAsFlow()

    var filter by mutableStateOf(
        GuestFilter(
            saved["query"] ?: "", saved["function"],
            saved.get<String>("reply")?.let(Reply::valueOf), saved.get<String>("group")?.let(Group::valueOf),
        ),
    )
        private set
    var seatingFunction: Long? by mutableStateOf(saved["seating"])
        private set

    fun changeFilter(new: GuestFilter) {
        filter = new
        saved["query"] = new.query
        saved["function"] = new.functionId
        saved["reply"] = new.reply?.name
        saved["group"] = new.group?.name
    }

    fun showSeatingFor(functionId: Long) {
        seatingFunction = functionId
        saved["seating"] = functionId
    }

    fun selectPlan(id: Long) = act {
        settings.update { it.copy(selectedPlan = id) }
        changeFilter(GuestFilter())
    }

    fun renamePlan(plan: Plan, name: String) = act { repository.renamePlan(plan.id, name.trim()) }
    fun deletePlan(id: Long) = act { repository.deletePlan(id); changeFilter(GuestFilter()) }
    fun deleteFunction(id: Long, then: () -> Unit) = act(then) { repository.deleteFunction(id) }
    fun setBudget(id: Long, budget: Long?) = act { repository.setBudget(id, budget) }

    fun setReply(householdId: Long, functionId: Long, reply: Reply) = act { repository.setReply(householdId, functionId, reply) }

    fun changeComing(householdId: Long, functionId: Long, adults: Int, children: Int, onNobody: () -> Unit) = act {
        if (!repository.changeComing(householdId, functionId, adults, children)) onNobody()
    }

    fun deleteHousehold(id: Long, then: () -> Unit) = act(then) { repository.deleteHousehold(id) }

    fun addTables(functionId: Long, count: Int, seats: Int) = act { repository.addTables(functionId, count, seats) }
    fun changeSeats(tableId: Long, change: Int) = act { repository.changeSeats(tableId, change) }
    fun deleteTable(id: Long, then: () -> Unit) = act(then) { repository.deleteTable(id) }
    fun place(tableId: Long, householdId: Long, people: Int, then: () -> Unit) = act(then) { repository.place(tableId, householdId, people) }
    fun unseat(tableId: Long, householdId: Long) = act { repository.unseat(tableId, householdId) }

    fun deleteCost(cost: Cost, then: () -> Unit) = act(then) { repository.deleteCost(cost.id) }
    fun addPayment(costId: Long, amount: Long, day: LocalDate, then: () -> Unit) = act(then) { repository.addPayment(costId, amount, day) }
    fun deletePayment(id: Long) = act { repository.deletePayment(id) }

    fun saveTask(planId: Long, task: Task, then: () -> Unit) = act(then) { repository.saveTask(planId, task) }
    fun setTaskDone(id: Long, done: Boolean) = act { repository.setTaskDone(id, done) }
    fun deleteTask(id: Long, then: () -> Unit) = act(then) { repository.deleteTask(id) }

    fun saveGift(planId: Long, gift: Gift, then: () -> Unit) = act(then) { repository.saveGift(planId, gift) }
    fun setThanked(id: Long, thanked: Boolean) = act { repository.setThanked(id, thanked) }
    fun deleteGift(id: Long) = act { repository.deleteGift(id) }

    private fun act(then: () -> Unit = {}, block: suspend () -> Unit): Job = viewModelScope.launch {
        if (saveSafely(block)) then() else failures.send(Unit)
    }
}

/** Runs [block] and returns false if the phone could not store the change. */
suspend fun saveSafely(block: suspend () -> Unit): Boolean = try {
    block()
    true
} catch (_: SQLException) {
    false
} catch (_: IOException) {
    false
}
