package com.kerfwise.cutplanner

import kotlin.math.max
import kotlin.math.min
import kotlin.random.Random

data class Rect(val x: Long, val y: Long, val l: Long, val w: Long) { val area get() = l * w }

/** [part] indexes Project.parts. Coordinates are relative to the usable (trimmed) area. */
data class Placement(val part: Int, val rect: Rect, val rotated: Boolean)

/**
 * One full edge-to-edge cut on a loose piece of [pieceL] x [pieceW].
 * [across] = the blade travels across the width, shortening the length to [at];
 * otherwise it travels along the length, reducing the width to [at].
 */
data class Cut(val pieceL: Long, val pieceW: Long, val across: Boolean, val at: Long)

/** [stock] indexes Project.stock. */
data class Layout(
    val stock: Int, val trim: Long, val placements: List<Placement>,
    val leftovers: List<Rect>, val cuts: List<Cut>,
)

data class Plan(val layouts: List<Layout>, val unplaced: Map<Int, Int>, val usedArea: Long, val stockArea: Long) {
    val wastePercent get() = if (stockArea == 0L) 0.0 else 100.0 * (stockArea - usedArea) / stockArea
    /** Identical layouts are cut the same way, so they are shown once with a count. */
    val grouped: List<Pair<Layout, Int>> get() = layouts.groupingBy { it }.eachCount().toList()
}

/**
 * Deterministic multi-start heuristic: many layouts are built from different part orders and
 * splitting rules and the cheapest is kept. Every sheet layout is "guillotine": all cuts run edge
 * to edge, so it can be made on a table saw or panel saw.
 */
class Optimizer(private val project: Project, private val timeLimitMs: Long = 6000) {
    private val parts = project.parts
    private val stock = project.stock
    private val kerf = project.kerf
    private val bar = project.material == Material.BAR
    private val totalParts = parts.sumOf { it.qty }
    // Smaller scraps are not worth storing, so they are not listed as leftovers.
    private val minSide = if (bar) 1 else 100 * PER_MM
    private val minLength = 200 * PER_MM

    // Minimise money when every bought item has a price, otherwise minimise material.
    private val weight: DoubleArray = stock.let { all ->
        val bought = all.filter { !it.isOffcut }
        val priced = bought.isNotEmpty() && bought.all { (it.price ?: 0.0) > 0 }
        val perArea = if (priced) bought.minOf { it.price!! / (it.length.toDouble() * it.width) } else 1.0
        DoubleArray(all.size) {
            val s = all[it]
            val area = s.length.toDouble() * s.width
            // Offcuts are nearly free so they are used before new material.
            if (s.isOffcut) area * perArea * 0.01 else if (priced) s.price!! else area
        }
    }

    private class Rules(val score: Int, val split: Int, val prefer: Int, val exhaustive: Boolean)
    private class Candidate(val layouts: List<Layout>, val left: IntArray, val missing: Double, val cost: Double, val reuse: Double) {
        fun betterThan(o: Candidate?): Boolean {
            if (o == null) return true
            if (missing != o.missing) return missing < o.missing
            if (kotlin.math.abs(cost - o.cost) > 1e-9 * max(cost, o.cost)) return cost < o.cost
            return reuse > o.reuse
        }
    }

