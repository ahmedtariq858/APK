package com.apk.filemanager.data

import android.os.Environment
import android.os.StatFs
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.withContext
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream

/** Progress of a long running file operation. */
data class OperationProgress(
    val title: String,
    val currentName: String = "",
    val processedBytes: Long = 0,
    val totalBytes: Long = 0,
    val done: Boolean = false,
) {
    val fraction: Float
        get() = if (totalBytes <= 0) 0f else (processedBytes.toFloat() / totalBytes).coerceIn(0f, 1f)
}

class FileRepository {

    val rootPath: String by lazy { Environment.getExternalStorageDirectory().absolutePath }

    suspend fun listFiles(path: String, showHidden: Boolean): List<FileItem> =
        withContext(Dispatchers.IO) {
            val dir = File(path)
            val children = dir.listFiles() ?: throw IOException("Cannot read ${dir.name}")
            children.asSequence()
                .filter { showHidden || !it.name.startsWith(".") }
                .map { FileItem.from(it) }
                .toList()
        }

    fun storageInfo(): StorageInfo = runCatching {
        val stat = StatFs(rootPath)
        StorageInfo(stat.totalBytes, stat.availableBytes)
    }.getOrDefault(StorageInfo(0, 0))

    suspend fun createFolder(parent: String, name: String): File = withContext(Dispatchers.IO) {
        validateName(name)
        val target = File(parent, name)
        if (target.exists()) throw IOException("\"$name\" already exists")
        if (!target.mkdirs()) throw IOException("Could not create folder")
        target
    }

    suspend fun createFile(parent: String, name: String): File = withContext(Dispatchers.IO) {
        validateName(name)
        val target = File(parent, name)
        if (target.exists()) throw IOException("\"$name\" already exists")
        if (!target.createNewFile()) throw IOException("Could not create file")
        target
    }

    suspend fun rename(path: String, newName: String): File = withContext(Dispatchers.IO) {
        validateName(newName)
        val src = File(path)
        val target = File(src.parentFile, newName)
        if (target.exists() && !target.absolutePath.equals(src.absolutePath, ignoreCase = true)) {
            throw IOException("\"$newName\" already exists")
        }
        if (!src.renameTo(target)) throw IOException("Rename failed")
        target
    }

    suspend fun delete(paths: Collection<String>): Int = withContext(Dispatchers.IO) {
        var count = 0
        for (p in paths) {
            currentCoroutineContext().ensureActive()
            if (File(p).deleteRecursively()) count++
        }
        if (count < paths.size) throw IOException("${paths.size - count} item(s) could not be deleted")
        count
    }

    /** Copies (or moves when [move] is true) [paths] into [destDir], emitting progress. */
    fun transfer(paths: List<String>, destDir: String, move: Boolean): Flow<OperationProgress> = flow {
        val title = if (move) "Moving" else "Copying"
        val dest = File(destDir)
        val sources = paths.map(::File)
        for (src in sources) {
            if (src.isDirectory && isAncestor(src, dest)) {
                throw IOException("Cannot ${title.lowercase().removeSuffix("ing")} a folder into itself")
            }
        }
        val total = sources.sumOf { sizeOf(it) }
        var progress = OperationProgress(title, totalBytes = total)
        emit(progress)

        for (src in sources) {
            currentCoroutineContext().ensureActive()
            if (move && src.parentFile?.absolutePath == dest.absolutePath) continue
            val target = uniqueTarget(dest, src.name)
            // A plain rename is instant when moving within the same volume.
            if (move && src.renameTo(target)) {
                progress = progress.copy(currentName = src.name, processedBytes = progress.processedBytes + sizeOf(target))
                emit(progress)
                continue
            }
            copyRecursive(src, target) { name, bytes ->
                progress = progress.copy(currentName = name, processedBytes = progress.processedBytes + bytes)
                emit(progress)
            }
            if (move) src.deleteRecursively()
        }
        emit(progress.copy(processedBytes = total, done = true))
    }.flowOn(Dispatchers.IO)

    fun compress(paths: List<String>, zipPath: String): Flow<OperationProgress> = flow {
        val sources = paths.map(::File)
        val total = sources.sumOf { sizeOf(it) }
        var progress = OperationProgress("Compressing", totalBytes = total)
        emit(progress)
        val zipFile = File(zipPath)
        try {
            ZipOutputStream(BufferedOutputStream(FileOutputStream(zipFile))).use { zos ->
                for (src in sources) {
                    val base = src.parentFile ?: continue
                    src.walkTopDown().forEach { f ->
                        currentCoroutineContext().ensureActive()
                        val entryName = f.relativeTo(base).invariantSeparatorsPath +
                            if (f.isDirectory) "/" else ""
                        zos.putNextEntry(ZipEntry(entryName).apply { time = f.lastModified() })
                        if (f.isFile) {
                            FileInputStream(f).use { input ->
                                val buf = ByteArray(BUFFER)
                                while (true) {
                                    val n = input.read(buf)
                                    if (n < 0) break
                                    zos.write(buf, 0, n)
                                    progress = progress.copy(currentName = f.name, processedBytes = progress.processedBytes + n)
                                    emit(progress)
                                }
                            }
                        }
                        zos.closeEntry()
                    }
                }
            }
        } catch (t: Throwable) {
            zipFile.delete()
            throw t
        }
        emit(progress.copy(processedBytes = total, done = true))
    }.flowOn(Dispatchers.IO)

