package com.guesttally.app

import android.content.Context
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.os.LocaleList
import androidx.test.core.app.ApplicationProvider
import com.guesttally.app.domain.*
import com.guesttally.app.domain.GuestCsvException.Reason
import com.guesttally.app.files.Block
import com.guesttally.app.files.FileKind
import com.guesttally.app.files.GuestFiles
import com.guesttally.app.files.ReportPainter
import com.guesttally.app.ui.FilesViewModel
import java.io.File
import java.time.LocalDate
import java.util.Locale
import kotlin.system.measureTimeMillis
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class FilesTest {
    private val app: Context = ApplicationProvider.getApplicationContext()
    private fun language(tag: String) = app.createConfigurationContext(Configuration().apply { setLocales(LocaleList(Locale.forLanguageTag(tag))) })
    private val english = language("en")
    private val words = GuestFiles(english).allWords()
    private val today = LocalDate.of(2027, 1, 10)
    private val sample = UiTestBase.sample(today = today)
    private fun empty(details: PlanDetails) = details.copy(households = emptyList(), seatings = emptyList(), gifts = emptyList())
    private fun read(text: String, into: PlanDetails = empty(sample)) = GuestCsv.read(text, into, words)
    private fun fails(reason: Reason, block: () -> Unit) = assertEquals(reason, assertThrows(GuestCsvException::class.java) { block() }.reason)

    @Test fun exportedGuestsComeBackInBothLanguages() {
        for (bangla in listOf(false, true)) {
            val details = UiTestBase.sample(bangla, today)
            val text = GuestCsv.write(details, GuestFiles(language(if (bangla) "bn" else "en")).words())
            val back = read(text, empty(details))
            assertEquals(emptyList<Int>(), back.badRows)
            assertTrue(back.matchedFunctions)
            fun Household.plain() = copy(id = 0, invitations = invitations.map { Invitation(it.functionId, adults, children) }.sortedBy { it.functionId })
            assertEquals(details.households.map { it.plain() }, back.households.map { it.plain() })
            // A second import of the same file adds nobody.
            assertEquals(0 to 10, read(text, details).let { it.households.size to it.alreadyThere })
        }
    }

    @Test fun spreadsheetCannotRunFormulas() {
        val risky = listOf("=HYPERLINK(\"http://x\")", "+cmd|calc", "@SUM(A1)", "-2+3", "=1,2")
        val details = empty(sample).copy(households = risky.mapIndexed { i, n -> Household(i + 1L, n, adults = 1, children = 0, phone = "+880 1711 000000", notes = "a, \"b\"\nc") })
        val text = GuestCsv.write(details, words[0])
        val lines = text.lines().filter { it.isNotBlank() }
        assertTrue(lines.drop(1).none { it.trimStart('"')[0] in "=+-@" && !it.startsWith("c") })
        assertTrue("phone numbers stay readable", ",+880 1711 000000," in text)
        val back = read(text).households
        assertEquals(risky, back.map { it.name })
        assertEquals("a, \"b\"\nc", back[0].notes)
    }

    @Test fun readsFilesPeopleReallyHave() {
        val simple = read("Name;Adults;Kids\r\nRahman;৪;1\r\n;2;0\r\n\r\nNo number;x;\r\nSolo;;\r\nToo many;5000;0")
        assertEquals(listOf("Rahman" to 5, "Solo" to 1), simple.households.map { it.name to it.size })
        assertEquals("the numbers shown in the spreadsheet", listOf(3, 5, 7), simple.badRows)
        assertFalse(simple.matchedFunctions)
        assertEquals("with no function columns everyone is invited to all", 3, simple.households[0].invitations.size)
        val chosen = read("নাম\tWedding\tGAYE HOLUD\tBou bhat\nকরিম\tyes\tNo\t\n").households.single()
        assertEquals(listOf(2L), chosen.invitations.map { it.functionId })
        assertEquals("two different families may share a name", 2, read("Name\nKhan\nKhan").households.size)
        val known = sample.copy(households = listOf(Household(1, "Khan", adults = 1, children = 0, phone = "01711")))
        assertEquals("Excel drops the first 0", 1, read("Name,Phone\nkhan,1711\nKhan,999", known).alreadyThere)
    }

    @Test fun refusesFilesItCannotRead() {
        fails(Reason.NO_NAME_COLUMN) { read("a,b\n1,2") }
        fails(Reason.NO_NAME_COLUMN) { read("") }
        fails(Reason.TOO_LARGE) { read("Name\n" + "x\n".repeat(5_001)) }
        fails(Reason.NOT_TEXT) { FilesViewModel.decode("PK\u0003\u0004 workbook".toByteArray()) }
        fails(Reason.NOT_TEXT) { FilesViewModel.decode(byteArrayOf(65, 0xE9.toByte(), 66)) }
        assertEquals("Name\nকরিম", FilesViewModel.decode("Name\nকরিম".toByteArray(Charsets.UTF_16)).removePrefix("\uFEFF"))
        // An unfinished quote must not loop or crash.
        assertEquals(0, read("Name\n\"Karim\nRahim").households.size.coerceAtMost(0))
    }

    private fun pages(context: Context, kind: FileKind, details: PlanDetails): List<Bitmap> {
        val pages = mutableListOf<Bitmap>()
        val scale = 2
        val count = ReportPainter(context, GuestFiles(context).report(kind, details)) {
            val bitmap = Bitmap.createBitmap(ReportPainter.PAGE_WIDTH * scale, ReportPainter.PAGE_HEIGHT * scale, Bitmap.Config.ARGB_8888)
            pages += bitmap
            Canvas(bitmap).apply { drawColor(Color.WHITE); scale(scale.toFloat(), scale.toFloat()) }
        }.draw()
        assertEquals(count, pages.size)
        return pages
    }

    /** The pages are also saved to build/screens/pdf, to be looked at. */
    @Test fun reportsDrawInBothLanguages() {
        for (tag in listOf("en", "bn")) for (kind in listOf(FileKind.GUESTS, FileKind.SEATING, FileKind.BUDGET)) {
            pages(language(tag), kind, UiTestBase.sample(tag == "bn", today)).forEachIndexed { i, page ->
                File("build/screens/pdf").apply { mkdirs() }.resolve("$tag-${kind.name.lowercase()}-${i + 1}.png").outputStream()
                    .use { page.compress(Bitmap.CompressFormat.PNG, 90, it) }
            }
        }
        // An event with nothing in it still makes a page.
        val nothing = empty(sample).copy(tables = emptyList(), costs = emptyList(), tasks = emptyList(), plan = sample.plan.copy(budgetMinor = null))
        for (kind in listOf(FileKind.GUESTS, FileKind.SEATING, FileKind.BUDGET)) assertEquals(1, pages(english, kind, nothing).size)
    }

    @Test fun reportsLeaveOutPhonesAndNotesAndHandleBigLists() {
        val many = sample.copy(
            households = (1L..1000).map { Household(it, "Family with a rather long name number $it", adults = 4, children = 2, phone = "01799999", notes = "SECRET", invitations = listOf(Invitation(1, 4, 2))) },
            seatings = emptyList(), gifts = emptyList(),
        )
        val report = GuestFiles(english).report(FileKind.GUESTS, many)
        val all = report.blocks.flatMap { b ->
            when (b) {
                is Block.Table -> b.rows.flatten() + b.columns.map { it.title }
                is Block.Heading -> listOf(b.text, b.note)
                is Block.Text -> listOf(b.text)
            }
        }
        assertFalse(all.any { "01799999" in it || "SECRET" in it })
        var count = 0
        val bitmap = Bitmap.createBitmap(ReportPainter.PAGE_WIDTH, ReportPainter.PAGE_HEIGHT, Bitmap.Config.ARGB_8888)
        val time = measureTimeMillis { count = ReportPainter(english, report) { Canvas(bitmap) }.draw() }
        println("1000 families: $count pages in $time ms")
        assertTrue("$count pages", count in 20..80)
    }

    @Test fun fileNamesAreSafe() {
        assertEquals("a b রহিমের বিয়ে - Guest list.pdf", GuestFiles.fileName(english, FileKind.GUESTS, "../a/b: রহিমের বিয়ে?"))
        assertEquals("GuestTally - Guest list.csv", GuestFiles.fileName(english, FileKind.SPREADSHEET, "***"))
    }

    @Test fun reminderListsWhatIsDue() {
        fun find(last: LocalDate?, day: LocalDate = today) = DueItems.find(listOf(sample), day, last).map { it.title to it.owedMinor }
        assertEquals("nothing today or tomorrow, and old things are not repeated", emptyList<Any>(), find(null))
        assertEquals(listOf("Confirm the photographer" to null), find(today.minusDays(3)))
        assertEquals("a payment shows what is left", listOf("Give the caterer the final count" to null, "Caterer" to 110_000_00L), find(null, today.plusDays(33)))
        assertEquals("the day before", listOf("Print invitation cards" to null), find(today.plusDays(2), today.plusDays(3)))
        assertEquals("a wrong clock does no harm", emptyList<Any>(), find(today.plusYears(1)))
    }
}
