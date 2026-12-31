package com.guesttally.app.data

import androidx.room.withTransaction
import com.guesttally.app.data.db.AppDatabase
import com.guesttally.app.data.db.CostEntity
import com.guesttally.app.data.db.FunctionEntity
import com.guesttally.app.data.db.GiftEntity
import com.guesttally.app.data.db.HouseholdEntity
import com.guesttally.app.data.db.InvitationEntity
import com.guesttally.app.data.db.PaymentEntity
import com.guesttally.app.data.db.PlanEntity
import com.guesttally.app.data.db.PlanRow
import com.guesttally.app.data.db.SeatingEntity
import com.guesttally.app.data.db.TableEntity
import com.guesttally.app.data.db.TaskEntity
import com.guesttally.app.domain.Cost
import com.guesttally.app.domain.CostCategory
import com.guesttally.app.domain.EventFunction
import com.guesttally.app.domain.Gift
import com.guesttally.app.domain.Group
import com.guesttally.app.domain.Household
import com.guesttally.app.domain.Invitation
import com.guesttally.app.domain.MAX_PEOPLE
import com.guesttally.app.domain.MAX_SEATS
import com.guesttally.app.domain.Payment
import com.guesttally.app.domain.Plan
import com.guesttally.app.domain.PlanDetails
import com.guesttally.app.domain.PlanRepository
import com.guesttally.app.domain.PlanType
import com.guesttally.app.domain.Reply
import com.guesttally.app.domain.SavedHousehold
import com.guesttally.app.domain.Seating
import com.guesttally.app.domain.SeatingTable
import com.guesttally.app.domain.Side
import com.guesttally.app.domain.Task
import java.time.LocalDate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.flow.map

class RoomPlanRepository(private val db: AppDatabase) : PlanRepository {
    private val dao = db.plans()

    override val plans: Flow<List<Plan>> = dao.observePlans().map { rows -> rows.map { it.toPlan() } }
    override fun observe(planId: Long): Flow<PlanDetails?> = dao.observe(planId).map { it?.toDetails() }.flowOn(Dispatchers.Default)
    override suspend fun get(planId: Long) = dao.get(planId)?.toDetails()
    override suspend fun getAll() = dao.getAll().map { it.toDetails() }

    override suspend fun replaceAll(plans: List<PlanDetails>) = db.withTransaction {
        dao.deleteAll()
        plans.forEach { insertDetails(it) }
    }

    /** Inserts a plan under new IDs, keeping every link between its parts. */
    private suspend fun insertDetails(details: PlanDetails) {
        val planId = dao.insert(details.plan.toEntity().copy(id = 0))
        val functions = details.functions.associate { it.id to dao.insert(it.toEntity(planId).copy(id = 0)) }
        val tables = details.tables
        val tableIds = tables.map { it.id }
            .zip(dao.insertTables(tables.map { TableEntity(0, functions.getValue(it.functionId), it.number, it.seats) }))
            .toMap()
        val households = details.households.associate { household ->
            val id = dao.insert(household.toEntity(planId).copy(id = 0))
            dao.insertInvitations(household.invitations.map { it.toEntity(id).copy(functionId = functions.getValue(it.functionId)) })
            household.id to id
        }
        dao.insertSeatings(
            details.seatings.map {
                SeatingEntity(
                    tableIds.getValue(it.tableId), households.getValue(it.householdId), functions.getValue(it.functionId), it.people,
                )
            },
        )
        details.costs.forEach { cost ->
            val id = dao.insert(cost.toEntity(planId).copy(id = 0))
            dao.insertPayments(cost.payments.map { PaymentEntity(0, id, it.amountMinor, it.paidOn) })
        }
        dao.insertTasks(details.tasks.map { it.toEntity(planId).copy(id = 0) })
        dao.insertGifts(details.gifts.map { it.toEntity(planId).copy(id = 0, householdId = it.householdId?.let(households::getValue)) })
    }

    override suspend fun createPlan(plan: Plan, functions: List<EventFunction>, tasks: List<Task>): Long = db.withTransaction {
        require(functions.isNotEmpty())
        val id = dao.insert(plan.toEntity().copy(id = 0))
        functions.forEachIndexed { index, function -> dao.insert(function.copy(id = 0, position = index).toEntity(id)) }
        dao.insertTasks(tasks.map { it.toEntity(id).copy(id = 0) })
        id
    }

    override suspend fun setBudget(planId: Long, budgetMinor: Long?) = dao.setBudget(planId, budgetMinor)
    override suspend fun setCurrency(planId: Long, currency: String) = dao.setCurrency(planId, currency)
    override suspend fun renamePlan(planId: Long, name: String) = dao.rename(planId, name)
    override suspend fun deletePlan(planId: Long) = dao.deletePlan(planId)