    fun extract(zipPath: String, destDir: String): Flow<OperationProgress> = flow {
        val zip = File(zipPath)
        val outDir = uniqueTarget(File(destDir), zip.nameWithoutExtension)
        outDir.mkdirs()
        val canonicalOut = outDir.canonicalPath + File.separator
        var progress = OperationProgress("Extracting", totalBytes = zip.length())
        emit(progress)
        val counting = CountingInputStream(BufferedInputStream(FileInputStream(zip)))
        ZipInputStream(counting).use { zis ->
            while (true) {
                val entry = zis.nextEntry ?: break
                currentCoroutineContext().ensureActive()
                val out = File(outDir, entry.name)
                // Guard against "zip slip" path traversal.
                if (!out.canonicalPath.startsWith(canonicalOut) && out.canonicalPath != outDir.canonicalPath) {
                    throw IOException("Unsafe entry in archive: ${entry.name}")
                }
                if (entry.isDirectory) {
                    out.mkdirs()
                } else {
                    out.parentFile?.mkdirs()
                    FileOutputStream(out).use { fos ->
                        val buf = ByteArray(BUFFER)
                        while (true) {
                            val n = zis.read(buf)
                            if (n < 0) break
                            fos.write(buf, 0, n)
                        }
                    }
                    if (entry.time > 0) out.setLastModified(entry.time)
                }
                progress = progress.copy(currentName = out.name, processedBytes = counting.count)
                emit(progress)
            }
        }
        emit(progress.copy(processedBytes = progress.totalBytes, done = true))
    }.flowOn(Dispatchers.IO)

    /** Recursively searches below [root] for names containing [query], emitting matches as found. */
    fun search(root: String, query: String, showHidden: Boolean): Flow<FileItem> = flow {
        val q = query.trim()
        if (q.isEmpty()) return@flow
        val stack = ArrayDeque<File>().apply { add(File(root)) }
        while (stack.isNotEmpty()) {
            currentCoroutineContext().ensureActive()
            val dir = stack.removeLast()
            val children = dir.listFiles() ?: continue
            for (child in children) {
                val hidden = child.name.startsWith(".")
                if (hidden && !showHidden) continue
                if (child.name.contains(q, ignoreCase = true)) emit(FileItem.from(child))
                if (child.isDirectory && !isSymlink(child)) stack.add(child)
            }
        }
    }.flowOn(Dispatchers.IO)

    suspend fun folderStats(path: String): Triple<Long, Int, Int> = withContext(Dispatchers.IO) {
        var size = 0L
        var files = 0
        var folders = 0
        File(path).walkTopDown().forEach {
            currentCoroutineContext().ensureActive()
            if (it.isFile) { size += it.length(); files++ } else folders++
        }
        Triple(size, files, (folders - 1).coerceAtLeast(0))
    }

    private suspend fun copyRecursive(src: File, target: File, onBytes: suspend (String, Long) -> Unit) {
        if (src.isDirectory) {
            if (!target.exists() && !target.mkdirs()) throw IOException("Cannot create ${target.name}")
            src.listFiles()?.forEach { child ->
                currentCoroutineContext().ensureActive()
                copyRecursive(child, File(target, child.name), onBytes)
            }
        } else {
            FileInputStream(src).use { input ->
                FileOutputStream(target).use { output ->
                    val buf = ByteArray(BUFFER)
                    while (true) {
                        currentCoroutineContext().ensureActive()
                        val n = input.read(buf)
                        if (n < 0) break
                        output.write(buf, 0, n)
                        onBytes(src.name, n.toLong())
                    }
                }
            }
            target.setLastModified(src.lastModified())
        }
    }

    private fun sizeOf(f: File): Long =
        if (f.isDirectory) f.walkTopDown().filter { it.isFile }.sumOf { it.length() } else f.length()

    private fun isAncestor(ancestor: File, child: File): Boolean {
        val a = ancestor.canonicalPath
        val c = child.canonicalPath
        return c == a || c.startsWith(a + File.separator)
    }

    private fun isSymlink(f: File): Boolean = runCatching {
        f.canonicalPath != f.absolutePath
    }.getOrDefault(true)

    private fun validateName(name: String) {
        if (name.isBlank()) throw IOException("Name cannot be empty")
        if (name.contains('/') || name == "." || name == "..") throw IOException("Invalid name")
    }

    companion object {
        private const val BUFFER = 64 * 1024

        fun uniqueTarget(dir: File, name: String): File {
            var candidate = File(dir, name)
            if (!candidate.exists()) return candidate
            val dot = name.lastIndexOf('.')
            val (base, ext) = if (dot > 0) name.substring(0, dot) to name.substring(dot) else name to ""
            var i = 1
            while (candidate.exists()) {
                candidate = File(dir, "$base ($i)$ext")
                i++
            }
            return candidate
        }
    }
}

private class CountingInputStream(private val inner: java.io.InputStream) : java.io.FilterInputStream(inner) {
    var count = 0L
        private set

    override fun read(): Int = super.read().also { if (it >= 0) count++ }
    override fun read(b: ByteArray, off: Int, len: Int): Int =
        super.read(b, off, len).also { if (it > 0) count += it }
    override fun skip(n: Long): Long = super.skip(n).also { count += it }
}
