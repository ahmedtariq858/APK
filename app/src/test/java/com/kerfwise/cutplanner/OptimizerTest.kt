package com.kerfwise.cutplanner

import org.junit.Assert.*
import org.junit.Test
import kotlin.random.Random

class OptimizerTest {
    private fun mm(v: Int) = v * PER_MM

    private fun check(p: Project, plan: Plan) {
        val count = IntArray(p.parts.size)
        for (l in plan.layouts) {
            val s = p.stock[l.stock]
            val ul = s.length - 2 * l.trim
            val uw = s.width - 2 * l.trim * (if (p.material == Material.BAR) 0 else 1)
            for (a in l.placements) {
                val part = p.parts[a.part]; count[a.part]++
                assertTrue(a.rect.x >= 0 && a.rect.y >= 0 && a.rect.x + a.rect.l <= ul && a.rect.y + a.rect.w <= uw)
                if (a.rotated) assertTrue(part.canRotate)
                assertEquals(if (a.rotated) part.width to part.length else part.length to part.width, a.rect.l to a.rect.w)
            }
            // Parts and leftovers must be separated by at least one blade width.
            val all = l.placements.map { it.rect } + l.leftovers
            for (i in all.indices) for (j in 0 until i) {
                val a = all[i]; val b = all[j]
                assertTrue("overlap $a $b", a.x + a.l + p.kerf <= b.x || b.x + b.l + p.kerf <= a.x ||
                    a.y + a.w + p.kerf <= b.y || b.y + b.w + p.kerf <= a.y)
            }
            // Follow the written cutting steps literally: they must produce exactly these pieces.
            val pieces = mutableListOf(ul to uw)
            for (c in l.cuts) {
                assertTrue("no such piece for $c", pieces.remove(c.pieceL to c.pieceW))
                if (c.across) {
                    pieces += c.at to c.pieceW
                    if (c.pieceL - c.at - p.kerf > 0) pieces += c.pieceL - c.at - p.kerf to c.pieceW
                } else {
                    pieces += c.pieceL to c.at
                    if (c.pieceW - c.at - p.kerf > 0) pieces += c.pieceL to c.pieceW - c.at - p.kerf
                }
            }
            for (a in all) assertTrue("cuts do not yield $a", pieces.remove(a.l to a.w))
        }
        p.parts.forEachIndexed { i, part -> assertEquals(part.qty, count[i] + (plan.unplaced[i] ?: 0)) }
        p.stock.forEachIndexed { i, s -> s.qty?.let { q -> assertTrue(plan.layouts.count { it.stock == i } <= q) } }
    }

    @Test fun randomSheetProjectsAreAlwaysCuttable() {
        val r = Random(7)
        repeat(150) {
            val p = Project(
                name = "t", material = Material.SHEET, unit = LengthUnit.MM, kerf = r.nextLong(0, 5 * PER_MM),
                trim = if (r.nextBoolean()) mm(r.nextInt(0, 15)) else 0,
                stock = List(r.nextInt(1, 4)) { i ->
                    Stock(name = "$i", length = mm(r.nextInt(500, 2800)), width = mm(r.nextInt(300, 1300)),
                        qty = if (r.nextBoolean()) r.nextInt(1, 4) else null,
                        price = if (r.nextBoolean()) r.nextDouble(1.0, 90.0) else null,
                        binId = if (r.nextInt(4) == 0) "b$i" else null)
                },
                parts = List(r.nextInt(1, 9)) {
                    Part(name = "p", length = mm(r.nextInt(40, 1500)), width = mm(r.nextInt(40, 800)),
                        qty = r.nextInt(1, 9), canRotate = r.nextBoolean())
                })
            check(p, Optimizer(p, 300).solve())
        }
    }

    @Test fun randomBarProjectsAreAlwaysCuttable() {
        val r = Random(8)
        repeat(150) {
            val p = Project(
                name = "t", material = Material.BAR, unit = LengthUnit.MM, kerf = r.nextLong(0, 5 * PER_MM),
                trim = mm(r.nextInt(0, 10)),
                stock = List(r.nextInt(1, 4)) { i ->
                    Stock(name = "$i", length = mm(r.nextInt(1000, 6000)), width = 1, qty = if (i > 0) r.nextInt(1, 5) else null)
                },
                parts = List(r.nextInt(1, 9)) { Part(name = "p", length = mm(r.nextInt(50, 3000)), width = 1, qty = r.nextInt(1, 15)) })
            check(p, Optimizer(p, 300).solve())
        }
    }

