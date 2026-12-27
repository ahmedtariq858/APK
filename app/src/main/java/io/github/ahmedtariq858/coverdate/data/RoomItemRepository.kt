package io.github.ahmedtariq858.coverdate.data

import androidx.room.withTransaction
import io.github.ahmedtariq858.coverdate.data.db.AppDatabase
import io.github.ahmedtariq858.coverdate.data.db.ItemDao
import io.github.ahmedtariq858.coverdate.data.db.ItemEntity
import io.github.ahmedtariq858.coverdate.data.db.ItemWithDetails
import io.github.ahmedtariq858.coverdate.data.db.PhotoEntity
import io.github.ahmedtariq858.coverdate.data.db.ReminderEntity
import io.github.ahmedtariq858.coverdate.domain.Category
import io.github.ahmedtariq858.coverdate.domain.DueReminder
import io.github.ahmedtariq858.coverdate.domain.Item
import io.github.ahmedtariq858.coverdate.domain.ItemRepository
import io.github.ahmedtariq858.coverdate.domain.Reminder
import io.github.ahmedtariq858.coverdate.domain.ReminderRules
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import java.time.LocalDate

class RoomItemRepository(
    private val db: AppDatabase,
    private val photoStore: PhotoStore,
    private val today: () -> LocalDate = LocalDate::now,
) : ItemRepository {
    private val dao = db.items()

    override fun observeAll(): Flow<List<Item>> = dao.observeAll().map { list -> list.map { it.toItem() } }

    override fun observe(id: Long): Flow<Item?> = dao.observe(id).map { it?.toItem() }

    override suspend fun get(id: Long): Item? = dao.get(id)?.toItem()

    override suspend fun save(item: Item): Long {
        val date = today()
        var removed: List<String> = emptyList()
        val id = db.withTransaction {
            val old = if (item.id == 0L) null else dao.get(item.id)
            val now = System.currentTimeMillis()
            val id = if (old == null) {
                dao.insert(item.toEntity(0, now, now))
            } else {
                dao.update(item.toEntity(item.id, old.item.createdAt, now))
                item.id
            }
            removed = old?.photos.orEmpty().map { it.fileName } - item.photos.toSet()
            dao.deletePhotos(id)
            dao.deleteReminders(id)
            dao.insertDetails(id, item, old?.reminders.orEmpty(), date)
            id
        }
        // Files go last: if the database write failed, no photo has been lost.
        photoStore.delete(removed)
        return id
    }

    override suspend fun delete(id: Long) {
        val photos = dao.get(id)?.photos.orEmpty().map { it.fileName }
        dao.delete(id)
        photoStore.delete(photos)
    }

    override suspend fun dueReminders(today: LocalDate): List<DueReminder> = dao.getAll().mapNotNull { row ->
        val due = row.reminders.filter {
            ReminderRules.isDue(Reminder(it.daysBefore, it.notifiedFor), row.item.expiryDate, today)
        }
        if (due.isEmpty()) null else DueReminder(row.toItem(), due.map { it.daysBefore }.toSet())
    }

    override suspend fun markNotified(due: DueReminder) =
        dao.markNotified(due.item.id, due.item.expiryDate, due.daysBefore)

    suspend fun getAll(): List<Item> = dao.getAll().map { it.toItem() }

    /** Swaps every item in one transaction. Used by restore. */
    suspend fun replaceAll(items: List<Item>) {
        val date = today()
        val oldPhotos = dao.photoNames()
        db.withTransaction {
            dao.deleteAll()
            items.forEach { item ->
                val now = System.currentTimeMillis()
                val id = dao.insert(item.toEntity(0, now, now))
                dao.insertDetails(id, item, emptyList(), date)
            }
        }
        photoStore.delete(oldPhotos - items.flatMap { it.photos }.toSet())
    }

    suspend fun removeUnusedPhotos() = photoStore.deleteUnused(dao.photoNames().toSet())
}

private suspend fun ItemDao.insertDetails(
    id: Long,
    item: Item,
    old: List<ReminderEntity>,
    today: LocalDate,
) {
    insertPhotos(item.photos.mapIndexed { index, name -> PhotoEntity(itemId = id, fileName = name, position = index) })
    val previous = old.map { Reminder(it.daysBefore, it.notifiedFor) }
    insertReminders(
        ReminderRules.onSave(item.reminders, item.expiryDate, previous, today)
            .map { ReminderEntity(id, it.daysBefore, it.notifiedFor) },
    )
}

private fun Item.toEntity(id: Long, createdAt: Long, updatedAt: Long) = ItemEntity(
    id = id,
    name = name,
    category = category.name,
    brand = brand.ifBlank { null },
    shop = shop.ifBlank { null },
    serialNumber = serialNumber.ifBlank { null },
    notes = notes.ifBlank { null },
    startDate = startDate,
    expiryDate = expiryDate,
    priceMinor = priceMinor,
    currency = currency,
    createdAt = createdAt,
    updatedAt = updatedAt,
)

private fun ItemWithDetails.toItem() = Item(
    id = item.id,
    name = item.name,
    category = Category.entries.find { it.name == item.category } ?: Category.OTHER,
    expiryDate = item.expiryDate,
    startDate = item.startDate,
    brand = item.brand.orEmpty(),
    shop = item.shop.orEmpty(),
    serialNumber = item.serialNumber.orEmpty(),
    notes = item.notes.orEmpty(),
    priceMinor = item.priceMinor,
    currency = item.currency,
    photos = photos.sortedBy { it.position }.map { it.fileName },
    reminders = reminders.map { it.daysBefore }.toSet(),
)
