package io.github.ahmedtariq858.coverdate.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import io.github.ahmedtariq858.coverdate.TestApp
import io.github.ahmedtariq858.coverdate.data.db.AppDatabase
import io.github.ahmedtariq858.coverdate.domain.BackupException
import io.github.ahmedtariq858.coverdate.domain.BackupException.Reason
import io.github.ahmedtariq858.coverdate.domain.Category
import io.github.ahmedtariq858.coverdate.domain.Item
import io.github.ahmedtariq858.coverdate.domain.ThemeMode
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.time.LocalDate
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream

@RunWith(RobolectricTestRunner::class)
@Config(application = TestApp::class, sdk = [26, 36])
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class DataTest {
    private val context: Context = ApplicationProvider.getApplicationContext()
    private val today = LocalDate.of(2026, 12, 27)
    private lateinit var db: AppDatabase
    private lateinit var photos: PhotoStore
    private lateinit var repo: RoomItemRepository
    private lateinit var backup: ZipBackupRepository

    @Before fun setUp() {
        db = Room.inMemoryDatabaseBuilder(context, AppDatabase::class.java).build()
        photos = PhotoStore(context)
        photos.folder.listFiles()?.forEach { it.delete() }
        repo = RoomItemRepository(db, photos) { today }
        backup = ZipBackupRepository(repo, photos, context.cacheDir)
    }

    @After fun tearDown() = db.close()

    private fun picture(width: Int = 60, height: Int = 40, gps: Boolean = false, orientation: Int = 1): Uri {
        val file = File(context.cacheDir, "in-${System.nanoTime()}.jpg")
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888).apply { eraseColor(Color.RED) }
        file.outputStream().use { bitmap.compress(Bitmap.CompressFormat.JPEG, 90, it) }
        ExifInterface(file).apply {
            setAttribute(ExifInterface.TAG_ORIENTATION, orientation.toString())
            if (gps) setLatLong(31.5, 74.3)
            saveAttributes()
        }
        return Uri.fromFile(file)
    }

    private fun item(expiry: LocalDate = today.plusDays(100), photos: List<String> = emptyList()) = Item(
        name = "Washing machine", category = Category.APPLIANCES, expiryDate = expiry,
        startDate = LocalDate.of(2026, 3, 10), brand = "Lindholm", shop = "City", serialNumber = "WM-1",
        notes = "Line 1\nLine 2 ✓", priceMinor = 49900, currency = "USD", photos = photos, reminders = setOf(30, 7),
    )

    @Test fun savesReadsUpdatesAndDeletes() = runTest {
        val name = photos.import(picture())
        val id = repo.save(item(photos = listOf(name)))
        assertEquals(item(photos = listOf(name)).copy(id = id), repo.get(id))

        repo.save(repo.get(id)!!.copy(name = "Washer", photos = emptyList(), reminders = setOf(1)))
        assertEquals("Washer", repo.observe(id).first()!!.name)
        assertEquals(setOf(1), repo.get(id)!!.reminders)
        assertFalse("removed photo file is deleted", photos.file(name).exists())

        val second = photos.import(picture())
        repo.save(repo.get(id)!!.copy(photos = listOf(second)))
        repo.delete(id)
        assertNull(repo.get(id))
        assertFalse(photos.file(second).exists())
        assertEquals(emptyList<String>(), db.items().photoNames())
    }

    @Test fun dueRemindersAreSentOnce() = runTest {
        val id = repo.save(item(expiry = today.plusDays(30)))
        val due = repo.dueReminders(today).single()
        assertEquals(id to setOf(30), due.item.id to due.daysBefore)
        repo.markNotified(due)
        assertTrue(repo.dueReminders(today).isEmpty())
        assertEquals(setOf(7), repo.dueReminders(today.plusDays(24)).single().daysBefore)
        // Editing other fields keeps the "already sent" mark.
        repo.save(repo.get(id)!!.copy(notes = "x"))
        assertTrue(repo.dueReminders(today).isEmpty())
    }

    @Test fun photosAreResizedRotatedAndLoseLocation() = runTest {
        val name = photos.import(picture(3000, 1500, gps = true, orientation = ExifInterface.ORIENTATION_ROTATE_90))
        val exif = ExifInterface(photos.file(name))
        assertNull(exif.latLong)
        val b = BitmapFactory.decodeFile(photos.file(name).path)
        assertEquals(2048, maxOf(b.width, b.height))
        assertTrue("turned upright", b.height > b.width)
        assertNotNull(photos.load(name, 400))
        assertNull(photos.load("missing.jpg", 400))
    }

    @Test fun badPictureIsRefusedAndLeavesNoFile() = runTest {
        val file = File(context.cacheDir, "bad.jpg").apply { writeText("not a picture") }
        try {
            photos.import(Uri.fromFile(file))
            fail()
        } catch (_: IOException) {
        }
        assertEquals(0, photos.folder.listFiles()!!.size)
    }

    @Test fun unusedPhotosAreCleared() = runTest {
        val kept = photos.import(picture())
        val old = photos.import(picture())
        repo.save(item(photos = listOf(kept)))
        photos.deleteUnused(setOf(kept), olderThanMillis = -1000)
        assertTrue(photos.file(kept).exists())
        assertFalse(photos.file(old).exists())
    }

    private suspend fun export() = ByteArrayOutputStream().also { out -> backup.export { out } }.toByteArray()

    @Test fun backupRoundTrip() = runTest {
        repo.save(item(photos = listOf(photos.import(picture()))))
        repo.save(item().copy(name = "Passport", category = Category.ID_TRAVEL, startDate = null, priceMinor = null))
        val before = repo.getAll()
        val zip = export()

        repo.save(item().copy(name = "Added later"))
        assertEquals(2, backup.restore { zip.inputStream() })
        val after = repo.getAll()
        fun List<Item>.plain() = map { it.copy(id = 0, photos = emptyList()) }.sortedBy { it.name }
        assertEquals(before.plain(), after.plain())
        assertTrue(photos.file(after.first { it.photos.isNotEmpty() }.photos.single()).exists())
        assertEquals("old photos cleaned up", 1, photos.folder.listFiles()!!.size)
        assertTrue(context.cacheDir.listFiles()!!.none { it.name.startsWith("restore-") })
    }

    private fun zip(vararg entries: Pair<String, String>) = ByteArrayOutputStream().also { out ->
        ZipOutputStream(out).use { z -> entries.forEach { (n, t) -> z.putNextEntry(ZipEntry(n)); z.write(t.toByteArray()) } }
    }.toByteArray()

    private fun assertRefused(reason: Reason, bytes: ByteArray, using: ZipBackupRepository = backup) = runBlocking {
        val before = repo.getAll()
        try {
            using.restore { bytes.inputStream() }
            fail("should be refused")
        } catch (e: BackupException) {
            assertEquals(reason, e.reason)
        }
        assertEquals(before, repo.getAll())
    }

    @Test fun badBackupsChangeNothing() = runTest {
        repo.save(item(photos = listOf(photos.import(picture(800, 800)))))
        val good = export()
        val manifest = "manifest.json" to """{"app":"coverdate","formatVersion":1}"""
        assertRefused(Reason.NOT_A_BACKUP, "hello".toByteArray())
        assertRefused(Reason.NOT_A_BACKUP, zip("a.txt" to "x"))
        assertRefused(Reason.NOT_A_BACKUP, zip("manifest.json" to """{"app":"other","formatVersion":1}"""))
        assertRefused(Reason.TOO_NEW, zip("manifest.json" to """{"app":"coverdate","formatVersion":3}""", "data.json" to "{}"))
        assertRefused(Reason.DAMAGED, zip(manifest))
        assertRefused(Reason.DAMAGED, zip(manifest, "data.json" to "{ nope"))
        assertRefused(Reason.DAMAGED, zip(manifest, "data.json" to """{"items":[{"name":"A","category":"HOME","expiryDate":"2026-02-31"}]}"""))
        assertRefused(Reason.DAMAGED, good.copyOf(good.size / 2))
        assertRefused(Reason.TOO_LARGE, good, ZipBackupRepository(repo, photos, context.cacheDir, maxTotalBytes = 100))
        assertEquals(1, photos.folder.listFiles()!!.size)
    }

    @Test fun unsafePathsAreIgnored() = runTest {
        val bytes = zip(
            "../../evil.txt" to "x", "photos/../../evil.jpg" to "x",
            "manifest.json" to """{"app":"coverdate","formatVersion":1}""",
            "data.json" to """{"items":[{"name":"A","category":"NEW_KIND","expiryDate":"2027-01-01","photos":["../../evil.jpg","gone.jpg"],"reminders":[7,99]}]}""",
        )
        assertEquals(1, backup.restore { bytes.inputStream() })
        val item = repo.getAll().single()
        assertEquals(Category.OTHER, item.category)
        assertEquals(emptyList<String>(), item.photos)
        assertEquals(setOf(7), item.reminders)
        assertTrue(context.dataDir.walk().none { it.name.startsWith("evil") })
    }

    @Test fun backupContainsOnlyExpectedFiles() = runTest {
        repo.save(item(photos = listOf(photos.import(picture()))))
        val names = mutableListOf<String>()
        ZipInputStream(export().inputStream()).use { z -> while (true) names += (z.nextEntry ?: break).name }
        assertEquals(listOf("manifest.json", "data.json"), names.take(2))
        assertTrue(names[2].startsWith("photos/"))
    }

    @Test fun settingsAreKept() = runTest {
        val settings = (context as TestApp).container.settings
        settings.update { it.copy(theme = ThemeMode.DARK, reminderHour = 18, defaultReminders = emptySet(), currency = "PKR", onboarded = true, appLock = true, lastBackup = today) }
        val read = settings.settings.first()
        assertEquals(ThemeMode.DARK, read.theme)
        assertEquals(18, read.reminderHour)
        assertEquals(emptySet<Int>(), read.defaultReminders)
        assertEquals("PKR", read.currency)
        assertEquals(today, read.lastBackup)
        assertTrue(read.onboarded)
        assertTrue(read.appLock)
    }

    @Test fun renewingKeepsHistoryPhotosAndRestartsReminders() = runTest {
        val end = today.plusDays(7)
        val photo = photos.import(picture())
        val id = repo.save(item(expiry = end, photos = listOf(photo)))
        repo.markNotified(repo.dueReminders(today).single())
        repo.renew(id, end.plusYears(1))
        repo.renew(id, end.plusYears(2))
        val renewed = repo.get(id)!!
        assertEquals(end.plusYears(2), renewed.expiryDate)
        assertEquals(listOf(end.plusYears(1), end), renewed.renewals.map { it.previousExpiry })
        assertEquals(listOf(photo), renewed.photos)
        assertTrue(photos.file(photo).exists())
        assertTrue(repo.dueReminders(today).isEmpty())
        assertEquals(setOf(30), repo.dueReminders(end.plusYears(2).minusDays(30)).single().daysBefore)
        // Ordinary editing must not lose the history.
        repo.save(renewed.copy(name = "Other", renewals = emptyList()))
        assertEquals(2, repo.get(id)!!.renewals.size)
        repo.delete(id)
        assertEquals(emptyList<Item>(), repo.getAll())
    }

    @Test fun renewingToAnEarlierDateIsRefused() = runTest {
        val id = repo.save(item())
        val before = repo.get(id)
        try {
            repo.renew(id, before!!.expiryDate)
            fail()
        } catch (_: IllegalArgumentException) {
        }
        assertEquals(before, repo.get(id))
    }

    @Test fun backupKeepsRenewalHistory() = runTest {
        val id = repo.save(item())
        repo.renew(id, today.plusYears(1))
        repo.renew(id, today.plusYears(2))
        val before = repo.getAll().single()
        val zip = export()
        backup.restore { zip.inputStream() }
        assertEquals(before.renewals, repo.getAll().single().renewals)
    }

    /** Builds the trial version's database from its saved description, then opens it with this version. */
    @Test fun trialDatabaseIsUpgradedWithoutLosingAnything() = runTest {
        val name = "upgrade.db"
        context.deleteDatabase(name)
        val schema = Json.parseToJsonElement(File("schemas/${AppDatabase::class.java.name}/1.json").readText())
            .jsonObject["database"]!!.jsonObject
        context.openOrCreateDatabase(name, Context.MODE_PRIVATE, null).use { old ->
            schema["entities"]!!.jsonArray.map { it.jsonObject }.forEach { table ->
                fun sql(e: JsonObject) = e["createSql"]!!.jsonPrimitive.content
                    .replace("\${TABLE_NAME}", table["tableName"]!!.jsonPrimitive.content)
                old.execSQL(sql(table))
                table["indices"]?.jsonArray?.forEach { old.execSQL(sql(it.jsonObject)) }
            }
            schema["setupQueries"]!!.jsonArray.forEach { old.execSQL(it.jsonPrimitive.content) }
            old.execSQL("INSERT INTO items VALUES(5,'Laptop','ELECTRONICS','Acme',NULL,NULL,'Note',NULL,${today.plusDays(50).toEpochDay()},100,'USD',1,1)")
            old.execSQL("INSERT INTO photos VALUES(1,5,'a.jpg',0)")
            old.execSQL("INSERT INTO reminders VALUES(5,30,NULL)")
            old.version = 1
        }
        val upgraded = Room.databaseBuilder(context, AppDatabase::class.java, name).build()
        try {
            val repository = RoomItemRepository(upgraded, photos) { today }
            val item = repository.get(5)!!
            assertEquals("Laptop" to "Acme", item.name to item.brand)
            assertEquals(listOf("a.jpg") to setOf(30), item.photos to item.reminders)
            repository.renew(5, today.plusYears(1))
            assertEquals(1, repository.get(5)!!.renewals.size)
        } finally {
            upgraded.close()
        }
    }

    @Test fun interruptedRestoreIsCleanedUp() = runTest {
        val left = File(context.cacheDir, "restore-old").apply { mkdirs() }
        File(left, "a.jpg").writeText("x")
        val other = File(context.cacheDir, "keep.txt").apply { writeText("x") }
        backup.removeLeftovers()
        assertFalse(left.exists())
        assertTrue(other.exists())
    }

    @Test fun claimPackNameIsSafe() {
        assertEquals("CoverDate-A-B.pdf", ClaimPack.fileName("../A/ \n B?"))
        assertEquals("CoverDate-item.pdf", ClaimPack.fileName("///"))
    }

    @Test fun claimPackListsOnlyFilledDetails() {
        val lines = claimLines(item().copy(brand = "", notes = "secret"), context.resources)
        assertEquals(listOf("Shop or provider", "Started", "Ends", "Serial or policy number", "Price"), lines.map { it.first })
        assertTrue(lines.none { "secret" in it.second })
    }

    @Test fun fiveHundredItems() = runTest {
        repo.replaceAll(List(500) { item(expiry = today.plusDays(it.toLong())).copy(name = "Item $it") })
        assertEquals(500, repo.observeAll().first().size)
    }
}
