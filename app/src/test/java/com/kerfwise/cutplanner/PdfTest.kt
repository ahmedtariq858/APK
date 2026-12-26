package com.kerfwise.cutplanner

import android.graphics.Bitmap
import android.graphics.Canvas
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [36])
class PdfTest {
    /** Robolectric has no PDF writer, so the same page drawing goes to pictures in app/build/pdf. */
    private fun write(name: String, p: Project) {
        val pages = ArrayList<Bitmap>()
        PlanPages(p, Optimizer(p, 500).solve()) {
            Bitmap.createBitmap(PAGE_W, PAGE_H, Bitmap.Config.ARGB_8888).also { b -> b.eraseColor(-1); pages += b }.let(::Canvas)
        }.draw()
        assertTrue(pages.isNotEmpty())
        File("build/pdf").mkdirs()
        pages.forEachIndexed { i, b -> File("build/pdf/$name-${i + 1}.png").outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 100, it) } }
    }

    @Test fun sheetPlanWithManyPages() = write("sheets", Project(
        name = "Kitchen", material = Material.SHEET, unit = LengthUnit.INCH, kerf = PER_INCH / 8, trim = PER_INCH / 4,
        stock = listOf(Stock(name = "Birch ply", length = 96 * PER_INCH, width = 48 * PER_INCH)),
        parts = List(30) { Part(name = "Panel ${it + 1}", length = (10L + it) * PER_INCH, width = (6L + it / 2) * PER_INCH, qty = 3) } +
            Part(name = "Too long", length = 200 * PER_INCH, width = PER_INCH, qty = 1)))

    @Test fun barPlan() = write("bars", Project(
        name = "Gate", material = Material.BAR, unit = LengthUnit.MM, kerf = 3 * PER_MM, trim = 5 * PER_MM,
        stock = listOf(Stock(name = "Pipe", length = 6000 * PER_MM, width = 1)),
        parts = listOf(Part(name = "Rail", length = 1750 * PER_MM, width = 1, qty = 4), Part(name = "Post", length = 1200 * PER_MM, width = 1, qty = 3))))
}
