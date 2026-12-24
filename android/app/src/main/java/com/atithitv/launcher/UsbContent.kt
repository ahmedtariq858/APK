package com.atithitv.launcher

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.os.Build
import android.os.Environment
import android.os.ParcelFileDescriptor
import android.os.storage.StorageManager
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.InputStream
import java.security.MessageDigest
import java.util.concurrent.Executors
import java.util.zip.ZipFile

/**
 * Signage content from a pendrive. The pendrive holds an ATITHI folder, or a ZIP from the admin panel
 * ("পেনড্রাইভের জন্য নামান", atithi-usb-….zip, which also holds ATITHI/…). After the screen agrees
 * (the page shows a 10 s notice), everything is copied into the app's own storage, so it plays smoothly
 * and keeps playing after the pendrive is pulled out. Two kinds:
 *  - panel: ATITHI/atithi-usb.json (the account's signage settings) + ATITHI/media/…
 *  - simple: video / picture / .txt / .pdf files in ATITHI (full screen), or in ATITHI/section-1 and
 *    ATITHI/section-2 (split screen), ATITHI/scroll.txt for the bottom bar, ATITHI/layout.txt (full / split / portrait).
 * The files are served to the page by MediaCache's local server under /u/.
 */
object UsbContent {
    private const val TAG = "UsbContent"
    private const val KEEP_FREE = 150L * 1024 * 1024
    private val worker = Executors.newSingleThreadExecutor()

    @Volatile var status = "none"      // none | noperm | found | copying | ready | error
    @Volatile var pct = 0
    @Volatile var error = ""
    @Volatile private var foundSig = ""
    @Volatile private var foundSrc: File? = null

    private fun sp(ctx: Context) = ctx.getSharedPreferences("usb", Context.MODE_PRIVATE)
    fun dir(ctx: Context) = File(ctx.applicationContext.filesDir, "usb")

    /** Is a pendrive's content playing (until the server's settings are newer, or the admin switches back)? */
    fun isOn(ctx: Context) = sp(ctx).getBoolean("on", false) && File(dir(ctx), "content.json").isFile

    // ------------------------------------------------------------------ finding the pendrive

    private fun roots(ctx: Context): List<File> {
        val out = LinkedHashSet<File>()
        try {
            val sm = ctx.getSystemService(Context.STORAGE_SERVICE) as StorageManager
            for (v in sm.storageVolumes) {
                if (!v.isRemovable || v.state != Environment.MEDIA_MOUNTED) continue
                val d: File? = if (Build.VERSION.SDK_INT >= 30) v.directory else
                    try { v.javaClass.getMethod("getPathFile").invoke(v) as File } catch (e: Exception) { null }
                if (d != null) out.add(d)
            }
        } catch (e: Exception) { Log.w(TAG, "volumes", e) }
        // TVs that list their USB ports elsewhere
        for (base in listOf("/storage", "/mnt/media_rw", "/mnt/usb_storage", "/mnt/usb", "/mnt/sda", "/mnt/udisk")) {
            File(base).listFiles()?.forEach { f -> if (f.isDirectory && f.name !in listOf("emulated", "self", "sdcard0")) out.add(f) }
        }
        return out.toList()
    }

    /** ATITHI folder, else the newest atithi-usb*.zip, on any pendrive; or null. Sets status "noperm" when one can't be read. */
    private fun findSource(ctx: Context): File? {
        var unreadable = false
        for (r in roots(ctx)) {
            val list = r.listFiles()
            if (list == null) { if (r.exists()) unreadable = true; continue }
            list.firstOrNull { it.isDirectory && it.name.equals("ATITHI", true) }?.let { return it }
            list.filter { it.isFile && it.name.lowercase().startsWith("atithi-usb") && it.name.lowercase().endsWith(".zip") }
                .maxByOrNull { it.lastModified() }?.let { return it }
        }
        if (unreadable && !hasPermission(ctx)) status = "noperm"
        return null
    }

    fun hasPermission(ctx: Context): Boolean = when {
        Build.VERSION.SDK_INT >= 30 -> Environment.isExternalStorageManager()
        else -> ctx.checkSelfPermission(android.Manifest.permission.READ_EXTERNAL_STORAGE) == android.content.pm.PackageManager.PERMISSION_GRANTED
    }

