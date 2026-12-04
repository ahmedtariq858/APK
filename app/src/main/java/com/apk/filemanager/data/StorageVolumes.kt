package com.apk.filemanager.data

import android.content.Context
import android.os.Build
import android.os.Environment
import android.os.StatFs
import android.os.storage.StorageManager
import android.os.storage.StorageVolume
import java.io.File

enum class VolumeKind { INTERNAL, SD_CARD, USB }

data class StorageVolumeInfo(
    val path: String,
    val label: String,
    val kind: VolumeKind,
    val total: Long,
    val free: Long,
    val readOnly: Boolean,
) {
    val used: Long get() = (total - free).coerceAtLeast(0)
    val usedFraction: Float get() = if (total <= 0L) 0f else used.toFloat() / total
}

/** Finds every mounted storage: internal storage, memory cards and USB OTG drives. */
object StorageVolumes {

    fun list(context: Context): List<StorageVolumeInfo> {
        val found = LinkedHashMap<String, StorageVolumeInfo>()

        val primary = Environment.getExternalStorageDirectory()
        found[primary.absolutePath] = info(primary, "Internal storage", VolumeKind.INTERNAL, readOnly = false)

        val sm = context.getSystemService(StorageManager::class.java)
        sm?.storageVolumes?.forEach { v ->
            val state = v.state
            if (state != Environment.MEDIA_MOUNTED && state != Environment.MEDIA_MOUNTED_READ_ONLY) return@forEach
            if (v.isPrimary) return@forEach
            val dir = directoryOf(v) ?: return@forEach
            if (!dir.exists() || dir.absolutePath in found) return@forEach
            val description = runCatching { v.getDescription(context) }.getOrNull().orEmpty()
            val kind = kindOf(description, dir)
            found[dir.absolutePath] = info(
                dir,
                description.ifBlank { if (kind == VolumeKind.USB) "USB drive" else "SD card" },
                kind,
                readOnly = state == Environment.MEDIA_MOUNTED_READ_ONLY,
            )
        }

        // Fallback for devices whose StorageManager hides the path: app-specific dirs live on every volume.
        context.getExternalFilesDirs(null).filterNotNull().forEach { appDir ->
            val rootPath = appDir.absolutePath.substringBefore("/Android/data/", missingDelimiterValue = "")
            if (rootPath.isEmpty() || rootPath in found) return@forEach
            val root = File(rootPath)
            if (!root.exists()) return@forEach
            val kind = kindOf("", root)
            found[rootPath] = info(root, if (kind == VolumeKind.USB) "USB drive" else "SD card", kind, readOnly = false)
        }

        return found.values.toList()
    }

    /** The volume that contains [path], picking the most specific root. */
    fun volumeFor(path: String, volumes: List<StorageVolumeInfo>): StorageVolumeInfo? =
        volumes.filter { path == it.path || path.startsWith(it.path + "/") }.maxByOrNull { it.path.length }

    private fun directoryOf(v: StorageVolume): File? =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            v.directory
        } else {
            // StorageVolume.getPath() is public on all versions before Android 11, only hidden from the SDK.
            runCatching { (v.javaClass.getMethod("getPath").invoke(v) as? String)?.let(::File) }.getOrNull()
        }

    private fun kindOf(description: String, dir: File): VolumeKind {
        val text = (description + " " + dir.absolutePath).lowercase()
        return if ("usb" in text || "otg" in text) VolumeKind.USB else VolumeKind.SD_CARD
    }

    private fun info(dir: File, label: String, kind: VolumeKind, readOnly: Boolean): StorageVolumeInfo {
        val (total, free) = runCatching {
            val stat = StatFs(dir.absolutePath)
            stat.totalBytes to stat.availableBytes
        }.getOrDefault(0L to 0L)
        return StorageVolumeInfo(dir.absolutePath, label, kind, total, free, readOnly)
    }
}
