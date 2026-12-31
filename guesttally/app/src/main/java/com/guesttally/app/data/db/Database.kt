package com.guesttally.app.data.db

import androidx.room.AutoMigration
import androidx.room.ColumnInfo
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Embedded
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.ForeignKey.Companion.CASCADE
import androidx.room.ForeignKey.Companion.SET_NULL
import androidx.room.Index
import androidx.room.Insert
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Relation
import androidx.room.RoomDatabase
import androidx.room.Transaction
import androidx.room.TypeConverter
import androidx.room.TypeConverters
import androidx.room.Update
import java.time.LocalDate
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "plans")
data class PlanEntity(
    @PrimaryKey(autoGenerate = true) val id: Long,
    val name: String,
    val type: String,
    val currency: String,
    @ColumnInfo(name = "budget_minor") val budgetMinor: Long?,
    @ColumnInfo(name = "created_at") val createdAt: Long,
)

@Entity(
    tableName = "functions",
    foreignKeys = [ForeignKey(PlanEntity::class, ["id"], ["plan_id"], onDelete = CASCADE)],
    indices = [Index("plan_id")],
)
data class FunctionEntity(
    @PrimaryKey(autoGenerate = true) val id: Long,
    @ColumnInfo(name = "plan_id") val planId: Long,
    val name: String,
    val date: LocalDate?,
    @ColumnInfo(name = "start_minute") val startMinute: Int?,
    val venue: String,
    val position: Int,
)

@Entity(
    tableName = "households",
    foreignKeys = [ForeignKey(PlanEntity::class, ["id"], ["plan_id"], onDelete = CASCADE)],
    indices = [Index("plan_id")],
)
data class HouseholdEntity(
    @PrimaryKey(autoGenerate = true) val id: Long,
    @ColumnInfo(name = "plan_id") val planId: Long,
    val name: String,
    @ColumnInfo(name = "group_code") val group: String,
    val side: String,
    val adults: Int,
    val children: Int,
    val phone: String,
    val notes: String,
)

@Entity(
    tableName = "invitations",
    primaryKeys = ["function_id", "household_id"],
    foreignKeys = [
        ForeignKey(FunctionEntity::class, ["id"], ["function_id"], onDelete = CASCADE),
        ForeignKey(HouseholdEntity::class, ["id"], ["household_id"], onDelete = CASCADE),
    ],
    indices = [Index("household_id")],
)
data class InvitationEntity(
    @ColumnInfo(name = "function_id") val functionId: Long,
    @ColumnInfo(name = "household_id") val householdId: Long,
    @ColumnInfo(name = "invited_adults") val adults: Int,
    @ColumnInfo(name = "invited_children") val children: Int,
    val reply: String,
    @ColumnInfo(name = "coming_adults") val comingAdults: Int,
    @ColumnInfo(name = "coming_children") val comingChildren: Int,
)

@Entity(
    tableName = "seating_tables",
    foreignKeys = [ForeignKey(FunctionEntity::class, ["id"], ["function_id"], onDelete = CASCADE)],
    // Lets a seating point at a table and its function together.
    indices = [Index("function_id", "id", unique = true)],
)
data class TableEntity(
    @PrimaryKey(autoGenerate = true) val id: Long,
    @ColumnInfo(name = "function_id") val functionId: Long,
    val number: Int,
    val seats: Int,
)

/** The two links make it impossible to seat a household at a function it is not invited to. */
@Entity(
    tableName = "seatings",
    primaryKeys = ["table_id", "household_id"],
    foreignKeys = [
        ForeignKey(InvitationEntity::class, ["function_id", "household_id"], ["function_id", "household_id"], onDelete = CASCADE),
        ForeignKey(TableEntity::class, ["function_id", "id"], ["function_id", "table_id"], onDelete = CASCADE),
    ],
    indices = [Index("function_id", "household_id"), Index("function_id", "table_id"), Index("household_id")],
)
data class SeatingEntity(
    @ColumnInfo(name = "table_id") val tableId: Long,
    @ColumnInfo(name = "household_id") val householdId: Long,
    @ColumnInfo(name = "function_id") val functionId: Long,
    val people: Int,
)

@Entity(
    tableName = "costs",
    foreignKeys = [ForeignKey(PlanEntity::class, ["id"], ["plan_id"], onDelete = CASCADE)],
    indices = [Index("plan_id")],
)
data class CostEntity(
    @PrimaryKey(autoGenerate = true) val id: Long,
    @ColumnInfo(name = "plan_id") val planId: Long,
    val name: String,
    val category: String,
    @ColumnInfo(name = "estimated_minor") val estimatedMinor: Long,
    @ColumnInfo(name = "actual_minor") val actualMinor: Long?,
    @ColumnInfo(name = "due_date") val dueDate: LocalDate?,
)