    private fun signature(src: File): String {
        val md = MessageDigest.getInstance("SHA-1")
        fun walk(f: File) {
            if (f.isDirectory) f.listFiles()?.sortedBy { it.name }?.forEach { walk(it) }
            else md.update("${f.path}|${f.length()}|${f.lastModified()}\n".toByteArray())
        }
        walk(src)
        return md.digest().joinToString("") { "%02x".format(it) }.take(20)
    }

    /** Called every few seconds: a new pendrive content becomes "found" (the page then asks, then accept()). */
    private val scanning = java.util.concurrent.atomic.AtomicBoolean(false)
    fun scan(ctx: Context) {
        if (status == "copying" || !scanning.compareAndSet(false, true)) return
        try { scanOnce(ctx) } finally { scanning.set(false) }
    }
    private fun scanOnce(ctx: Context) {
        val src = findSource(ctx)
        if (src == null) {
            if (status == "found" || status == "error") status = "none"
            if (status == "noperm" && hasPermission(ctx)) status = "none"
            return
        }
        if (status == "noperm") status = "none"
        val sig = signature(src)
        val p = sp(ctx)
        if (sig == p.getString("sig", "") || sig == p.getString("dismissed", "")) { if (status == "found") status = "none"; return }
        if (status == "found" && sig == foundSig) return
        foundSig = sig; foundSrc = src; status = "found"; error = ""
    }

    fun dismiss(ctx: Context) {
        if (status != "found") return
        sp(ctx).edit().putString("dismissed", foundSig).apply()
        status = "none"
    }

    /** Back to the server's content; the copied files are deleted to free the space. */
    fun off(ctx: Context) {
        sp(ctx).edit().putBoolean("on", false).remove("sig").commit()
        dir(ctx).deleteRecursively()
        if (status == "ready") status = "none"
    }

    fun accept(ctx: Context) {
        val src = foundSrc ?: return
        if (status != "found") return
        status = "copying"; pct = 0
        val sig = foundSig
        worker.execute {
            try {
                copyIn(ctx, src)
                sp(ctx).edit().putString("sig", sig).putBoolean("on", true).putLong("at", System.currentTimeMillis()).commit()
                status = "ready"
            } catch (e: Exception) {
                Log.w(TAG, "copy", e)
                error = e.message ?: e.javaClass.simpleName
                status = "error"
            }
        }
    }

    /** For the page: {status, pct, error, on, at, simple, data}; data = the settings or the simple file list. */
    fun state(ctx: Context): String {
        val p = sp(ctx)
        val o = JSONObject().put("status", status).put("pct", pct).put("error", error)
            .put("on", isOn(ctx)).put("at", p.getLong("at", 0)).put("perm", hasPermission(ctx))
        if (isOn(ctx)) {
            try {
                val j = JSONObject(File(dir(ctx), "content.json").readText())
                o.put("simple", j.optString("kind") == "simple").put("data", j)
            } catch (e: Exception) { Log.w(TAG, "content.json", e) }
        }
        return o.toString()
    }

    // ------------------------------------------------------------------ copying

    private val VIDEO = setOf("mp4", "webm", "mkv", "m4v", "3gp")
    private val IMAGE = setOf("jpg", "jpeg", "png", "webp", "gif", "bmp")
    private fun ext(name: String) = name.substringAfterLast('.', "").lowercase()

    private fun copyIn(ctx: Context, src: File) {
        val tmp = File(ctx.filesDir, "usb_new")
        tmp.deleteRecursively(); tmp.mkdirs()
        val total: Long
        if (src.isFile) {
            // a ZIP from the panel: entries ATITHI/… (or at the top)
            ZipFile(src).use { z ->
                val entries = z.entries().toList().filter { !it.isDirectory }
                total = entries.sumOf { maxOf(0L, it.size) }
                checkSpace(tmp, total)
                var done = 0L
                for (e in entries) {
                    val rel = e.name.replace('\\', '/').removePrefix("ATITHI/").removePrefix("atithi/")
                    if (rel.isEmpty() || rel.split('/').any { it == ".." || it.startsWith(".") }) continue
                    val out = File(tmp, rel); out.parentFile?.mkdirs()
                    z.getInputStream(e).use { done = copyStream(it, out, done, total) }
                }
            }
        } else {
            val files = src.walkTopDown().filter { it.isFile && !it.name.startsWith(".") }.toList()
            total = files.sumOf { it.length() }
            checkSpace(tmp, total)
            var done = 0L
            for (f in files) {
                val rel = f.relativeTo(src).path.replace('\\', '/')
                val out = File(tmp, rel); out.parentFile?.mkdirs()
                f.inputStream().use { done = copyStream(it, out, done, total) }
            }
        }
        val manifest = File(tmp, "atithi-usb.json")
        if (manifest.isFile) {
            val m = JSONObject(manifest.readText())
            File(tmp, "content.json").writeText(JSONObject().put("kind", "panel").put("manifest", m).toString())
        } else {
            File(tmp, "content.json").writeText(simpleList(tmp).toString())
        }
        val live = dir(ctx)
        live.deleteRecursively()
        if (!tmp.renameTo(live)) throw IllegalStateException("could not move the copied files")
        pct = 100
    }

