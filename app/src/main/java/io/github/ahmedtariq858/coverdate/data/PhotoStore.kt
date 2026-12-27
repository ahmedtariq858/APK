package io.github.ahmedtariq858.coverdate.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.net.Uri
import androidx.core.content.FileProvider
import androidx.exifinterface.media.ExifInterface
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException
import java.util.UUID

/** Keeps photos as resized JPEG files that only this app can read. */
class PhotoStore(private val context: Context) {
    val folder = File(context.filesDir, "photos").apply { mkdirs() }
    private val cameraFolder = File(context.cacheDir, "camera")
    private val claimFolder = File(context.cacheDir, "claims")

    fun file(name: String) = File(folder, name)

    fun newName() = "${UUID.randomUUID()}.jpg"

    /** An empty file the camera app is allowed to write one photo into. */
    fun newCameraFile(): Pair<File, Uri> {
        cameraFolder.mkdirs()
        val file = File(cameraFolder, newName())
        return file to FileProvider.getUriForFile(context, "${context.packageName}.files", file)
    }

    /**
     * Copies a picture into private storage. It is decoded and saved again, which corrects the
     * rotation and drops hidden data such as the GPS position.
     */
    suspend fun import(uri: Uri): String = withContext(Dispatchers.IO) {
        fun open() = context.contentResolver.openInputStream(uri) ?: throw IOException("Cannot open photo")

        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        open().use { BitmapFactory.decodeStream(it, null, bounds) }
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) throw IOException("Not a picture")

        val orientation = open().use { ExifInterface(it) }
        val sample = sampleSize(bounds.outWidth, bounds.outHeight, MAX_SIDE)
        val decoded = open().use {
            BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample })
        } ?: throw IOException("Cannot read photo")

        val scale = minOf(1f, MAX_SIDE.toFloat() / maxOf(decoded.width, decoded.height))
        val matrix = Matrix().apply {
            postScale(scale, scale)
            if (orientation.isFlipped) postScale(-1f, 1f)
            postRotate(orientation.rotationDegrees.toFloat())
        }
        val final = Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, matrix, true)
        val name = newName()
        val target = file(name)
        try {
            target.outputStream().use {
                if (!final.compress(Bitmap.CompressFormat.JPEG, 85, it)) throw IOException("Cannot save photo")
            }
        } catch (e: IOException) {
            target.delete()
            throw e
        }
        name
    }

    /** Loads a photo no larger than needed, or null when the file is missing or damaged. */
    suspend fun load(name: String, maxSide: Int): Bitmap? = withContext(Dispatchers.IO) {
        val path = file(name).path
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(path, bounds)
        if (bounds.outWidth <= 0) return@withContext null
        val options = BitmapFactory.Options().apply {
            inSampleSize = sampleSize(bounds.outWidth, bounds.outHeight, maxSide)
        }
        BitmapFactory.decodeFile(path, options)
    }

    suspend fun delete(names: Collection<String>) = withContext(Dispatchers.IO) {
        names.forEach { file(it).delete() }
    }

    /** Clears leftovers, such as photos added to an item that was never saved. */
    suspend fun deleteUnused(used: Set<String>, olderThanMillis: Long = 24 * 60 * 60 * 1000L) =
        withContext(Dispatchers.IO) {
            val limit = System.currentTimeMillis() - olderThanMillis
            val leftovers = folder.listFiles().orEmpty().filter { it.name !in used } +
                cameraFolder.listFiles().orEmpty() + claimFolder.listFiles().orEmpty()
            leftovers.filter { it.lastModified() <= limit }.forEach { it.delete() }
        }

    companion object {
        const val MAX_SIDE = 2048

        /** Largest power of two that keeps the longest side at or above [target]. */
        fun sampleSize(width: Int, height: Int, target: Int): Int {
            var sample = 1
            while (maxOf(width, height) / (sample * 2) >= target) sample *= 2
            return sample
        }
    }
}