@Entity(
    tableName = "payments",
    foreignKeys = [ForeignKey(CostEntity::class, ["id"], ["cost_id"], onDelete = CASCADE)],
    indices = [Index("cost_id")],
)
data class PaymentEntity(
    @PrimaryKey(autoGenerate = true) val id: Long,
    @ColumnInfo(name = "cost_id") val costId: Long,
    @ColumnInfo(name = "amount_minor") val amountMinor: Long,
    @ColumnInfo(name = "paid_on") val paidOn: LocalDate,
)

@Entity(
    tableName = "tasks",
    foreignKeys = [ForeignKey(PlanEntity::class, ["id"], ["plan_id"], onDelete = CASCADE)],
    indices = [Index("plan_id")],
)
data class TaskEntity(
    @PrimaryKey(autoGenerate = true) val id: Long,
    @ColumnInfo(name = "plan_id") val planId: Long,
    val title: String,
    @ColumnInfo(name = "due_date") val dueDate: LocalDate?,
    val done: Boolean,
)

/** If the giver's household is deleted, the gift stays with the name that was written down. */
@Entity(
    tableName = "gifts",
    foreignKeys = [
        ForeignKey(PlanEntity::class, ["id"], ["plan_id"], onDelete = CASCADE),
        ForeignKey(HouseholdEntity::class, ["id"], ["household_id"], onDelete = SET_NULL),
    ],
    indices = [Index("plan_id"), Index("household_id")],
)
data class GiftEntity(
    @PrimaryKey(autoGenerate = true) val id: Long,
    @ColumnInfo(name = "plan_id") val planId: Long,
    @ColumnInfo(name = "household_id") val householdId: Long?,
    val giver: String,
    val what: String,
    @ColumnInfo(name = "amount_minor") val amountMinor: Long?,
    val thanked: Boolean,
)

data class FunctionRow(
    @Embedded val function: FunctionEntity,
    @Relation(parentColumn = "id", entityColumn = "function_id") val tables: List<TableEntity>,
)

data class HouseholdRow(
    @Embedded val household: HouseholdEntity,
    @Relation(parentColumn = "id", entityColumn = "household_id") val invitations: List<InvitationEntity>,
    @Relation(parentColumn = "id", entityColumn = "household_id") val seatings: List<SeatingEntity>,
)

data class CostRow(
    @Embedded val cost: CostEntity,
    @Relation(parentColumn = "id", entityColumn = "cost_id") val payments: List<PaymentEntity>,
)

data class PlanRow(
    @Embedded val plan: PlanEntity,
    @Relation(entity = FunctionEntity::class, parentColumn = "id", entityColumn = "plan_id") val functions: List<FunctionRow>,
    @Relation(entity = HouseholdEntity::class, parentColumn = "id", entityColumn = "plan_id") val households: List<HouseholdRow>,
    @Relation(entity = CostEntity::class, parentColumn = "id", entityColumn = "plan_id") val costs: List<CostRow>,
    @Relation(parentColumn = "id", entityColumn = "plan_id") val tasks: List<TaskEntity>,
    @Relation(parentColumn = "id", entityColumn = "plan_id") val gifts: List<GiftEntity>,
)

@Dao
interface PlanDao {
    @Query("SELECT * FROM plans ORDER BY created_at, id") fun observePlans(): Flow<List<PlanEntity>>
    @Transaction @Query("SELECT * FROM plans WHERE id = :id") fun observe(id: Long): Flow<PlanRow?>
    @Transaction @Query("SELECT * FROM plans WHERE id = :id") suspend fun get(id: Long): PlanRow?
    @Transaction @Query("SELECT * FROM plans ORDER BY created_at, id") suspend fun getAll(): List<PlanRow>

    @Insert suspend fun insert(plan: PlanEntity): Long
    @Query("UPDATE plans SET budget_minor = :budget WHERE id = :id") suspend fun setBudget(id: Long, budget: Long?)
    @Query("UPDATE plans SET currency = :currency WHERE id = :id") suspend fun setCurrency(id: Long, currency: String)
    @Query("UPDATE plans SET name = :name WHERE id = :id") suspend fun rename(id: Long, name: String)
    @Query("DELETE FROM plans WHERE id = :id") suspend fun deletePlan(id: Long)
    @Query("DELETE FROM plans") suspend fun deleteAll()

