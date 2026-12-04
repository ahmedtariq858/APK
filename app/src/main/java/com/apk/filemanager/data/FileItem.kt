package com.apk.filemanager.data

import androidx.compose.runtime.Immutable
import java.io.File

@Immutable
data class FileItem(
    val path: String,
    val name: String,
    val isDirectory: Boolean,
    val size: Long,
    val lastModified: Long,
    val isHidden: Boolean,
    val childCount: Int,
    val extension: String,
    val type: FileType,
) {
    val file: File get() = File(path)

    companion object {
        fun from(file: File, countChildren: Boolean = true): FileItem {
            val isDir = file.isDirectory
            val ext = if (isDir) "" else file.extension.lowercase()
            return FileItem(
                path = file.absolutePath,
                name = file.name,
                isDirectory = isDir,
                size = if (isDir) 0L else file.length(),
                lastModified = file.lastModified(),
                isHidden = file.name.startsWith("."),
                childCount = if (isDir && countChildren) file.list()?.size ?: 0 else 0,
                extension = ext,
                type = if (isDir) FileType.FOLDER else FileType.fromExtension(ext),
            )
        }
    }
}

enum class FileType {
    FOLDER, IMAGE, VIDEO, AUDIO, DOCUMENT, PDF, SPREADSHEET, PRESENTATION, ARCHIVE, APK, CODE, TEXT, OTHER;

    val hasThumbnail: Boolean get() = this == IMAGE || this == VIDEO

    companion object {
        private val map: Map<String, FileType> = buildMap {
            listOf("jpg", "jpeg", "png", "gif", "webp", "bmp", "heic", "heif", "svg", "avif")
                .forEach { put(it, IMAGE) }
            listOf("mp4", "mkv", "webm", "avi", "mov", "3gp", "flv", "wmv", "m4v", "ts")
                .forEach { put(it, VIDEO) }
            listOf("mp3", "wav", "ogg", "flac", "aac", "m4a", "opus", "amr", "wma", "mid")
                .forEach { put(it, AUDIO) }
            listOf("doc", "docx", "odt", "rtf", "epub").forEach { put(it, DOCUMENT) }
            put("pdf", PDF)
            listOf("xls", "xlsx", "ods", "csv").forEach { put(it, SPREADSHEET) }
            listOf("ppt", "pptx", "odp").forEach { put(it, PRESENTATION) }
            listOf("zip", "rar", "7z", "tar", "gz", "bz2", "xz", "jar").forEach { put(it, ARCHIVE) }
            listOf("apk", "apks", "xapk").forEach { put(it, APK) }
            listOf(
                "kt", "java", "py", "js", "ts", "html", "css", "xml", "json", "c", "cpp", "h",
                "sh", "go", "rs", "swift", "dart", "php", "rb", "yml", "yaml", "gradle", "kts", "sql"
            ).forEach { put(it, CODE) }
            listOf("txt", "md", "log", "ini", "cfg", "conf", "prop", "properties")
                .forEach { put(it, TEXT) }
        }

        fun fromExtension(ext: String): FileType = map[ext.lowercase()] ?: OTHER
    }
}

enum class SortBy { NAME, DATE, SIZE, TYPE }

enum class Category(val title: String) {
    IMAGES("Images"),
    VIDEOS("Videos"),
    AUDIO("Audio"),
    DOCUMENTS("Documents"),
    DOWNLOADS("Downloads"),
    APKS("Apps"),
    ARCHIVES("Archives"),
    RECENT("Recent"),
}

data class StorageInfo(val total: Long, val free: Long) {
    val used: Long get() = total - free
    val usedFraction: Float get() = if (total == 0L) 0f else used.toFloat() / total
}

fun List<FileItem>.sortedWith(sortBy: SortBy, ascending: Boolean, foldersFirst: Boolean = true): List<FileItem> {
    val base: Comparator<FileItem> = when (sortBy) {
        SortBy.NAME -> compareBy(String.CASE_INSENSITIVE_ORDER) { it.name }
        SortBy.DATE -> compareBy<FileItem> { it.lastModified }
            .thenBy(String.CASE_INSENSITIVE_ORDER) { it.name }
        SortBy.SIZE -> compareBy<FileItem> { if (it.isDirectory) it.childCount.toLong() else it.size }
            .thenBy(String.CASE_INSENSITIVE_ORDER) { it.name }
        SortBy.TYPE -> compareBy<FileItem> { it.extension }
            .thenBy(String.CASE_INSENSITIVE_ORDER) { it.name }
    }
    val directed = if (ascending) base else base.reversed()
    return if (foldersFirst) sortedWith(compareBy<FileItem> { !it.isDirectory }.then(directed))
    else sortedWith(directed)
}
