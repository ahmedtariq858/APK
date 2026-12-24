package com.atithitv.launcher

import android.content.Context
import android.util.Log
import java.io.BufferedInputStream
import java.io.File
import java.io.InputStream
import java.io.OutputStream
import java.io.RandomAccessFile
import java.net.HttpURLConnection
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors

/**
 * Signage videos and pictures kept on the TV: every file is downloaded once (resuming after a broken
 * connection) and then played from the TV's own storage through a tiny HTTP server on 127.0.0.1,
 * so the playlist never downloads the same video again. Files that left every playlist are deleted.
 */
object MediaCache {
    private const val TAG = "MediaCache"
    const val PORT = 8091
    /** Leave this much free space on the TV for the system and other apps. */
    // room always left free for the TV itself (cheap TVs often have only a few hundred MB free in all)
    private const val KEEP_FREE = 150L * 1024 * 1024

    private lateinit var dir: File
    /** the pendrive copy (UsbContent), served under /u/ */
    @Volatile var usbRoot: File? = null
    private val worker = Executors.newSingleThreadExecutor()
    @Volatile private var wanted: List<String> = emptyList()
    @Volatile private var server: ServerSocket? = null
    private val busy = java.util.concurrent.atomic.AtomicBoolean(false)

    private fun init(ctx: Context) {
        if (!::dir.isInitialized) dir = File(ctx.applicationContext.filesDir, "media").apply { mkdirs() }
    }

    private fun nameFor(url: String): String {
        val h = MessageDigest.getInstance("SHA-1").digest(url.toByteArray()).joinToString("") { "%02x".format(it) }
        val ext = Regex("\\.([a-zA-Z0-9]{2,5})(?:[?#].*)?$").find(url)?.groupValues?.get(1)?.lowercase() ?: "bin"
        return "${h.take(24)}.$ext"
    }

    /** Address of the TV's own copy of [url], or "" while it is not downloaded yet. */
    fun local(ctx: Context, url: String): String {
        init(ctx)
        val f = File(dir, nameFor(url))
        if (!f.isFile || f.length() == 0L) return ""
        startServer()
        return if (server != null) "http://127.0.0.1:$PORT/m/${f.name}" else ""
    }

    /**
     * How far the playlists' files are on this TV, for the admin panel:
     * {"total":9,"done":7,"mb":812,"partMb":40,"freeMb":3100}. done = files fully downloaded and played from the TV.
     */
    fun status(ctx: Context): String {
        init(ctx)
        val list = wanted
        var done = 0
        var bytes = 0L
        for (u in list) {
            val f = File(dir, nameFor(u))
            if (f.isFile && f.length() > 0) { done++; bytes += f.length() }
        }
        // partMb: what is downloaded so far of the files still coming (the loading screen's progress)
        var part = 0L
        for (u in list) { val f = File(dir, nameFor(u) + ".part"); if (f.isFile) part += f.length() }
        val free = (dir.usableSpace - KEEP_FREE).coerceAtLeast(0)
        return "{\"total\":${list.size},\"done\":$done,\"mb\":${bytes / 1048576},\"partMb\":${part / 1048576},\"freeMb\":${free / 1048576}}"
    }

    /** The playlists' files: download the missing ones, delete the ones no longer used. */
    fun sync(ctx: Context, urls: List<String>) {
        init(ctx)
        val list = urls.filter { it.startsWith("http://") || it.startsWith("https://") }.distinct()
        wanted = list
        if (list.isEmpty()) return // an empty or not-yet-loaded list never wipes the cache
        startServer()
        if (busy.compareAndSet(false, true)) worker.execute { try { run() } finally { busy.set(false) } }
    }

    private fun run() {
        var again = true
        while (again) {
            again = false
            val list = wanted
            val keep = list.map { nameFor(it) }.toSet()
            dir.listFiles()?.forEach { f ->
                val base = f.name.removeSuffix(".part")
                if (base !in keep) { f.delete(); Log.i(TAG, "removed ${f.name}") }
            }
            for (url in list) {
                if (wanted !== list) { again = true; break } // the playlists changed meanwhile
                val f = File(dir, nameFor(url))
                if (f.isFile && f.length() > 0) continue
                var tries = 0
                while (tries < 3 && !download(url, f)) { tries++; Thread.sleep(5_000L * tries) }
            }
        }
    }

    private fun download(url: String, target: File): Boolean {
        val part = File(target.path + ".part")
        var conn: HttpURLConnection? = null
        return try {
            val have = if (part.isFile) part.length() else 0L
            conn = (URL(url).openConnection() as HttpURLConnection).apply {
                connectTimeout = 20_000; readTimeout = 60_000; instanceFollowRedirects = true
                if (have > 0) setRequestProperty("Range", "bytes=$have-")
            }
            val code = conn.responseCode
            val resume = code == 206 && have > 0
            if (code != 200 && code != 206) { Log.w(TAG, "HTTP $code for $url"); return false }
            val left = conn.getHeaderField("Content-Length")?.toLongOrNull() ?: -1L
            if (left > 0 && dir.usableSpace - left < KEEP_FREE) { Log.w(TAG, "not enough space for $url"); return false }
            conn.inputStream.use { inp ->
                java.io.FileOutputStream(part, resume).use { out -> inp.copyTo(out, 64 * 1024) }
            }
            if (left > 0 && part.length() < (if (resume) have else 0L) + left) return false
            part.renameTo(target).also { if (it) Log.i(TAG, "saved ${target.name} (${target.length()} bytes)") }
        } catch (e: Exception) {
            Log.w(TAG, "download $url: ${e.message}")
            false
        } finally { conn?.disconnect() }
    }

