package io.github.ahmedtariq858.coverdate.data

import android.graphics.BitmapFactory
import io.github.ahmedtariq858.coverdate.domain.BackupException
import io.github.ahmedtariq858.coverdate.domain.BackupException.Reason
import io.github.ahmedtariq858.coverdate.domain.BackupRepository
import io.github.ahmedtariq858.coverdate.domain.Category
import io.github.ahmedtariq858.coverdate.domain.Item
import io.github.ahmedtariq858.coverdate.domain.ReminderRules
import io.github.ahmedtariq858.coverdate.domain.Renewal
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.SerializationException
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.time.DateTimeException
import java.time.LocalDate
import java.util.UUID
import java.util.zip.ZipEntry
import java.util.zip.ZipException
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream

@Serializable
private data class Manifest(val app: String, val formatVersion: Int)

@Serializable
private data class BackupData(val items: List<BackupItem>)

@Serializable
private data class BackupItem(
    val name: String,
    val category: String,
    val expiryDate: String,
    val startDate: String? = null,
    val brand: String = "",
    val shop: String = "",
    val serialNumber: String = "",
    val notes: String = "",
    val priceMinor: Long? = null,
    val currency: String? = null,
    val photos: List<String> = emptyList(),
    val reminders: List<Int> = emptyList(),
    val renewals: List<BackupRenewal> = emptyList(),
)

@Serializable
private data class BackupRenewal(val previousExpiry: String, val newExpiry: String, val renewedOn: String)