    override suspend fun saveFunction(planId: Long, function: EventFunction): Unit = db.withTransaction {
        val old = dao.function(function.id)
        if (old == null) {
            dao.insert(function.copy(id = 0, position = dao.lastPosition(planId) + 1).toEntity(planId))
        } else {
            dao.update(function.copy(position = old.position).toEntity(planId))
        }
    }

    override suspend fun deleteFunction(functionId: Long) = db.withTransaction {
        val function = dao.function(functionId) ?: return@withTransaction
        if (dao.functionCount(function.planId) > 1) dao.deleteFunction(functionId)
    }

    override suspend fun saveHousehold(planId: Long, household: Household, invitedTo: Set<Long>) = db.withTransaction {
        val isNew = dao.household(household.id) == null
        val id = if (isNew) {
            dao.insert(household.toEntity(planId).copy(id = 0))
        } else {
            dao.update(household.toEntity(planId))
            household.id
        }
        val current = dao.invitations(id)
        current.filter { it.functionId !in invitedTo }.forEach { dao.deleteInvitation(id, it.functionId) }
        val known = current.map { it.functionId }.toSet()
        dao.insertInvitations(
            (invitedTo - known).map { Invitation(it, household.adults, household.children).toEntity(id) },
        )
        SavedHousehold(id, dao.invitations(id).any { it.isWaiting() && !it.sizeIs(household.adults, household.children) })
    }

    override suspend fun addHouseholds(planId: Long, households: List<Household>) = db.withTransaction {
        households.forEach { household ->
            val id = dao.insert(household.toEntity(planId).copy(id = 0))
            dao.insertInvitations(household.invitations.map { it.toEntity(id) })
        }
    }

    override suspend fun updateWaitingInvitations(householdId: Long) = db.withTransaction {
        val household = dao.household(householdId) ?: return@withTransaction
        dao.invitations(householdId).filter { it.isWaiting() }.forEach {
            saveInvitation(it.copy(adults = household.adults, children = household.children))
        }
    }

    override suspend fun deleteHousehold(householdId: Long) = dao.deleteHousehold(householdId)

    override suspend fun setReply(householdId: Long, functionId: Long, reply: Reply) = db.withTransaction {
        val old = dao.invitation(householdId, functionId) ?: return@withTransaction
        if (old.reply == reply.name) return@withTransaction
        val coming = reply == Reply.COMING
        saveInvitation(
            old.copy(
                reply = reply.name,
                comingAdults = if (coming) old.adults else 0,
                comingChildren = if (coming) old.children else 0,
            ),
        )
    }

    override suspend fun changeComing(householdId: Long, functionId: Long, adults: Int, children: Int) = db.withTransaction {
        val old = dao.invitation(householdId, functionId) ?: return@withTransaction true
        if (old.reply != Reply.COMING.name) return@withTransaction true
        val new = old.copy(
            comingAdults = (old.comingAdults + adults).coerceIn(0, MAX_PEOPLE),
            comingChildren = (old.comingChildren + children).coerceIn(0, MAX_PEOPLE),
        )
        if (new.comingAdults + new.comingChildren == 0) return@withTransaction false
        saveInvitation(new)
        true
    }

    /** Saves it, then gives up any seats the household no longer needs, last table first. */
    private suspend fun saveInvitation(invitation: InvitationEntity) {
        dao.update(invitation)
        val seatings = dao.seatings(invitation.householdId, invitation.functionId)
        var extra = seatings.sumOf { it.people } - invitation.toInvitation().expected
        for (seating in seatings.asReversed()) {
            if (extra <= 0) break
            if (seating.people <= extra) {
                dao.deleteSeating(seating.tableId, seating.householdId)
            } else {
                dao.update(seating.copy(people = seating.people - extra))
            }
            extra -= seating.people
        }
    }

    override suspend fun addTables(functionId: Long, count: Int, seats: Int): Unit = db.withTransaction {
        val last = dao.lastTableNumber(functionId)
        dao.insertTables((1..count).map { TableEntity(0, functionId, last + it, seats.coerceIn(1, MAX_SEATS)) })
    }

    override suspend fun changeSeats(tableId: Long, change: Int) = dao.changeSeats(tableId, change, MAX_SEATS)
    override suspend fun deleteTable(tableId: Long) = dao.deleteTable(tableId)

    override suspend fun place(tableId: Long, householdId: Long, people: Int) = db.withTransaction {
        val functionId = dao.table(tableId)?.functionId ?: return@withTransaction
        val invitation = dao.invitation(householdId, functionId) ?: return@withTransaction
        val seated = dao.seatings(householdId, functionId)
        val adding = people.coerceAtMost(invitation.toInvitation().expected - seated.sumOf { it.people })
        if (adding <= 0) return@withTransaction
        val here = seated.find { it.tableId == tableId }
        if (here == null) {
            dao.insertSeatings(listOf(SeatingEntity(tableId, householdId, functionId, adding)))
        } else {
            dao.update(here.copy(people = here.people + adding))
        }
    }