    private fun checkSpace(d: File, total: Long) {
        if (d.usableSpace - total < KEEP_FREE) throw IllegalStateException("space: ${total / 1048576} MB needed, ${(d.usableSpace - KEEP_FREE).coerceAtLeast(0) / 1048576} MB free")
    }

    private fun copyStream(inp: InputStream, out: File, doneBefore: Long, total: Long): Long {
        var done = doneBefore
        val buf = ByteArray(256 * 1024)
        FileOutputStream(out).use { o ->
            while (true) {
                val n = inp.read(buf); if (n < 0) break
                o.write(buf, 0, n); done += n
                if (total > 0) pct = minOf(99, (done * 100 / total).toInt())
            }
        }
        return done
    }

    /** The simple pendrive: files become playlist items (in name order); PDFs become one picture a page. */
    private fun simpleList(d: File): JSONObject {
        var n = 0
        fun safeName(f: File): String = "f${++n}.${ext(f.name)}"
        fun items(folder: File?): JSONArray {
            val a = JSONArray()
            folder?.listFiles()?.filter { it.isFile && !it.name.startsWith(".") }?.sortedWith(compareBy(String.CASE_INSENSITIVE_ORDER) { it.name })?.forEach { f ->
                val e = ext(f.name)
                when {
                    e in VIDEO || e in IMAGE -> {
                        val to = File(d, safeName(f)); f.renameTo(to)
                        a.put(JSONObject().put("type", if (e in VIDEO) "video" else "image").put("file", to.name).put("name", f.name))
                    }
                    e == "txt" && !f.name.equals("scroll.txt", true) && !f.name.equals("layout.txt", true) ->
                        a.put(JSONObject().put("type", "text").put("text", f.readText().trim().take(600)))
                    e == "pdf" -> pdfPages(f, d) { safeName(f).substringBeforeLast('.') }.forEach { p ->
                        a.put(JSONObject().put("type", "image").put("file", p).put("name", f.name))
                    }
                }
            }
            return a
        }
        val sub = { name: String -> d.listFiles()?.firstOrNull { it.isDirectory && it.name.equals(name, true) } }
        val o = JSONObject().put("kind", "simple")
            .put("root", items(d)).put("s1", items(sub("section-1"))).put("s2", items(sub("section-2"))).put("s3", items(sub("section-3")))
        d.listFiles()?.firstOrNull { it.name.equals("scroll.txt", true) }?.let { o.put("scroll", it.readText().trim().take(600)) }
        d.listFiles()?.firstOrNull { it.name.equals("layout.txt", true) }?.let { o.put("layout", it.readText().trim().lowercase().take(40)) }
        return o
    }

    private fun pdfPages(pdf: File, d: File, base: () -> String): List<String> {
        val out = ArrayList<String>()
        try {
            ParcelFileDescriptor.open(pdf, ParcelFileDescriptor.MODE_READ_ONLY).use { fd ->
                PdfRenderer(fd).use { r ->
                    val b = base()
                    for (i in 0 until minOf(r.pageCount, 60)) {
                        r.openPage(i).use { page ->
                            val scale = 1920f / maxOf(page.width, page.height)
                            val bmp = Bitmap.createBitmap((page.width * scale).toInt().coerceAtLeast(1), (page.height * scale).toInt().coerceAtLeast(1), Bitmap.Config.ARGB_8888)
                            bmp.eraseColor(Color.WHITE)
                            page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                            val name = "$b-p${i + 1}.jpg"
                            FileOutputStream(File(d, name)).use { bmp.compress(Bitmap.CompressFormat.JPEG, 88, it) }
                            bmp.recycle()
                            out.add(name)
                        }
                    }
                }
            }
        } catch (e: Exception) { Log.w(TAG, "pdf ${pdf.name}", e) }
        return out
    }
}
