package com.guesttally.app.files

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import androidx.core.content.res.ResourcesCompat
import androidx.core.graphics.withTranslation
import com.guesttally.app.R
import java.io.OutputStream

class Column(val title: String, val weight: Float, val right: Boolean = false)

sealed interface Block {
    class Heading(val text: String, val note: String = "", val small: Boolean = false) : Block
    class Text(val text: String) : Block
    class Table(val columns: List<Column>, val rows: List<List<String>>) : Block
}

class Report(val title: String, val subtitle: String, val footer: String, val blocks: List<Block>)

/** Draws a report on A4 pages. [newPage] gives the canvas for each page, so tests can look at the pages too. */
class ReportPainter(context: Context, private val report: Report, private val newPage: (Int) -> Canvas) {
    private val regular = ResourcesCompat.getFont(context, R.font.anek_regular) ?: Typeface.DEFAULT
    private val strong = ResourcesCompat.getFont(context, R.font.anek_bold) ?: Typeface.DEFAULT_BOLD
    private val title = paint(24f, RED, strong)
    private val heading = paint(15f, INK, strong)
    private val smallHeading = paint(12f, INK, strong)
    private val body = paint(11f, INK, regular)
    private val head = paint(10f, GREY, strong)
    private val small = paint(9f, GREY, regular)
    private val line = Paint().apply { color = LINE; strokeWidth = .7f }
    private var pages = 0
    private var y = 0f
    private lateinit var canvas: Canvas

    fun draw(): Int {
        startPage()
        text(report.title, title, 0f)
        text(report.subtitle, body, 6f)
        report.blocks.forEach { block ->
            when (block) {
                is Block.Heading -> {
                    // Never leaves a heading alone at the bottom of a page.
                    if (y > BOTTOM - 100) startPage() else y += if (block.small) 10 else 18
                    text(block.text, if (block.small) smallHeading else heading, 0f)
                    if (block.note.isNotEmpty()) text(block.note, body, 2f)
                }
                is Block.Text -> text(block.text, body, 4f)
                is Block.Table -> table(block)
            }
        }
        return pages
    }

    private fun startPage() {
        canvas = newPage(++pages)
        y = MARGIN
        val footer = layout(report.footer, small, WIDTH - 60, false)
        canvas.withTranslation(MARGIN, PAGE_HEIGHT - 34f) { footer.draw(this) }
        val number = layout(report.pageNumber(pages), small, 60f, true)
        canvas.withTranslation(PAGE_WIDTH - MARGIN - 60, PAGE_HEIGHT - 34f) { number.draw(this) }
    }

    private fun Report.pageNumber(page: Int) = if (footer.any { it in '০'..'৯' }) com.guesttally.app.domain.Numbers.toBangla("$page") else "$page"

    private fun text(text: String, paint: TextPaint, gap: Float) {
        val layout = layout(text, paint, WIDTH, false)
        if (y + layout.height > BOTTOM && y > MARGIN) startPage()
        canvas.withTranslation(MARGIN, y) { layout.draw(this) }
        y += layout.height + gap
    }

    private fun table(table: Block.Table) {
        fun header() = if (table.columns.all { it.title.isEmpty() }) Unit else row(table, table.columns.map { it.title }, head)
        y += 4
        header()
        table.rows.forEach { cells -> row(table, cells, body, ::header) }
        y += 4
    }

    private fun row(table: Block.Table, cells: List<String>, paint: TextPaint, onNewPage: () -> Unit = {}) {
        val total = table.columns.sumOf { it.weight.toDouble() }.toFloat()
        val layouts = table.columns.mapIndexed { i, column -> layout(cells[i], paint, WIDTH * column.weight / total - GAP, column.right) }
        val height = layouts.maxOf { it.height } + 7f
        if (y + height > BOTTOM) {
            startPage()
            onNewPage()
        }
        var x = MARGIN
        layouts.forEachIndexed { i, layout ->
            canvas.withTranslation(x, y + 3.5f) { layout.draw(this) }
            x += WIDTH * table.columns[i].weight / total
        }
        y += height
        canvas.drawLine(MARGIN, y, PAGE_WIDTH - MARGIN, y, line)
    }

    private fun layout(text: String, paint: TextPaint, width: Float, right: Boolean): StaticLayout =
        StaticLayout.Builder.obtain(text, 0, text.length, paint, width.toInt())
            .setAlignment(if (right) Layout.Alignment.ALIGN_OPPOSITE else Layout.Alignment.ALIGN_NORMAL)
            .setIncludePad(false)
            .build()

    private fun paint(size: Float, ink: Int, face: Typeface) = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
        textSize = size
        color = ink
        typeface = face
    }

    companion object {
        // A4 in points, the unit PDF uses.
        const val PAGE_WIDTH = 595
        const val PAGE_HEIGHT = 842
        private const val MARGIN = 42f
        private const val WIDTH = PAGE_WIDTH - 2 * MARGIN
        private const val BOTTOM = PAGE_HEIGHT - 50f
        private const val GAP = 8f
        private const val INK = 0xFF24161A.toInt()
        private const val GREY = 0xFF6B5A5E.toInt()
        private const val RED = 0xFFB3123D.toInt()
        private const val LINE = 0xFFDCCFD2.toInt()

        fun writePdf(context: Context, report: Report, out: OutputStream) {
            val pdf = PdfDocument()
            try {
                var open: PdfDocument.Page? = null
                ReportPainter(context, report) { number ->
                    open?.let(pdf::finishPage)
                    pdf.startPage(PdfDocument.PageInfo.Builder(PAGE_WIDTH, PAGE_HEIGHT, number).create()).also { open = it }.canvas
                }.draw()
                open?.let(pdf::finishPage)
                pdf.writeTo(out)
            } finally {
                pdf.close()
            }
        }
    }
}