    fun solve(): Plan {
        val deadline = System.nanoTime() + timeLimitMs * 1_000_000
        val rnd = Random(42)
        val orders = listOf<(Part) -> Double>(
            { it.length.toDouble() * it.width }, { max(it.length, it.width).toDouble() },
            { it.length.toDouble() }, { it.width.toDouble() },
            { min(it.length, it.width).toDouble() }, { (it.length + it.width).toDouble() },
        ).map { key -> parts.indices.sortedByDescending { key(parts[it]) } }.distinct()

        var best: Candidate? = null
        var lateExit = false
        fun attempt(order: List<Int>, r: Rules) {
            if (best != null && System.nanoTime() > deadline) { lateExit = true; return }
            val c = build(order, r)
            if (c.betterThan(best)) best = c
        }
        val prefers = listOf(-1) + if (stock.size > 1) stock.indices.toList() else emptyList()
        for (p in prefers) for (o in orders) {
            if (bar) { attempt(o, Rules(0, 0, p, true)); attempt(o, Rules(0, 0, p, false)) }
            else for (score in 0..2) for (split in 0..5) attempt(o, Rules(score, split, p, false))
        }
        val tries = (40_000_000L / (totalParts.toLong() * totalParts + 100)).coerceIn(30, 3000).toInt()
        for (i in 0 until tries) {
            if (lateExit) break
            val base = orders[rnd.nextInt(orders.size)]
            // Jitter an ordering that already works well rather than shuffling blindly.
            val spread = 1 + rnd.nextInt(max(1, parts.size))
            val jittered = base.mapIndexed { n, part -> n + rnd.nextDouble() * spread to part }.sortedBy { it.first }.map { it.second }
            attempt(jittered, Rules(rnd.nextInt(3), rnd.nextInt(6), prefers[rnd.nextInt(prefers.size)], rnd.nextBoolean()))
        }
        val b = best!!
        return Plan(
            b.layouts,
            parts.indices.filter { b.left[it] > 0 }.associateWith { b.left[it] },
            b.layouts.sumOf { l -> l.placements.sumOf { it.rect.area } },
            b.layouts.sumOf { stock[it.stock].length * stock[it.stock].width },
        )
    }

    private fun build(order: List<Int>, r: Rules): Candidate {
        val left = IntArray(parts.size) { parts[it].qty }
        val avail = IntArray(stock.size) { stock[it].qty ?: Int.MAX_VALUE }
        val layouts = ArrayList<Layout>()
        while (left.any { it > 0 }) {
            var chosen: Layout? = null
            var chosenScore = -1.0
            for (s in stock.indices) {
                if (avail[s] <= 0) continue
                val l = if (bar) fillBar(s, order, left, r.exhaustive) else fillSheet(s, order, left, r)
                if (l.placements.isEmpty()) continue
                val used = l.placements.sumOf { it.rect.area }.toDouble()
                val score = used / weight[s] * if (s == r.prefer) 1000.0 else 1.0
                if (score > chosenScore) { chosen = l; chosenScore = score }
            }
            val c = chosen ?: break
            // Repeat an identical layout while quantities allow; this is much faster for big jobs.
            val need = IntArray(parts.size)
            c.placements.forEach { need[it.part]++ }
            var times = avail[c.stock]
            for (i in need.indices) if (need[i] > 0) times = min(times, left[i] / need[i])
            repeat(times) { layouts += c }
            for (i in need.indices) left[i] -= need[i] * times
            if (stock[c.stock].qty != null) avail[c.stock] -= times
        }
        return Candidate(
            layouts, left,
            parts.indices.sumOf { left[it].toDouble() * parts[it].length * parts[it].width },
            layouts.sumOf { weight[it.stock] },
            // Prefer one big reusable leftover over many small ones.
            layouts.sumOf { l -> l.leftovers.sumOf { val a = it.area.toDouble(); a * a } },
        )
    }

    private fun trimOf(s: Int) = if (stock[s].isOffcut) 0L else project.trim
    private fun keep(r: Rect) = max(r.l, r.w) >= minLength && min(r.l, r.w) >= minSide

