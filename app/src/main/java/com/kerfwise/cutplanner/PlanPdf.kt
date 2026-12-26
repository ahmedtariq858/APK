package com.kerfwise.cutplanner

import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import androidx.core.content.FileProvider
import java.io.File
import java.io.OutputStream

fun Project.size(l: Long, w: Long): String =
    if (material == Material.BAR) "${unit.format(l)} ${unit.label}" else "${unit.format(l)} × ${unit.format(w)} ${unit.label}"

fun Project.describe(c: Cut): String {
    val at = "${unit.format(c.at)} ${unit.label}"
    return if (material == Material.BAR) "Cut $at from the ${size(c.pieceL, 1)} piece"
    else "Take the ${size(c.pieceL, c.pieceW)} piece, cut its ${if (c.across) "length" else "width"} to $at"
}

/** Writes the plan with only the platform PDF writer. */
class PlanPdf(private val p: Project, private val plan: Plan) {
    fun writeTo(out: OutputStream) {
        val doc = PdfDocument()
        try {
            var page: PdfDocument.Page? = null
            PlanPages(p, plan) { n ->
                page?.let(doc::finishPage)
                doc.startPage(PdfDocument.PageInfo.Builder(PAGE_W, PAGE_H, n).create()).also { page = it }.canvas
            }.draw()
            page?.let(doc::finishPage)
            doc.writeTo(out)
        } finally { doc.close() }
    }
}

const val PAGE_W = 595
const val PAGE_H = 842

/** Lays the plan out on A4 pages. [nextPage] supplies the canvas for page 1, 2, 3... */
class PlanPages(private val p: Project, private val plan: Plan, private val nextPage: (Int) -> Canvas) {
    private var pages = 0
    private var y = 0f
    private val left = 40f; private val right = 555f; private val bottom = 790f
    private val text = Paint(Paint.ANTI_ALIAS_FLAG).apply { textSize = 10f; color = 0xFF1B2328.toInt() }
    private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = .7f; color = 0xFF1B2328.toInt() }
    private val fill = Paint()
    private lateinit var canvas: Canvas

    private fun newPage() {
        canvas = nextPage(++pages)
        text.textSize = 8f; text.typeface = Typeface.DEFAULT
        canvas.drawText("KerfWise cutting plan · page $pages · Check every measurement before cutting", left, 818f, text)
        y = 50f
    }
    private fun room(h: Float) { if (pages == 0 || y + h > bottom) newPage() }

    private fun write(s: String, size: Float = 10f, bold: Boolean = false) {
        room(size * 1.5f)
        text.textSize = size; text.typeface = if (bold) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
        var rest = s
        do {
            room(size * 1.5f)
            text.textSize = size; text.typeface = if (bold) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
            var n = text.breakText(rest, true, right - left, null)
            if (n < rest.length) rest.lastIndexOf(' ', n).let { if (it > 0) n = it }
            canvas.drawText(rest, 0, n, left, y + size, text)
            y += size * 1.5f
            rest = rest.substring(n).trimStart()
        } while (rest.isNotEmpty())
    }

    fun draw() {
        write(p.name, 20f, true)
        write("${plan.layouts.size} ${if (p.material == Material.BAR) "bar" else "sheet"}${if (plan.layouts.size == 1) "" else "s"} · ${"%.1f".format(plan.wastePercent)}% not used by parts · blade ${p.unit.format(p.kerf)} ${p.unit.label}", 11f)
        y += 8
        write("Parts", 13f, true)
        p.parts.forEachIndexed { i, a -> write("${partCode(i)}   ${a.name}   ${p.size(a.length, a.width)}   × ${a.qty}") }
        if (plan.unplaced.isNotEmpty()) {
            y += 8; write("Did not fit", 13f, true)
            plan.unplaced.forEach { (i, n) -> write("${partCode(i)}   ${p.parts[i].name}   × $n") }
        }
        plan.grouped.forEachIndexed { i, (l, n) -> drawLayout(i, l, n) }
    }

    private fun drawLayout(i: Int, l: Layout, n: Int) {
        val s = p.stock[l.stock]
        val bar = p.material == Material.BAR
        val scale = if (bar) (right - left) / s.length else minOf((right - left) / s.length, 330f / s.width)
        val h = if (bar) 34f else s.width * scale
        y += 14
        room(h + 60)
        write("Layout ${i + 1}: ${s.name}, ${p.size(s.length, s.width)}" + if (n > 1) "  (make $n)" else "", 13f, true)
        y += 4
        val top = y
        canvas.drawRect(left, top, left + s.length * scale, top + h, line)
        fun box(r: Rect, color: Int, label: String) {
            val x0 = left + (r.x + l.trim) * scale; val x1 = x0 + r.l * scale
            val y0 = if (bar) top else top + (r.y + l.trim) * scale
            val y1 = if (bar) top + h else y0 + r.w * scale
            fill.color = color
            canvas.drawRect(x0, y0, x1, y1, fill); canvas.drawRect(x0, y0, x1, y1, line)
            text.textSize = 9f; text.typeface = Typeface.DEFAULT_BOLD
            val w = text.measureText(label)
            if (w < x1 - x0 && y1 - y0 > 9) canvas.drawText(label, (x0 + x1 - w) / 2, (y0 + y1) / 2 + 3, text)
        }
        l.placements.forEach { box(it.rect, partColor(it.part), partCode(it.part)) }
        l.leftovers.forEach { box(it, 0xFFFFFFFF.toInt(), p.size(it.l, it.w)) }
        y = top + h + 8
        if (l.trim > 0) write("0. Trim ${p.unit.format(l.trim)} ${p.unit.label} off ${if (bar) "both ends" else "all four edges"}")
        l.cuts.forEachIndexed { k, c -> write("${k + 1}. ${p.describe(c)}") }
    }
}

private val partColors = longArrayOf(
    0xFFF2D9AE, 0xFFB9D7E8, 0xFFF5B895, 0xFFC5DDB3, 0xFFE3C4DD, 0xFFF3E08B, 0xFFB5DDD5, 0xFFD9CBB8,
)
fun partColor(i: Int): Int = partColors[i % partColors.size].toInt()

fun Project.pdfName() = name.replace(Regex("[^\\p{L}\\p{N} _-]"), "").trim().take(60).ifEmpty { "cutting-plan" } + ".pdf"

fun sharePdf(context: Context, p: Project, plan: Plan) {
    val dir = File(context.cacheDir, "shared").apply { deleteRecursively(); mkdirs() }
    val f = File(dir, p.pdfName())
    f.outputStream().use { PlanPdf(p, plan).writeTo(it) }
    val uri = FileProvider.getUriForFile(context, "${context.packageName}.files", f)
    val send = Intent(Intent.ACTION_SEND).setType("application/pdf").putExtra(Intent.EXTRA_STREAM, uri)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    send.clipData = android.content.ClipData.newRawUri(null, uri)
    context.startActivity(Intent.createChooser(send, null))
}