    /** Exact minimum number of bars by exhaustive search, for small jobs. */
    private fun exactBars(items: List<Long>, cap: Long): Int {
        val s = items.sortedDescending()
        var best = s.size
        val bins = ArrayList<Long>()
        fun go(i: Int) {
            if (bins.size >= best) return
            if (i == s.size) { best = bins.size; return }
            val seen = HashSet<Long>()
            for (b in bins.indices) if (bins[b] >= s[i] && seen.add(bins[b])) { bins[b] -= s[i]; go(i + 1); bins[b] += s[i] }
            bins.add(cap - s[i]); go(i + 1); bins.removeAt(bins.size - 1)
        }
        go(0)
        return best
    }

    @Test fun barPlansMatchTheProvenOptimumOnSmallJobs() {
        val r = Random(9)
        var optimal = 0
        repeat(200) {
            val kerf = mm(3); val len = mm(6000)
            val p = Project(name = "t", material = Material.BAR, unit = LengthUnit.MM, kerf = kerf,
                stock = listOf(Stock(name = "s", length = len, width = 1)),
                parts = List(r.nextInt(3, 7)) { Part(name = "p", length = mm(r.nextInt(500, 3500)), width = 1, qty = r.nextInt(1, 3)) })
            val exact = exactBars(p.parts.flatMap { x -> List(x.qty) { x.length + kerf } }, len + kerf)
            val got = Optimizer(p).solve().layouts.size
            assertTrue(got >= exact)
            if (got == exact) optimal++
        }
        println("BAR_OPTIMAL $optimal/200")
        assertTrue("$optimal", optimal >= 196)
    }

    @Test fun exactFitNeedsNoExtraKerf() {
        val p = Project(name = "t", material = Material.SHEET, unit = LengthUnit.MM, kerf = mm(3),
            stock = listOf(Stock(name = "s", length = mm(2003), width = mm(1003))),
            parts = listOf(Part(name = "p", length = mm(1000), width = mm(500), qty = 4)))
        val plan = Optimizer(p).solve()
        assertEquals(1, plan.layouts.size); check(p, plan)
    }

    @Test fun offcutsAreUsedBeforeNewSheets() {
        val p = Project(name = "t", material = Material.SHEET, unit = LengthUnit.MM, kerf = mm(3),
            stock = listOf(Stock(name = "new", length = mm(2440), width = mm(1220)),
                Stock(name = "bin", length = mm(700), width = mm(400), qty = 1, binId = "x")),
            parts = listOf(Part(name = "p", length = mm(600), width = mm(300), qty = 1)))
        assertEquals(listOf(1), Optimizer(p).solve().layouts.map { it.stock })
    }

    @Test fun cheaperMixWins() {
        val p = Project(name = "t", material = Material.BAR, unit = LengthUnit.MM, kerf = 0,
            stock = listOf(Stock(name = "long", length = mm(6000), width = 1, price = 100.0),
                Stock(name = "short", length = mm(3000), width = 1, price = 30.0)),
            parts = listOf(Part(name = "p", length = mm(3000), width = 1, qty = 4)))
        assertEquals(listOf(1, 1, 1, 1), Optimizer(p).solve().layouts.map { it.stock })
    }

    @Test fun tooBigPartIsReported() {
        val p = Project(name = "t", material = Material.SHEET, unit = LengthUnit.MM, kerf = 0,
            stock = listOf(Stock(name = "s", length = mm(1000), width = mm(500))),
            parts = listOf(Part(name = "no", length = mm(500), width = mm(1000), qty = 2, canRotate = false),
                Part(name = "ok", length = mm(500), width = mm(500), qty = 1)))
        val plan = Optimizer(p).solve()
        assertEquals(mapOf(0 to 2), plan.unplaced); check(p, plan)
    }

    @Test fun largeJobFinishesQuickly() {
        val r = Random(3)
        val p = Project(name = "t", material = Material.SHEET, unit = LengthUnit.MM, kerf = mm(3),
            stock = listOf(Stock(name = "s", length = mm(2440), width = mm(1220))),
            parts = List(60) { Part(name = "p", length = mm(r.nextInt(100, 900)), width = mm(r.nextInt(80, 500)), qty = 25) })
        val t = System.nanoTime(); val plan = Optimizer(p).solve()
        val s = (System.nanoTime() - t) / 1e9
        println("LARGE ${"%.1f".format(s)}s waste ${"%.1f".format(plan.wastePercent)}%")
        assertTrue(s < 15); check(p, plan)
    }
}