    // ------------------------------------------------------------------ local server (with Range for video)

    /** Make sure the local server runs (the pendrive's files are served by it too). */
    fun ensureServer(ctx: Context) { init(ctx); startServer() }

    @Synchronized private fun startServer() {
        if (server != null) return
        server = try { ServerSocket(PORT, 16, InetAddress.getByName("127.0.0.1")) } catch (e: Exception) { Log.e(TAG, "server", e); null }
        val s = server ?: return
        Thread({
            while (!s.isClosed) {
                val c = try { s.accept() } catch (e: Exception) { break }
                Thread({ serve(c) }, "media-conn").apply { isDaemon = true }.start()
            }
        }, "media-server").apply { isDaemon = true }.start()
    }

    private fun readHead(inp: InputStream): List<String>? {
        val sb = StringBuilder()
        while (sb.length < 16_384) {
            val b = inp.read()
            if (b < 0) return null
            sb.append(b.toChar())
            if (sb.endsWith("\r\n\r\n")) return sb.split("\r\n").filter { it.isNotEmpty() }
        }
        return null
    }

    private fun serve(sock: Socket) {
        sock.use { c ->
            try {
                c.soTimeout = 30_000
                val inp = BufferedInputStream(c.getInputStream())
                val out = c.getOutputStream()
                val lines = readHead(inp) ?: return
                val parts = lines[0].split(" ")
                val reqPath = parts.getOrNull(1)?.substringBefore('?') ?: ""
                // /m/<name>: a cached playlist file; /u/<path>: a file copied from a pendrive (UsbContent)
                val usb = reqPath.startsWith("/u/")
                val name = if (usb) reqPath.removePrefix("/u/") else reqPath.removePrefix("/m/")
                val okName = if (usb) name.split('/').all { Regex("^[A-Za-z0-9_][A-Za-z0-9_.-]*$").matches(it) } else Regex("^[0-9a-f]{24}\\.[a-z0-9]{2,5}$").matches(name)
                val f = if (usb && usbRoot != null) File(usbRoot, name) else File(dir, name)
                if (parts[0] !in listOf("GET", "HEAD") || !okName || (usb && usbRoot == null) || !f.isFile) {
                    out.write("HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".toByteArray()); return
                }
                val len = f.length()
                val range = lines.firstOrNull { it.lowercase().startsWith("range:") }?.substringAfter(":")?.trim()
                var start = 0L; var end = len - 1; var partial = false
                Regex("bytes=(\\d*)-(\\d*)").find(range ?: "")?.let { m ->
                    val a = m.groupValues[1]; val b = m.groupValues[2]
                    if (a.isNotEmpty()) { start = a.toLong(); if (b.isNotEmpty()) end = minOf(b.toLong(), len - 1) }
                    else if (b.isNotEmpty()) start = maxOf(0, len - b.toLong())
                    partial = true
                }
                if (start > end || start >= len) {
                    out.write("HTTP/1.1 416 Range Not Satisfiable\r\nContent-Range: bytes */$len\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".toByteArray()); return
                }
                val count = end - start + 1
                val head = StringBuilder()
                    .append(if (partial) "HTTP/1.1 206 Partial Content\r\n" else "HTTP/1.1 200 OK\r\n")
                    .append("Content-Type: ${mime(name)}\r\nAccept-Ranges: bytes\r\nContent-Length: $count\r\n")
                    .append(if (partial) "Content-Range: bytes $start-$end/$len\r\n" else "")
                    .append("Access-Control-Allow-Origin: *\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n")
                out.write(head.toString().toByteArray())
                if (parts[0] == "HEAD") return
                copyRange(f, start, count, out)
            } catch (e: Exception) { /* the player closed the connection (seek / next item) */ }
        }
    }

    private fun copyRange(f: File, start: Long, count: Long, out: OutputStream) {
        RandomAccessFile(f, "r").use { raf ->
            raf.seek(start)
            val buf = ByteArray(64 * 1024)
            var left = count
            while (left > 0) {
                val n = raf.read(buf, 0, minOf(buf.size.toLong(), left).toInt())
                if (n < 0) break
                out.write(buf, 0, n); left -= n
            }
            out.flush()
        }
    }

    private fun mime(name: String) = when (name.substringAfterLast('.')) {
        "mp4" -> "video/mp4"; "webm" -> "video/webm"; "jpg", "jpeg" -> "image/jpeg"
        "png" -> "image/png"; "webp" -> "image/webp"; "gif" -> "image/gif"; "bmp" -> "image/bmp"
        "mkv" -> "video/x-matroska"; "m4v" -> "video/mp4"; "3gp" -> "video/3gpp"; "json" -> "application/json"; else -> "application/octet-stream"
    }
}
