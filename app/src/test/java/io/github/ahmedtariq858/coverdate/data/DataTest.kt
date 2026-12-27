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
        assertRefused(Reason.TOO_NEW, zip("manifest.json" to """{"app":"coverdate","formatVersion":2}""", "data.json" to "{}"))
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
        settings.update { it.copy(theme = ThemeMode.DARK, reminderHour = 18, defaultReminders = emptySet(), currency = "PKR", onboarded = true, lastBackup = today) }
        val read = settings.settings.first()
        assertEquals(ThemeMode.DARK, read.theme)
        assertEquals(18, read.reminderHour)
        assertEquals(emptySet<Int>(), read.defaultReminders)
        assertEquals("PKR", read.currency)
        assertEquals(today, read.lastBackup)
        assertTrue(read.onboarded)
    }

    @Test fun fiveHundredItems() = runTest {
        repo.replaceAll(List(500) { item(expiry = today.plusDays(it.toLong())).copy(name = "Item $it") })
        assertEquals(500, repo.observeAll().first().size)
    }
}
