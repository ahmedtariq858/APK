package com.guesttally.app.domain

import java.io.InputStream
import java.io.OutputStream
import java.time.LocalDate
import kotlinx.coroutines.flow.Flow

interface PlanRepository {
    val plans: Flow<List<Plan>>
    fun observe(planId: Long): Flow<PlanDetails?>
    suspend fun get(planId: Long): PlanDetails?
    suspend fun getAll(): List<PlanDetails>

    /** Swaps everything for [plans] in one step that fully works or changes nothing. */
    suspend fun replaceAll(plans: List<PlanDetails>)

    suspend fun createPlan(plan: Plan, functions: List<EventFunction>, tasks: List<Task>): Long
    suspend fun setBudget(planId: Long, budgetMinor: Long?)
    suspend fun setCurrency(planId: Long, currency: String)
    suspend fun renamePlan(planId: Long, name: String)
    suspend fun deletePlan(planId: Long)

    suspend fun saveFunction(planId: Long, function: EventFunction)

    /** Does nothing if it is the plan's only function. */
    suspend fun deleteFunction(functionId: Long)

    /** Saves the household and the functions it is invited to. Replies already given are kept. */
    suspend fun saveHousehold(planId: Long, household: Household, invitedTo: Set<Long>): SavedHousehold

    /** Adds many new households at once, with their invitations. Either all are added or none. */
    suspend fun addHouseholds(planId: Long, households: List<Household>)

    /** Copies the household's size into invitations that have no reply yet. */
    suspend fun updateWaitingInvitations(householdId: Long)
    suspend fun deleteHousehold(householdId: Long)
    suspend fun setReply(householdId: Long, functionId: Long, reply: Reply)

    /** Returns false when it would leave nobody coming. */
    suspend fun changeComing(householdId: Long, functionId: Long, adults: Int, children: Int): Boolean

    suspend fun addTables(functionId: Long, count: Int, seats: Int)
    suspend fun changeSeats(tableId: Long, change: Int)
    suspend fun deleteTable(tableId: Long)

    /** Seats up to [people] of the household, never more than still need a seat. */
    suspend fun place(tableId: Long, householdId: Long, people: Int)
    suspend fun unseat(tableId: Long, householdId: Long)

    suspend fun saveCost(planId: Long, cost: Cost)
    suspend fun deleteCost(costId: Long)
    suspend fun addPayment(costId: Long, amountMinor: Long, paidOn: LocalDate)
    suspend fun deletePayment(paymentId: Long)

    suspend fun saveTask(planId: Long, task: Task)
    suspend fun setTaskDone(taskId: Long, done: Boolean)
    suspend fun deleteTask(taskId: Long)

    suspend fun saveGift(planId: Long, gift: Gift)
    suspend fun setThanked(giftId: Long, thanked: Boolean)
    suspend fun deleteGift(giftId: Long)
}

/** [sizeDiffers]: some unanswered invitations still use the old family size. */
data class SavedHousehold(val id: Long, val sizeDiffers: Boolean)

enum class ThemeMode { SYSTEM, LIGHT, DARK }

data class Settings(
    val theme: ThemeMode = ThemeMode.SYSTEM,
    val currency: String = "BDT",
    val selectedPlan: Long? = null,
    val onboarded: Boolean = false,
    val lastBackup: LocalDate? = null,
    /** The hour of the daily reminder, or null when reminders are off. */
    val reminderHour: Int? = null,
    val lastReminder: LocalDate? = null,
    /** Google Play confirmed the purchase. Remembered so that Pro also works offline. */
    val pro: Boolean = false,
    /** A purchase was started and is not settled, so Google Play must be asked again at the next start. */
    val proUnsettled: Boolean = false,
)

interface SettingsRepository {
    val settings: Flow<Settings>
    suspend fun update(change: (Settings) -> Settings)
}

interface BackupRepository {
    suspend fun export(open: () -> OutputStream)

    /** Returns the number of plans restored. Throws [BackupException] and changes nothing if the file is bad. */
    suspend fun restore(open: () -> InputStream): Int
}

class BackupException(val reason: Reason, cause: Throwable? = null) : Exception(reason.name, cause) {
    enum class Reason { NOT_A_BACKUP, DAMAGED, TOO_NEW, TOO_LARGE }
}
