package com.apk.filemanager.data

import android.content.Context
import android.os.Environment
import android.provider.MediaStore
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

/** Queries the MediaStore index, which is far faster than walking the file system for categories. */
class MediaRepository(private val context: Context) {

    private val filesUri = MediaStore.Files.getContentUri("external")

    @Suppress("DEPRECATION")
    suspend fun query(category: Category, limit: Int = 0): List<FileItem> = withContext(Dispatchers.IO) {
        if (category == Category.DOWNLOADS) {
            val dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
            return@withContext dir.listFiles().orEmpty()
                .filter { !it.name.startsWith(".") }
                .map { FileItem.from(it) }
                .sortedByDescending { it.lastModified }
        }

        val (selection, args) = selectionFor(category)
        val projection = arrayOf(
            MediaStore.Files.FileColumns.DATA,
            MediaStore.Files.FileColumns.SIZE,
            MediaStore.Files.FileColumns.DATE_MODIFIED,
        )
        val order = "${MediaStore.Files.FileColumns.DATE_MODIFIED} DESC"
        val result = ArrayList<FileItem>()
        context.contentResolver.query(filesUri, projection, selection, args, order)?.use { c ->
            val dataIdx = c.getColumnIndexOrThrow(MediaStore.Files.FileColumns.DATA)
            val sizeIdx = c.getColumnIndexOrThrow(MediaStore.Files.FileColumns.SIZE)
            val dateIdx = c.getColumnIndexOrThrow(MediaStore.Files.FileColumns.DATE_MODIFIED)
            while (c.moveToNext()) {
                val path = c.getString(dataIdx) ?: continue
                val name = path.substringAfterLast('/')
                if (name.startsWith(".") || path.contains("/.")) continue
                val ext = name.substringAfterLast('.', "").lowercase()
                result += FileItem(
                    path = path,
                    name = name,
                    isDirectory = false,
                    size = c.getLong(sizeIdx),
                    lastModified = c.getLong(dateIdx) * 1000,
                    isHidden = false,
                    childCount = 0,
                    extension = ext,
                    type = FileType.fromExtension(ext),
                )
                if (limit > 0 && result.size >= limit) break
            }
        }
        result
    }

    /** Total bytes per category, used for the storage breakdown on the home screen. */
    suspend fun categorySizes(volumePath: String? = null): Map<Category, Long> = withContext(Dispatchers.IO) {
        listOf(Category.IMAGES, Category.VIDEOS, Category.AUDIO, Category.DOCUMENTS, Category.APKS, Category.ARCHIVES)
            .associateWith { cat ->
                val (baseSel, baseArgs) = selectionFor(cat)
                val sel = if (volumePath == null) baseSel
                else "($baseSel) AND ${MediaStore.Files.FileColumns.DATA} LIKE ?"
                val args = if (volumePath == null) baseArgs
                else (baseArgs ?: emptyArray()) + "$volumePath/%"
                var total = 0L
                runCatching {
                    context.contentResolver.query(
                        filesUri, arrayOf(MediaStore.Files.FileColumns.SIZE), sel, args, null
                    )?.use { c -> while (c.moveToNext()) total += c.getLong(0) }
                }
                total
            }
    }

    @Suppress("DEPRECATION")
    private fun selectionFor(category: Category): Pair<String, Array<String>?> {
        val mediaType = MediaStore.Files.FileColumns.MEDIA_TYPE
        val data = MediaStore.Files.FileColumns.DATA
        fun byExtensions(exts: List<String>): Pair<String, Array<String>> =
            exts.joinToString(" OR ", prefix = "(", postfix = ")") { "$data LIKE ?" } to
                exts.map { "%.$it" }.toTypedArray()

        return when (category) {
            Category.IMAGES -> "$mediaType = ${MediaStore.Files.FileColumns.MEDIA_TYPE_IMAGE}" to null
            Category.VIDEOS -> "$mediaType = ${MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO}" to null
            Category.AUDIO -> "$mediaType = ${MediaStore.Files.FileColumns.MEDIA_TYPE_AUDIO}" to null
            Category.DOCUMENTS -> byExtensions(
                listOf("pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "odt", "ods", "odp", "rtf", "csv", "epub", "md")
            )
            Category.APKS -> byExtensions(listOf("apk", "apks", "xapk"))
            Category.ARCHIVES -> byExtensions(listOf("zip", "rar", "7z", "tar", "gz", "bz2", "xz"))
            Category.RECENT -> {
                val weekAgo = System.currentTimeMillis() / 1000 - 7 * 24 * 3600
                "$mediaType != ${MediaStore.Files.FileColumns.MEDIA_TYPE_NONE} AND " +
                    "${MediaStore.Files.FileColumns.DATE_MODIFIED} > $weekAgo" to null
            }
            Category.DOWNLOADS -> "" to null
        }
    }

    companion object {
        fun exists(item: FileItem) = File(item.path).exists()
    }
}
