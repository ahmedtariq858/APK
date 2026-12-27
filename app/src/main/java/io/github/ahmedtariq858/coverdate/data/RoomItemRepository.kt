package io.github.ahmedtariq858.coverdate.data

import androidx.room.withTransaction
import io.github.ahmedtariq858.coverdate.data.db.AppDatabase
import io.github.ahmedtariq858.coverdate.data.db.ItemDao
import io.github.ahmedtariq858.coverdate.data.db.ItemEntity
import io.github.ahmedtariq858.coverdate.data.db.ItemWithDetails
import io.github.ahmedtariq858.coverdate.data.db.PhotoEntity
import io.github.ahmedtariq858.coverdate.data.db.ReminderEntity
import io.github.ahmedtariq858.coverdate.data.db.RenewalEntity
import io.github.ahmedtariq858.coverdate.domain.Category
import io.github.ahmedtariq858.coverdate.domain.DueReminder
import io.github.ahmedtariq858.coverdate.domain.Item
import io.github.ahmedtariq858.coverdate.domain.ItemRepository
import io.github.ahmedtariq858.coverdate.domain.Reminder
import io.github.ahmedtariq858.coverdate.domain.ReminderRules
import io.github.ahmedtariq858.coverdate.domain.Renewal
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
            dao.insertPhotos(item.photoEntities(id))
            dao.insertReminders(item.reminderEntities(id, old?.reminders.orEmpty(), date))
            id
        }
        // Files go last: if the database write failed, no photo has been lost.
        photoStore.delete(removed)
        return id
    }

    override suspend fun renew(id: Long, newExpiry: LocalDate) {
        val date = today()
        db.withTransaction {
            val old = dao.get(id) ?: return@withTransaction
            require(newExpiry.isAfter(old.item.expiryDate))
            dao.update(old.item.copy(expiryDate = newExpiry, updatedAt = System.currentTimeMillis()))
            dao.insertRenewals(listOf(RenewalEntity(0, id, old.item.expiryDate, newExpiry, date)))
            dao.deleteReminders(id)
            dao.insertReminders(old.toItem().copy(expiryDate = newExpiry).reminderEntities(id, old.reminders, date))
        }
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
            val now = System.currentTimeMillis()
            // Whole lists at once: much faster than item by item for a large backup.
            val saved = dao.insertAll(items.map { it.toEntity(0, now, now) }).zip(items)
            dao.insertPhotos(saved.flatMap { (id, item) -> item.photoEntities(id) })
            dao.insertReminders(saved.flatMap { (id, item) -> item.reminderEntities(id, emptyList(), date) })
            // Oldest first, so the newest has the highest id.
            dao.insertRenewals(
                saved.flatMap { (id, item) ->
                    item.renewals.reversed().map { RenewalEntity(0, id, it.previousExpiry, it.newExpiry, it.renewedOn) }
                },
            )
        }
        photoStore.delete(oldPhotos - items.flatMap { it.photos }.toSet())
    }

    suspend fun removeUnusedPhotos() = photoStore.deleteUnused(dao.photoNames().toSet())
}

private fun Item.photoEntities(id: Long) =
    photos.mapIndexed { index, name -> PhotoEntity(itemId = id, fileName = name, position = index) }

private fun Item.reminderEntities(id: Long, old: List<ReminderEntity>, today: LocalDate): List<ReminderEntity> {
    val previous = old.map { Reminder(it.daysBefore, it.notifiedFor) }
    return ReminderRules.onSave(reminders, expiryDate, previous, today)
        .map { ReminderEntity(id, it.daysBefore, it.notifiedFor) }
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
    renewals = renewals.sortedByDescending { it.id }.map { Renewal(it.previousExpiry, it.newExpiry, it.renewedOn) },
)
