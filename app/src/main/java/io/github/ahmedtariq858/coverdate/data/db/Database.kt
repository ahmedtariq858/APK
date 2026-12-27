package io.github.ahmedtariq858.coverdate.data.db

import androidx.room.AutoMigration
import androidx.room.ColumnInfo
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Embedded
import androidx.room.Entity
import androidx.room.ForeignKey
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
import kotlinx.coroutines.flow.Flow
import java.time.LocalDate

@Entity(tableName = "items", indices = [Index("expiry_date")])
data class ItemEntity(
    @PrimaryKey(autoGenerate = true) val id: Long,
    val name: String,
    val category: String,
    val brand: String?,
    val shop: String?,
    @ColumnInfo(name = "serial_number") val serialNumber: String?,
    val notes: String?,
    @ColumnInfo(name = "start_date") val startDate: LocalDate?,
    @ColumnInfo(name = "expiry_date") val expiryDate: LocalDate,
    @ColumnInfo(name = "price_minor") val priceMinor: Long?,
    val currency: String?,
    @ColumnInfo(name = "created_at") val createdAt: Long,
    @ColumnInfo(name = "updated_at") val updatedAt: Long,
)

@Entity(
    tableName = "photos",
    foreignKeys = [ForeignKey(ItemEntity::class, ["id"], ["item_id"], onDelete = ForeignKey.CASCADE)],
    indices = [Index("item_id")],
)
data class PhotoEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    @ColumnInfo(name = "item_id") val itemId: Long,
    @ColumnInfo(name = "file_name") val fileName: String,
    val position: Int,
)

@Entity(
    tableName = "reminders",
    primaryKeys = ["item_id", "days_before"],
    foreignKeys = [ForeignKey(ItemEntity::class, ["id"], ["item_id"], onDelete = ForeignKey.CASCADE)],
)
data class ReminderEntity(
    @ColumnInfo(name = "item_id") val itemId: Long,
    @ColumnInfo(name = "days_before") val daysBefore: Int,
    @ColumnInfo(name = "notified_for") val notifiedFor: LocalDate?,
)

@Entity(
    tableName = "renewals",
    foreignKeys = [ForeignKey(ItemEntity::class, ["id"], ["item_id"], onDelete = ForeignKey.CASCADE)],
    indices = [Index("item_id")],
)
data class RenewalEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    @ColumnInfo(name = "item_id") val itemId: Long,
    @ColumnInfo(name = "previous_expiry") val previousExpiry: LocalDate,
    @ColumnInfo(name = "new_expiry") val newExpiry: LocalDate,
    @ColumnInfo(name = "renewed_on") val renewedOn: LocalDate,
)

data class ItemWithDetails(
    @Embedded val item: ItemEntity,
    @Relation(parentColumn = "id", entityColumn = "item_id") val photos: List<PhotoEntity>,
    @Relation(parentColumn = "id", entityColumn = "item_id") val reminders: List<ReminderEntity>,
    @Relation(parentColumn = "id", entityColumn = "item_id") val renewals: List<RenewalEntity>,
)

@Dao
interface ItemDao {
    @Transaction
    @Query("SELECT * FROM items ORDER BY expiry_date, id")
    fun observeAll(): Flow<List<ItemWithDetails>>

    @Transaction
    @Query("SELECT * FROM items ORDER BY expiry_date, id")
    suspend fun getAll(): List<ItemWithDetails>

    @Transaction
    @Query("SELECT * FROM items WHERE id = :id")
    fun observe(id: Long): Flow<ItemWithDetails?>

    @Transaction
    @Query("SELECT * FROM items WHERE id = :id")
    suspend fun get(id: Long): ItemWithDetails?

    @Insert suspend fun insert(item: ItemEntity): Long
    @Insert suspend fun insertAll(items: List<ItemEntity>): List<Long>
    @Update suspend fun update(item: ItemEntity): Int
    @Insert suspend fun insertPhotos(photos: List<PhotoEntity>)
    @Insert suspend fun insertReminders(reminders: List<ReminderEntity>)

    @Insert suspend fun insertRenewals(renewals: List<RenewalEntity>)

    @Query("DELETE FROM photos WHERE item_id = :itemId") suspend fun deletePhotos(itemId: Long)
    @Query("DELETE FROM reminders WHERE item_id = :itemId") suspend fun deleteReminders(itemId: Long)
    @Query("DELETE FROM items WHERE id = :id") suspend fun delete(id: Long)
    @Query("DELETE FROM items") suspend fun deleteAll()
    @Query("SELECT file_name FROM photos") suspend fun photoNames(): List<String>

    @Query("UPDATE reminders SET notified_for = :expiry WHERE item_id = :itemId AND days_before IN (:days)")
    suspend fun markNotified(itemId: Long, expiry: LocalDate, days: Set<Int>)
}

class Converters {
    @TypeConverter fun toDate(day: Long?): LocalDate? = day?.let(LocalDate::ofEpochDay)
    @TypeConverter fun fromDate(date: LocalDate?): Long? = date?.toEpochDay()
}

@Database(
    entities = [ItemEntity::class, PhotoEntity::class, ReminderEntity::class, RenewalEntity::class],
    version = 2,
    // Version 1 was the trial. Version 2 only adds the renewals table, so Room can write the upgrade itself.
    autoMigrations = [AutoMigration(from = 1, to = 2)],
)
@TypeConverters(Converters::class)
abstract class AppDatabase : RoomDatabase() {
    abstract fun items(): ItemDao
}