    private fun fillBar(s: Int, order: List<Int>, left: IntArray, exhaustive: Boolean): Layout {
        val trim = trimOf(s)
        val usable = stock[s].length - 2 * trim
        val take = IntArray(parts.size)
        // n parts need n-1 kerfs, which is the same as giving bar and parts one extra kerf each.
        val cap = usable + kerf
        var bestUsed = 0L
        val cur = IntArray(parts.size)
        var nodes = if (exhaustive) 3000 else 1
        fun dfs(i: Int, used: Long) {
            if (i == order.size) {
                nodes--
                if (used > bestUsed) { bestUsed = used; cur.copyInto(take) }
                return
            }
            val p = order[i]
            val size = parts[p].length + kerf
            var k = min(left[p].toLong(), (cap - used) / size).toInt()
            while (k >= 0) {
                cur[p] = k
                dfs(i + 1, used + k * size)
                if (nodes <= 0 || bestUsed == cap) break
                k--
            }
            cur[p] = 0
        }
        if (usable > 0) dfs(0, 0)

        var x = 0L
        val placed = ArrayList<Placement>()
        val cuts = ArrayList<Cut>()
        for (p in parts.indices.sortedByDescending { parts[it].length }) repeat(take[p]) {
            val len = parts[p].length
            placed += Placement(p, Rect(x, 0, len, 1), false)
            if (usable - x > len) cuts += Cut(usable - x, 1, true, len)
            x += len + kerf
        }
        val rest = Rect(x, 0, usable - x, 1)
        return Layout(s, trim, placed, if (rest.l > 0 && keep(rest)) listOf(rest) else emptyList(), cuts)
    }

    private fun fillSheet(s: Int, order: List<Int>, left: IntArray, r: Rules): Layout {
        val trim = trimOf(s)
        val free = ArrayList<Rect>()
        val placed = ArrayList<Placement>()
        val cuts = ArrayList<Cut>()
        val full = Rect(0, 0, stock[s].length - 2 * trim, stock[s].width - 2 * trim)
        if (full.l > 0 && full.w > 0) free += full
        for (p in order) {
            val part = parts[p]
            var n = left[p]
            while (n > 0) {
                var bi = -1; var rot = false; var bestScore = Long.MAX_VALUE; var bestTie = Long.MAX_VALUE
                for (i in free.indices) for (o in 0..1) {
                    if (o == 1 && (!part.canRotate || part.length == part.width)) continue
                    val l = if (o == 0) part.length else part.width
                    val w = if (o == 0) part.width else part.length
                    val f = free[i]
                    if (l > f.l || w > f.w) continue
                    val a = min(f.l - l, f.w - w); val b = max(f.l - l, f.w - w)
                    val sc = when (r.score) { 0 -> a; 1 -> b; else -> f.area - l * w }
                    if (sc < bestScore || sc == bestScore && b < bestTie) { bestScore = sc; bestTie = b; bi = i; rot = o == 1 }
                }
                if (bi < 0) break
                val f = free.removeAt(bi)
                val l = if (rot) part.width else part.length
                val w = if (rot) part.length else part.width
                placed += Placement(p, Rect(f.x, f.y, l, w), rot)
                val restL = max(0, f.l - l - kerf)
                val restW = max(0, f.w - w - kerf)
                val acrossFirst = when (r.split) {
                    0 -> restL >= restW
                    1 -> restL < restW
                    2 -> restL * f.w >= restW * f.l
                    3 -> restL * w >= restW * l
                    4 -> true
                    else -> false
                }
                if (acrossFirst) {
                    if (l < f.l) cuts += Cut(f.l, f.w, true, l)
                    if (w < f.w) cuts += Cut(l, f.w, false, w)
                    if (restL > 0) free += Rect(f.x + l + kerf, f.y, restL, f.w)
                    if (restW > 0) free += Rect(f.x, f.y + w + kerf, l, restW)
                } else {
                    if (w < f.w) cuts += Cut(f.l, f.w, false, w)
                    if (l < f.l) cuts += Cut(f.l, w, true, l)
                    if (restW > 0) free += Rect(f.x, f.y + w + kerf, f.l, restW)
                    if (restL > 0) free += Rect(f.x + l + kerf, f.y, restL, w)
                }
                n--
            }
        }
        return Layout(s, trim, placed, free.filter(::keep).sortedByDescending { it.area }, cuts)
    }
}