    override suspend fun unseat(tableId: Long, householdId: Long) = dao.deleteSeating(tableId, householdId)

    override suspend fun saveCost(planId: Long, cost: Cost) {
        if (cost.id == 0L) dao.insert(cost.toEntity(planId)) else dao.update(cost.toEntity(planId))
    }

    override suspend fun deleteCost(costId: Long) = dao.deleteCost(costId)
    override suspend fun addPayment(costId: Long, amountMinor: Long, paidOn: LocalDate) =
        dao.insertPayments(listOf(PaymentEntity(0, costId, amountMinor, paidOn)))

    override suspend fun deletePayment(paymentId: Long) = dao.deletePayment(paymentId)

    override suspend fun saveTask(planId: Long, task: Task) {
        if (task.id == 0L) dao.insertTasks(listOf(task.toEntity(planId))) else dao.update(task.toEntity(planId))
    }

    override suspend fun setTaskDone(taskId: Long, done: Boolean) = dao.setDone(taskId, done)
    override suspend fun deleteTask(taskId: Long) = dao.deleteTask(taskId)

    override suspend fun saveGift(planId: Long, gift: Gift) {
        if (gift.id == 0L) dao.insertGifts(listOf(gift.toEntity(planId))) else dao.update(gift.toEntity(planId))
    }

    override suspend fun setThanked(giftId: Long, thanked: Boolean) = dao.setThanked(giftId, thanked)
    override suspend fun deleteGift(giftId: Long) = dao.deleteGift(giftId)
}

private inline fun <reified T : Enum<T>> codeOf(name: String, fallback: T): T = enumValues<T>().find { it.name == name } ?: fallback

private fun PlanEntity.toPlan() = Plan(id, name, codeOf(type, PlanType.OTHER), currency, budgetMinor, createdAt)
private fun Plan.toEntity() = PlanEntity(id, name, type.name, currency, budgetMinor, createdAt)
private fun EventFunction.toEntity(planId: Long) = FunctionEntity(id, planId, name, date, startMinute, venue, position)
private fun Household.toEntity(planId: Long) =
    HouseholdEntity(id, planId, name, group.name, side.name, adults, children, phone, notes)

private fun Invitation.toEntity(householdId: Long) =
    InvitationEntity(functionId, householdId, adults, children, reply.name, comingAdults, comingChildren)

private fun InvitationEntity.toInvitation() =
    Invitation(functionId, adults, children, codeOf(reply, Reply.NOT_SENT), comingAdults, comingChildren)

private fun InvitationEntity.isWaiting() = toInvitation().isWaiting
private fun InvitationEntity.sizeIs(a: Int, c: Int) = adults == a && children == c
private fun Cost.toEntity(planId: Long) = CostEntity(id, planId, name, category.name, estimatedMinor, actualMinor, dueDate)
private fun Gift.toEntity(planId: Long) = GiftEntity(id, planId, householdId, giver, what, amountMinor, thanked)
private fun Task.toEntity(planId: Long) = TaskEntity(id, planId, title, dueDate, done)

private fun PlanRow.toDetails() = PlanDetails(
    plan = plan.toPlan(),
    functions = functions.map { it.function }.sortedBy { it.position }
        .map { EventFunction(it.id, it.name, it.date, it.startMinute, it.venue, it.position) },
    households = households.map { row ->
        with(row.household) {
            Household(
                id, name, codeOf(group, Group.OTHER), codeOf(side, Side.BOTH), adults, children, phone, notes,
                row.invitations.map { it.toInvitation() },
            )
        }
    }.sortedBy { it.id },
    tables = functions.flatMap { it.tables }.sortedBy { it.number }.map { SeatingTable(it.id, it.functionId, it.number, it.seats) },
    seatings = households.flatMap { it.seatings }.map { Seating(it.tableId, it.householdId, it.functionId, it.people) },
    costs = costs.map { row ->
        with(row.cost) {
            Cost(
                id, name, codeOf(category, CostCategory.OTHER), estimatedMinor, actualMinor, dueDate,
                row.payments.sortedWith(compareBy({ it.paidOn }, { it.id })).map { Payment(it.id, it.amountMinor, it.paidOn) },
            )
        }
    }.sortedBy { it.id },
    tasks = tasks.sortedBy { it.id }.map { Task(it.id, it.title, it.dueDate, it.done) },
    gifts = gifts.sortedBy { it.id }.map { Gift(it.id, it.householdId, it.giver, it.what, it.amountMinor, it.thanked) },
)
