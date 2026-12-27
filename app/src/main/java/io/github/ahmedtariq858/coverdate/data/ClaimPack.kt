package io.github.ahmedtariq858.coverdate.data

import android.content.Context
import android.content.res.Resources
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.net.Uri
import android.text.StaticLayout
import android.text.TextPaint
import androidx.core.content.FileProvider
import androidx.core.graphics.scale
import androidx.core.graphics.withTranslation
import io.github.ahmedtariq858.coverdate.R
import io.github.ahmedtariq858.coverdate.domain.Item
import io.github.ahmedtariq858.coverdate.domain.Money
import io.github.ahmedtariq858.coverdate.ui.components.formatDate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException
import java.time.LocalDate

/** The label and value lines shown on the claim pack screen and printed in the PDF. */
fun claimLines(item: Item, res: Resources): List<Pair<String, String>> = listOf(
    R.string.brand to item.brand,
    R.string.shop to item.shop,
    R.string.claim_started to item.startDate?.let(::formatDate).orEmpty(),
    R.string.claim_ends to formatDate(item.expiryDate),
    R.string.serial to item.serialNumber,
    R.string.price to item.priceMinor?.let { Money.format(it, item.currency ?: Money.defaultCurrency()) }.orEmpty(),
).filter { it.second.isNotBlank() }.map { (label, value) -> res.getString(label) to value }

/** Makes a PDF with an item's details on the first page and one photo on each page after it. */
class ClaimPack(
    private val context: Context,
    private val photos: PhotoStore,
    private val today: () -> LocalDate = LocalDate::now,
) {
    private val folder = File(context.cacheDir, "claims")

    /** Creates the file and returns an address that other apps can be allowed to read. */
    suspend fun create(item: Item): Uri {
        val file = withContext(Dispatchers.IO) {
            // Only the latest PDF is kept.
            folder.deleteRecursively()
            if (!folder.mkdirs()) throw IOException("Cannot create folder")
            File(folder, fileName(item.name))
        }
        write(item, file)
        return FileProvider.getUriForFile(context, "${context.packageName}.files", file)
    }

    suspend fun write(item: Item, target: File) = withContext(Dispatchers.IO) {
        val pdf = PdfDocument()
        try {
            val pictures = item.photos.mapNotNull { name ->
                photos.load(name, PHOTO_SIDE)?.let { shrink(it, PHOTO_SIDE) }
            }
            detailsPages(pdf, item, pictures.size)
            pictures.forEachIndexed { index, bitmap -> photoPage(pdf, item, bitmap, index + 1, pictures.size) }
            target.outputStream().use(pdf::writeTo)
        } finally {
            pdf.close()
        }
    }

    private fun shrink(bitmap: Bitmap, side: Int): Bitmap {
        val ratio = side.toFloat() / maxOf(bitmap.width, bitmap.height)
        if (ratio >= 1f) return bitmap
        return bitmap.scale((bitmap.width * ratio).toInt().coerceAtLeast(1), (bitmap.height * ratio).toInt().coerceAtLeast(1))
    }

    /** Normally one page. Continues on another if someone typed a very long value. */
    private fun detailsPages(pdf: PdfDocument, item: Item, photoCount: Int) {
        var page = pdf.startPage(newPage(pdf))
        var y = MARGIN
        fun add(text: String, paint: TextPaint, gap: Float) {
            val layout = layout(text, paint)
            if (y + layout.height > PAGE_HEIGHT - MARGIN && y > MARGIN) {
                pdf.finishPage(page)
                page = pdf.startPage(newPage(pdf))
                y = MARGIN
            }
            page.canvas.withTranslation(MARGIN, y) { layout.draw(this) }
            y += layout.height + gap
        }
        add(item.name, title, 4f)
        add(context.getString(R.string.claim_subtitle), body, 22f)
        claimLines(item, context.resources).forEach { (label, value) ->
            add(label, small, 1f)
            // One value can never be taller than a page.
            add(value.take(MAX_VALUE), bold, 12f)
        }
        val attached = if (photoCount == 0) {
            context.getString(R.string.claim_no_photos)
        } else {
            context.resources.getQuantityString(R.plurals.claim_photos, photoCount, photoCount)
        }
        add(attached, body, 22f)
        add(context.getString(R.string.claim_footer, formatDate(today())), small, 0f)
        pdf.finishPage(page)
    }

    private fun photoPage(pdf: PdfDocument, item: Item, bitmap: Bitmap, number: Int, count: Int) {
        val page = pdf.startPage(newPage(pdf))
        val text = context.getString(R.string.claim_photo_caption, item.name, number, count)
        val caption = layout(text, small)
        page.canvas.withTranslation(MARGIN, MARGIN) { caption.draw(this) }
        val top = MARGIN + caption.height + 10
        drawFitted(page.canvas, bitmap, RectF(MARGIN, top, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - MARGIN))
        pdf.finishPage(page)
    }

    private fun drawFitted(canvas: Canvas, bitmap: Bitmap, box: RectF) {
        val scale = minOf(box.width() / bitmap.width, box.height() / bitmap.height)
        val width = bitmap.width * scale
        val left = box.left + (box.width() - width) / 2
        val place = RectF(left, box.top, left + width, box.top + bitmap.height * scale)
        canvas.drawBitmap(bitmap, null, place, Paint(Paint.FILTER_BITMAP_FLAG))
    }

    private fun newPage(pdf: PdfDocument) =
        PdfDocument.PageInfo.Builder(PAGE_WIDTH, PAGE_HEIGHT, pdf.pages.size + 1).create()

    private fun layout(text: String, paint: TextPaint): StaticLayout =
        StaticLayout.Builder.obtain(text, 0, text.length, paint, (PAGE_WIDTH - 2 * MARGIN).toInt()).build()

    private fun paint(size: Float, ink: Int, face: Typeface = Typeface.DEFAULT) = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
        textSize = size
        color = ink
        typeface = face
    }

    private val title = paint(24f, INK, Typeface.DEFAULT_BOLD)
    private val body = paint(12f, INK)
    private val bold = paint(13f, INK, Typeface.DEFAULT_BOLD)
    private val small = paint(10f, GREY)

    companion object {
        // A4 in points, the unit PDF uses.
        private const val PAGE_WIDTH = 595
        private const val PAGE_HEIGHT = 842
        private const val MARGIN = 48f
        private const val INK = 0xFF171923.toInt()
        private const val GREY = 0xFF555A6B.toInt()
        private const val MAX_VALUE = 1000

        /** Sharp enough to read a receipt, small enough to email. */
        private const val PHOTO_SIDE = 1600

        fun fileName(itemName: String): String {
            val safe = itemName.map { if (it.isLetterOrDigit()) it else '-' }.joinToString("")
                .replace(Regex("-+"), "-").trim('-').take(40).ifEmpty { "item" }
            return "CoverDate-$safe.pdf"
        }
    }
}