/** Writes and reads the backup ZIP: manifest.json, data.json and a photos folder. */
class ZipBackupRepository(
    private val items: RoomItemRepository,
    private val photoStore: PhotoStore,
    private val cacheDir: File,
    private val maxTotalBytes: Long = 2L * 1024 * 1024 * 1024,
) : BackupRepository {
    private val json = Json { ignoreUnknownKeys = true }

    override suspend fun export(open: () -> OutputStream): Int = withContext(Dispatchers.IO) {
        val all = items.getAll()
        ZipOutputStream(open().buffered()).use { zip ->
            zip.putNextEntry(ZipEntry(MANIFEST))
            zip.write(json.encodeToString(Manifest(APP, FORMAT_VERSION)).toByteArray())
            zip.putNextEntry(ZipEntry(DATA))
            zip.write(json.encodeToString(BackupData(all.map { it.toBackup() })).toByteArray())
            all.flatMap { it.photos }.distinct().map(photoStore::file).filter { it.exists() }.forEach { file ->
                zip.putNextEntry(ZipEntry(PHOTOS + file.name))
                file.inputStream().use { it.copyTo(zip) }
            }
        }
        all.size
    }

    override suspend fun restore(open: () -> InputStream): Int = withContext(Dispatchers.IO) {
        val temp = File(cacheDir, "$TEMP${UUID.randomUUID()}").apply { mkdirs() }
        val moved = mutableListOf<String>()
        var finished = false
        try {
            unzip(open, temp)
            val restored = readItems(temp).map { item ->
                // New names, so restoring never overwrites a photo that is still in use.
                val photos = item.photos.mapNotNull { name ->
                    val source = File(temp, name)
                    if (!isPicture(source)) return@mapNotNull null
                    photoStore.newName().also {
                        moved += it
                        source.copyTo(photoStore.file(it))
                    }
                }
                item.copy(photos = photos)
            }
            items.replaceAll(restored)
            finished = true
            restored.size
        } finally {
            if (!finished) photoStore.delete(moved)
            temp.deleteRecursively()
        }
    }

    /** Clears folders left behind if the app was closed during a restore. Call only at app start. */
    override suspend fun removeLeftovers() = withContext(Dispatchers.IO) {
        cacheDir.listFiles().orEmpty().filter { it.name.startsWith(TEMP) }.forEach { it.deleteRecursively() }
    }

    private fun unzip(open: () -> InputStream, target: File) {
        var total = 0L
        var entries = 0
        try {
            ZipInputStream(open().buffered()).use { zip ->
                while (true) {
                    val entry = zip.nextEntry ?: break
                    if (++entries > MAX_ENTRIES) throw BackupException(Reason.TOO_LARGE)
                    // Only exact, expected names are written, so a path like ../../x cannot escape.
                    val name = when {
                        entry.name == MANIFEST || entry.name == DATA -> entry.name
                        PHOTO_ENTRY.matches(entry.name) -> entry.name.removePrefix(PHOTOS)
                        else -> continue
                    }
                    File(target, name).outputStream().use { out ->
                        val buffer = ByteArray(64 * 1024)
                        while (true) {
                            val count = zip.read(buffer)
                            if (count < 0) break
                            total += count
                            if (total > maxTotalBytes) throw BackupException(Reason.TOO_LARGE)
                            out.write(buffer, 0, count)
                        }
                    }
                }
            }
        } catch (e: ZipException) {
            throw BackupException(Reason.DAMAGED, e)
        } catch (e: java.io.EOFException) {
            throw BackupException(Reason.DAMAGED, e)
        } catch (e: IllegalArgumentException) {
            throw BackupException(Reason.DAMAGED, e)
        }
        if (entries == 0) throw BackupException(Reason.NOT_A_BACKUP)
    }

    private fun readItems(folder: File): List<Item> {
        val manifestFile = File(folder, MANIFEST)
        val dataFile = File(folder, DATA)
        if (!manifestFile.exists()) throw BackupException(Reason.NOT_A_BACKUP)
        if (manifestFile.length() > MAX_JSON || dataFile.length() > MAX_JSON) throw BackupException(Reason.TOO_LARGE)
        try {
            val manifest = json.decodeFromString<Manifest>(manifestFile.readText())
            if (manifest.app != APP) throw BackupException(Reason.NOT_A_BACKUP)
            if (manifest.formatVersion > FORMAT_VERSION) throw BackupException(Reason.TOO_NEW)
            if (!dataFile.exists()) throw BackupException(Reason.DAMAGED)
            return json.decodeFromString<BackupData>(dataFile.readText()).items.map { it.toItem() }
        } catch (e: SerializationException) {
            throw BackupException(Reason.DAMAGED, e)
        } catch (e: DateTimeException) {
            throw BackupException(Reason.DAMAGED, e)
        } catch (e: IOException) {
            throw BackupException(Reason.DAMAGED, e)
        }
    }

    private fun isPicture(file: File): Boolean {
        if (!file.exists()) return false
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(file.path, bounds)
        return bounds.outWidth > 0
    }

    private fun Item.toBackup() = BackupItem(
        name, category.name, expiryDate.toString(), startDate?.toString(),
        brand, shop, serialNumber, notes, priceMinor, currency, photos, reminders.sorted(),
        renewals.map { BackupRenewal(it.previousExpiry.toString(), it.newExpiry.toString(), it.renewedOn.toString()) },
    )

    private fun BackupItem.toItem() = Item(
        name = name.trim().take(Item.MAX_NAME_LENGTH).ifEmpty { throw BackupException(Reason.DAMAGED) },
        category = Category.entries.find { it.name == category } ?: Category.OTHER,
        expiryDate = LocalDate.parse(expiryDate),
        startDate = startDate?.let(LocalDate::parse),
        brand = brand,
        shop = shop,
        serialNumber = serialNumber,
        notes = notes,
        priceMinor = priceMinor?.takeIf { it >= 0 },
        currency = currency,
        photos = photos.filter { PHOTO_ENTRY.matches(PHOTOS + it) }.distinct().take(Item.MAX_PHOTOS),
        reminders = reminders.filter { it in ReminderRules.CHOICES }.toSet(),
        renewals = renewals.map {
            Renewal(LocalDate.parse(it.previousExpiry), LocalDate.parse(it.newExpiry), LocalDate.parse(it.renewedOn))
        },
    )

    private companion object {
        const val TEMP = "restore-"
        const val APP = "coverdate"

        /** 2 added renewals. Version 1 files can still be restored. */
        const val FORMAT_VERSION = 2
        const val MANIFEST = "manifest.json"
        const val DATA = "data.json"
        const val PHOTOS = "photos/"
        const val MAX_ENTRIES = 100_000
        const val MAX_JSON = 50L * 1024 * 1024
        val PHOTO_ENTRY = Regex("photos/[A-Za-z0-9-]{1,64}\\.jpg")
    }
}
