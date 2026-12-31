package com.guesttally.app.ui

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.guesttally.app.domain.CostDraft
import com.guesttally.app.domain.Draft
import com.guesttally.app.domain.FunctionDraft
import com.guesttally.app.domain.HouseholdDraft
import com.guesttally.app.domain.Numbers
import com.guesttally.app.domain.Plan
import com.guesttally.app.domain.PlanDraft
import com.guesttally.app.domain.PlanRepository
import com.guesttally.app.domain.PlanType
import com.guesttally.app.domain.Problem
import com.guesttally.app.domain.SavedHousehold
import com.guesttally.app.domain.SettingsRepository
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.serialization.KSerializer
import kotlinx.serialization.json.Json

/**
 * Holds one form. Every change is also kept as text in [handle], so nothing typed is lost when the
 * screen turns or Android closes the app in the background.
 */
abstract class FormViewModel<D : Draft>(private val handle: SavedStateHandle, private val serializer: KSerializer<D>) : ViewModel() {
    /** Null until the thing being edited has been read. */
    var draft by mutableStateOf<D?>(read(DRAFT))
        private set
    private var original: D? = read(ORIGINAL)
    private var checked by mutableStateOf(handle[CHECKED] ?: false)
    var saving by mutableStateOf(false)
        private set
    var saveFailed by mutableStateOf(false)

    val dirty get() = draft != original

    /** Mistakes are only pointed out after the first try to save. */
    val problems: Set<Problem> get() = if (checked) draft?.problems().orEmpty() else emptySet()

    /** Fills the form once. After the app was closed and reopened, what the user typed wins. */
    protected fun open(load: suspend () -> D?) {
        if (draft == null) viewModelScope.launch { load()?.let(::start) }
    }

    protected fun start(new: D) {
        original = new
        handle[ORIGINAL] = Json.encodeToString(serializer, new)
        check(false)
        edit { new }
    }

    fun edit(change: (D?) -> D?) {
        val new = change(draft) ?: return
        draft = new
        handle[DRAFT] = Json.encodeToString(serializer, new)
    }

    protected fun <R : Any> save(write: suspend (D) -> R, then: (R) -> Unit) {
        val ready = draft ?: return
        check(true)
        // A double tap must not save twice.
        if (saving || ready.problems().isNotEmpty()) return
        saving = true
        viewModelScope.launch {
            var result: R? = null
            val worked = saveSafely { result = write(ready) }
            saving = false
            if (worked) result?.let(then) else saveFailed = true
        }
    }

    private fun check(value: Boolean) {
        checked = value
        handle[CHECKED] = value
    }

    private fun read(key: String): D? = handle.get<String>(key)?.let { Json.decodeFromString(serializer, it) }

    private companion object {
        const val DRAFT = "draft"
        const val ORIGINAL = "original"
        const val CHECKED = "checked"
    }
}

class HouseholdFormViewModel(
    private val planId: Long,
    householdId: Long,
    functionId: Long?,
    private val repository: PlanRepository,
    handle: SavedStateHandle,
) : FormViewModel<HouseholdDraft>(handle, HouseholdDraft.serializer()) {
    private var size: Pair<Int, Int>? = null

    /** Set while asking whether waiting invitations should use the new family size. */
    var askAboutSize by mutableStateOf<Long?>(null)
        private set

    init {
        open {
            val plan = repository.get(planId) ?: return@open null
            if (householdId == 0L) {
                HouseholdDraft(invitedTo = functionId?.let(::setOf) ?: plan.functions.map { it.id }.toSet())
            } else {
                plan.households.find { it.id == householdId }?.let(HouseholdDraft::of)
            }
        }
    }

    fun save(another: Boolean, onSaved: () -> Unit) = save({ write(it) }) { result ->
        val done = checkNotNull(draft)
        when {
            another -> {
                start(HouseholdDraft(group = done.group, side = done.side, invitedTo = done.invitedTo))
                onSaved()
            }
            result.sizeDiffers && done.id != 0L && size != done.adults to done.children -> askAboutSize = result.id
            else -> onSaved()
        }
    }

    private suspend fun write(draft: HouseholdDraft): SavedHousehold {
        if (draft.id != 0L) size = repository.get(planId)?.households?.find { it.id == draft.id }?.let { it.adults to it.children }
        return repository.saveHousehold(planId, draft.toHousehold(), draft.invitedTo)
    }

    fun answerSize(useNew: Boolean, onSaved: () -> Unit) {
        val id = askAboutSize ?: return
        viewModelScope.launch {
            if (useNew && !saveSafely { repository.updateWaitingInvitations(id) }) {
                saveFailed = true
                return@launch
            }
            askAboutSize = null
            onSaved()
        }
    }
}

class CostFormViewModel(
    private val planId: Long,
    costId: Long,
    bangla: Boolean,
    private val repository: PlanRepository,
    handle: SavedStateHandle,
) : FormViewModel<CostDraft>(handle, CostDraft.serializer()) {
    init {
        open {
            if (costId == 0L) return@open CostDraft()
            repository.get(planId)?.costs?.find { it.id == costId }?.let {
                CostDraft(
                    it.id, it.name, it.category, Numbers.toInput(it.estimatedMinor, bangla), Numbers.toInput(it.actualMinor, bangla),
                    it.dueDate?.toEpochDay(),
                )
            }
        }
    }

    fun save(onSaved: () -> Unit) = save({ repository.saveCost(planId, it.toCost()) }) { onSaved() }
}

class FunctionFormViewModel(
    private val planId: Long,
    functionId: Long,
    private val repository: PlanRepository,
    handle: SavedStateHandle,
) : FormViewModel<FunctionDraft>(handle, FunctionDraft.serializer()) {
    init {
        open {
            if (functionId == 0L) FunctionDraft()
            else repository.get(planId)?.functions?.find { it.id == functionId }?.let(FunctionDraft::of)
        }
    }

    fun save(onSaved: () -> Unit) = save({ repository.saveFunction(planId, it.toFunction()) }) { onSaved() }
}

class CreatePlanViewModel(
    private val repository: PlanRepository,
    private val settings: SettingsRepository,
    handle: SavedStateHandle,
) : FormViewModel<PlanDraft>(handle, PlanDraft.serializer()) {
    init {
        if (draft == null) start(PlanDraft())
    }

    fun chooseType(type: PlanType) = edit { it?.copy(type = type, chosen = templateIndexes(type), days = emptyMap()) }

    fun save(templates: List<String>, onSaved: (Long) -> Unit) = save({ d ->
        val plan = Plan(
            name = d.name.trim(), type = d.type, currency = settings.settings.first().currency, createdAt = System.currentTimeMillis(),
        )
        repository.createPlan(plan, d.toFunctions(templates), emptyList()).also { id -> settings.update { it.copy(selectedPlan = id) } }
    }, onSaved)

    private fun templateIndexes(type: PlanType) = if (type == PlanType.WEDDING) setOf(0, 1, 2) else setOf(0)
}
