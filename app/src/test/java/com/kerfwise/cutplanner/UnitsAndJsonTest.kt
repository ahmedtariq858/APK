package com.kerfwise.cutplanner

import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class UnitsAndJsonTest {
    @Test fun parsesCommonWaysOfWritingLengths() {
        val i = LengthUnit.INCH
        assertEquals(PER_INCH * 47 / 2, i.parse("23 1/2"))
        assertEquals(PER_INCH * 47 / 2, i.parse("23-1/2\""))
        assertEquals(PER_INCH * 47 / 2, i.parse("23,5"))
        assertEquals(PER_INCH * 3 / 4, i.parse("3/4"))
        assertEquals(PER_INCH * 96, i.parse("8'"))
        assertEquals(PER_INCH * 201 / 2, i.parse("8' 4 1/2\""))
        assertEquals(1920L, LengthUnit.MM.parse("3"))
        assertEquals(LengthUnit.MM.parse("605"), LengthUnit.CM.parse("60.5"))
        for (bad in listOf("", "abc", "1/0", "-5", "1.2.3", "'", "99999999")) assertNull(bad, i.parse(bad))
    }

    @Test fun formattingRoundTrips() {
        for (n in 1L..2000L) assertEquals(n * 254, LengthUnit.INCH.parse(LengthUnit.INCH.format(n * 254)))
        for (n in 1L..2000L) assertEquals(n * 64, LengthUnit.MM.parse(LengthUnit.MM.format(n * 64)))
        assertEquals("600", LengthUnit.MM.format(600 * PER_MM))
        assertEquals("23 1/2", LengthUnit.INCH.format(PER_INCH * 47 / 2))
    }

    @Test fun jsonRoundTrips() {
        val p = Project(name = "Shelf \"A\"", material = Material.SHEET, unit = LengthUnit.INCH, kerf = 2032, trim = 5,
            stock = listOf(Stock(name = "ply", length = 9, width = 8), Stock(name = "b", length = 9, width = 8, qty = 2, price = 4.5, binId = "x")),
            parts = listOf(Part(name = "side", length = 5, width = 4, qty = 2, canRotate = false)), finished = true)
        val d = AppData(listOf(p), listOf(Offcut(material = Material.BAR, label = "l", length = 4, width = 1, fromProject = p.id)))
        assertEquals(d, Json.decode(Json.encode(d)))
    }

    @Test fun partCodes() = assertEquals(listOf("A", "Z", "AA", "AZ", "BA"), listOf(0, 25, 26, 51, 52).map(::partCode))
}
