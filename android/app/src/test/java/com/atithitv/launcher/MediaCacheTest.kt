package com.atithitv.launcher

import android.content.Context
import android.content.ContextWrapper
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.net.HttpURLConnection
import java.net.InetAddress
import java.net.ServerSocket
import java.net.URL
import java.nio.file.Files
import java.util.concurrent.atomic.AtomicInteger
import kotlin.random.Random

/** Download once (resuming a broken transfer), then serve the TV's own copy with Range requests. */
class MediaCacheTest {
    private val files: File = Files.createTempDirectory("mc").toFile()
    private val ctx = object : ContextWrapper(null) {
        override fun getApplicationContext(): Context = this
        override fun getFilesDir(): File = files
    }

    @Test fun downloadsOnceResumesAndServesRanges() {
        val video = Random(7).nextBytes(3 * 1024 * 1024 + 123)
        val hits = AtomicInteger()
        // a tiny origin server (stands in for R2) that understands "Range: bytes=N-"
        val http = ServerSocket(0, 8, InetAddress.getByName("127.0.0.1"))
        Thread {
            while (!http.isClosed) {
                val c = try { http.accept() } catch (e: Exception) { break }
                c.use { sock ->
                    val head = StringBuilder()
                    val inp = sock.getInputStream()
                    while (!head.endsWith("\r\n\r\n")) { val b = inp.read(); if (b < 0) break; head.append(b.toChar()) }
                    val n = hits.incrementAndGet()
                    val start = Regex("Range: bytes=(\\d+)-").find(head)?.groupValues?.get(1)?.toInt() ?: 0
                    val out = sock.getOutputStream()
                    out.write(((if (start > 0) "HTTP/1.1 206 Partial Content\r\nContent-Range: bytes $start-${video.size - 1}/${video.size}\r\n" else "HTTP/1.1 200 OK\r\n") +
                        "Content-Type: video/mp4\r\nContent-Length: ${video.size - start}\r\nConnection: close\r\n\r\n").toByteArray())
                    // the first transfer breaks half way, like a dropped Wi-Fi connection
                    if (n == 1) out.write(video, 0, video.size / 2) else out.write(video, start, video.size - start)
                    out.flush()
                }
            }
        }.apply { isDaemon = true }.start()
        val url = "http://127.0.0.1:${http.localPort}/media/h1/ad.mp4"
        try {
            assertEquals("", MediaCache.local(ctx, url))
            MediaCache.sync(ctx, listOf(url))
            var local = ""
            val until = System.currentTimeMillis() + 30_000
            while (local.isEmpty() && System.currentTimeMillis() < until) { Thread.sleep(200); local = MediaCache.local(ctx, url) }
            assertTrue("downloaded", local.startsWith("http://127.0.0.1:${MediaCache.PORT}/m/") && local.endsWith(".mp4"))
            assertEquals("resumed instead of starting over", 2, hits.get())

            // whole file
            val all = (URL(local).openConnection() as HttpURLConnection)
            assertEquals(200, all.responseCode)
            assertEquals("video/mp4", all.contentType)
            assertArrayEquals(video, all.inputStream.readBytes())
            // a seek: the player asks for a byte range
            val part = (URL(local).openConnection() as HttpURLConnection).apply { setRequestProperty("Range", "bytes=1000000-1000999") }
            assertEquals(206, part.responseCode)
            assertEquals("bytes 1000000-1000999/${video.size}", part.getHeaderField("Content-Range"))
            assertArrayEquals(video.copyOfRange(1_000_000, 1_001_000), part.inputStream.readBytes())
            // nothing else is served
            val bad = (URL("http://127.0.0.1:${MediaCache.PORT}/m/../../etc/passwd").openConnection() as HttpURLConnection)
            assertEquals(404, bad.responseCode)

            // playing it again downloads nothing
            MediaCache.sync(ctx, listOf(url)); Thread.sleep(500)
            assertEquals(2, hits.get())
            // an empty list (page not loaded yet) keeps the files
            MediaCache.sync(ctx, emptyList()); Thread.sleep(300)
            assertTrue(MediaCache.local(ctx, url).isNotEmpty())
            // removed from every playlist: the file is deleted
            MediaCache.sync(ctx, listOf("http://127.0.0.1:${http.localPort}/media/h1/other.mp4"))
            val gone = System.currentTimeMillis() + 10_000
            while (MediaCache.local(ctx, url).isNotEmpty() && System.currentTimeMillis() < gone) Thread.sleep(100)
            assertEquals("", MediaCache.local(ctx, url))
            assertEquals(1, File(files, "media").listFiles()!!.count { it.name.endsWith(".mp4") })
        } finally { http.close() }
    }
}