    @Insert suspend fun insert(function: FunctionEntity): Long
    @Update suspend fun update(function: FunctionEntity)
    @Query("SELECT * FROM functions WHERE id = :id") suspend fun function(id: Long): FunctionEntity?
    @Query("SELECT COUNT(*) FROM functions WHERE plan_id = :planId") suspend fun functionCount(planId: Long): Int
    @Query("SELECT COALESCE(MAX(position), -1) FROM functions WHERE plan_id = :planId") suspend fun lastPosition(planId: Long): Int
    @Query("DELETE FROM functions WHERE id = :id") suspend fun deleteFunction(id: Long)

    @Insert suspend fun insert(household: HouseholdEntity): Long
    @Update suspend fun update(household: HouseholdEntity)
    @Query("SELECT * FROM households WHERE id = :id") suspend fun household(id: Long): HouseholdEntity?
    @Query("DELETE FROM households WHERE id = :id") suspend fun deleteHousehold(id: Long)

    @Insert suspend fun insertInvitations(invitations: List<InvitationEntity>)
    @Update suspend fun update(invitation: InvitationEntity)
    @Query("SELECT * FROM invitations WHERE household_id = :householdId")
    suspend fun invitations(householdId: Long): List<InvitationEntity>
    @Query("SELECT * FROM invitations WHERE household_id = :householdId AND function_id = :functionId")
    suspend fun invitation(householdId: Long, functionId: Long): InvitationEntity?
    @Query("DELETE FROM invitations WHERE household_id = :householdId AND function_id = :functionId")
    suspend fun deleteInvitation(householdId: Long, functionId: Long)

    @Insert suspend fun insertTables(tables: List<TableEntity>): List<Long>
    @Query("SELECT * FROM seating_tables WHERE id = :id") suspend fun table(id: Long): TableEntity?
    @Query("SELECT COALESCE(MAX(number), 0) FROM seating_tables WHERE function_id = :functionId")
    suspend fun lastTableNumber(functionId: Long): Int
    @Query("UPDATE seating_tables SET seats = MAX(1, MIN(:max, seats + :change)) WHERE id = :id")
    suspend fun changeSeats(id: Long, change: Int, max: Int)
    @Query("DELETE FROM seating_tables WHERE id = :id") suspend fun deleteTable(id: Long)

    @Insert suspend fun insertSeatings(seatings: List<SeatingEntity>)
    @Update suspend fun update(seating: SeatingEntity)
    @Query("SELECT * FROM seatings WHERE household_id = :householdId AND function_id = :functionId ORDER BY table_id")
    suspend fun seatings(householdId: Long, functionId: Long): List<SeatingEntity>
    @Query("DELETE FROM seatings WHERE table_id = :tableId AND household_id = :householdId")
    suspend fun deleteSeating(tableId: Long, householdId: Long)

    @Insert suspend fun insert(cost: CostEntity): Long
    @Update suspend fun update(cost: CostEntity)
    @Query("DELETE FROM costs WHERE id = :id") suspend fun deleteCost(id: Long)
    @Insert suspend fun insertPayments(payments: List<PaymentEntity>)
    @Query("DELETE FROM payments WHERE id = :id") suspend fun deletePayment(id: Long)

    @Insert suspend fun insertTasks(tasks: List<TaskEntity>)
    @Update suspend fun update(task: TaskEntity)
    @Query("UPDATE tasks SET done = :done WHERE id = :id") suspend fun setDone(id: Long, done: Boolean)
    @Query("DELETE FROM tasks WHERE id = :id") suspend fun deleteTask(id: Long)

    @Insert suspend fun insertGifts(gifts: List<GiftEntity>)
    @Update suspend fun update(gift: GiftEntity)
    @Query("UPDATE gifts SET thanked = :thanked WHERE id = :id") suspend fun setThanked(id: Long, thanked: Boolean)
    @Query("DELETE FROM gifts WHERE id = :id") suspend fun deleteGift(id: Long)
}

class Converters {
    @TypeConverter fun toDate(day: Long?): LocalDate? = day?.let(LocalDate::ofEpochDay)
    @TypeConverter fun fromDate(date: LocalDate?): Long? = date?.toEpochDay()
}

@Database(
    entities = [
        PlanEntity::class, FunctionEntity::class, HouseholdEntity::class, InvitationEntity::class, TableEntity::class,
        SeatingEntity::class, CostEntity::class, PaymentEntity::class, TaskEntity::class, GiftEntity::class,
    ],
    version = 2,
    // Version 2 added gifts.
    autoMigrations = [AutoMigration(1, 2)],
)
@TypeConverters(Converters::class)
abstract class AppDatabase : RoomDatabase() {
    abstract fun plans(): PlanDao
}
