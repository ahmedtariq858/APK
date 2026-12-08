package com.atithitv.setup.adb

import java.io.ByteArrayOutputStream
import java.io.Closeable
import java.io.EOFException
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.net.InetSocketAddress
import java.net.Socket
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** One ADB packet. */
class AdbMessage(val command: Int, val arg0: Int, val arg1: Int, val data: ByteArray = ByteArray(0)) {
    companion object {
        const val SYNC = 0x434e5953; const val CNXN = 0x4e584e43; const val AUTH = 0x48545541
        const val OPEN = 0x4e45504f; const val OKAY = 0x59414b4f; const val CLSE = 0x45534c43
        const val WRTE = 0x45545257; const val STLS = 0x534c5453
        const val VERSION = 0x01000001          // checksums optional
        const val STLS_VERSION = 0x01000000
        const val MAX_DATA = 256 * 1024
        const val AUTH_TOKEN = 1; const val AUTH_SIGNATURE = 2; const val AUTH_RSAPUBLICKEY = 3

        fun read(input: InputStream): AdbMessage {
            val h = readFully(input, 24)
            val b = ByteBuffer.wrap(h).order(ByteOrder.LITTLE_ENDIAN)
            val cmd = b.int; val a0 = b.int; val a1 = b.int; val len = b.int; b.int; val magic = b.int
            if (magic != cmd.inv()) throw IOException("bad ADB packet")
            if (len < 0 || len > 1024 * 1024) throw IOException("bad ADB packet length $len")
            return AdbMessage(cmd, a0, a1, readFully(input, len))
        }

        fun readFully(input: InputStream, n: Int): ByteArray {
            val out = ByteArray(n); var off = 0
            while (off < n) { val r = input.read(out, off, n - off); if (r < 0) throw EOFException("connection closed"); off += r }
            return out
        }

        fun name(cmd: Int) = String(ByteBuffer.allocate(4).order(ByteOrder.LITTLE_ENDIAN).putInt(cmd).array())
    }

    fun write(out: OutputStream) {
        var sum = 0; for (x in data) sum += x.toInt() and 0xff
        val b = ByteBuffer.allocate(24 + data.size).order(ByteOrder.LITTLE_ENDIAN)
        b.putInt(command).putInt(arg0).putInt(arg1).putInt(data.size).putInt(sum).putInt(command.inv()).put(data)
        out.write(b.array()); out.flush()
    }

    override fun toString() = "${name(command)}($arg0, $arg1, ${data.size} bytes)"
}

/**
 * An ADB connection to a TV over Wi-Fi, like `adb connect`: classic RSA AUTH ("Allow USB debugging?"
 * on older TVs, port 5555) or TLS when the TV asks for it (Android 11+ wireless debugging, after pairing).
 * One stream at a time — enough for setting up a TV.
 */
class AdbClient private constructor(private val socket: Socket, private val key: AdbKey) : Closeable {
    private var input: InputStream = socket.getInputStream()
    private var output: OutputStream = socket.getOutputStream()
    var maxData = 4096; private set
    var banner = ""; private set
    var tls = false; private set
    private var nextId = 1

    companion object {
        /**
         * Connects and logs in. [onAuthPrompt] runs when the TV has to show "Allow debugging?" (old TVs).
         * Wireless-debugging TVs that were not paired with this phone close the connection after TLS.
         */
        fun connect(host: String, port: Int, key: AdbKey, myName: String, onAuthPrompt: () -> Unit = {}, timeoutMs: Int = 15_000): AdbClient {
            val s = Socket()
            s.connect(InetSocketAddress(host, port), timeoutMs)
            s.tcpNoDelay = true
            s.soTimeout = timeoutMs
            val c = AdbClient(s, key)
            try { c.handshake(host, port, myName, onAuthPrompt, timeoutMs) } catch (e: Exception) { c.close(); throw e }
            return c
        }
    }

    private fun send(m: AdbMessage) = m.write(output)
    private fun recv() = AdbMessage.read(input)

    private fun handshake(host: String, port: Int, myName: String, onAuthPrompt: () -> Unit, timeoutMs: Int) {
        send(AdbMessage(AdbMessage.CNXN, AdbMessage.VERSION, AdbMessage.MAX_DATA, "host::\u0000".toByteArray()))
        var sentSignature = false
        while (true) {
            val m = try { recv() } catch (e: EOFException) {
                throw IOException(if (tls) "TV refused this phone — pair first (wireless debugging)" else "TV closed the connection", e)
            }
            when (m.command) {
                AdbMessage.STLS -> {
                    send(AdbMessage(AdbMessage.STLS, AdbMessage.STLS_VERSION, 0))
                    val t = try { Tls.wrap(Tls.context(key), socket, host, port, client = true) }
                        catch (e: Exception) { throw IOException("TV refused this phone — pair first (wireless debugging)", e) }
                    input = t.inputStream; output = t.outputStream; tls = true
                }
                AdbMessage.AUTH -> {
                    if (m.arg0 != AdbMessage.AUTH_TOKEN) throw IOException("unexpected AUTH ${m.arg0}")
                    if (!sentSignature) {
                        sentSignature = true
                        send(AdbMessage(AdbMessage.AUTH, AdbMessage.AUTH_SIGNATURE, 0, key.signToken(m.data)))
                    } else {
                        // our key is new to this TV: it shows "Allow debugging?"; wait for someone to press Allow
                        send(AdbMessage(AdbMessage.AUTH, AdbMessage.AUTH_RSAPUBLICKEY, 0, key.pubkeyLine(myName)))
                        onAuthPrompt()
                        socket.soTimeout = 120_000
                    }
                }
                AdbMessage.CNXN -> {
                    maxData = minOf(m.arg1, AdbMessage.MAX_DATA).coerceAtLeast(1024)
                    banner = String(m.data).trimEnd('\u0000')
                    socket.soTimeout = timeoutMs
                    return
                }
                else -> { /* ignore anything else before CNXN */ }
            }
        }
    }

    /** A device property from the CNXN banner (ro.product.model …). */
    fun prop(name: String): String = banner.substringAfter("::", "").split(';')
        .firstOrNull { it.startsWith("$name=") }?.substringAfter('=') ?: ""

    /** Opens a stream; returns (localId, remoteId). */
    private fun open(dest: String): Pair<Int, Int> {
        val local = nextId++
        send(AdbMessage(AdbMessage.OPEN, local, 0, (dest + "\u0000").toByteArray()))
        while (true) {
            val m = recv()
            when {
                m.command == AdbMessage.OKAY && m.arg1 == local -> return local to m.arg0
                m.command == AdbMessage.CLSE && m.arg1 == local -> throw IOException("TV refused '$dest'")
                // leftovers of an earlier stream: acknowledge and move on
                m.command == AdbMessage.WRTE -> send(AdbMessage(AdbMessage.OKAY, m.arg1, m.arg0))
            }
        }
    }

    /** Writes data on a stream, waiting for the TV's OKAY after each packet (ADB flow control). */
    private fun write(local: Int, remote: Int, data: ByteArray, off: Int = 0, len: Int = data.size, sink: ByteArrayOutputStream? = null) {
        var pos = off
        val end = off + len
        while (pos < end) {
            val n = minOf(maxData, end - pos)
            send(AdbMessage(AdbMessage.WRTE, local, remote, data.copyOfRange(pos, pos + n)))
            pos += n
            while (true) {
                val m = recv()
                if (m.command == AdbMessage.OKAY && m.arg1 == local) break
                if (m.command == AdbMessage.WRTE && m.arg1 == local) { sink?.write(m.data); send(AdbMessage(AdbMessage.OKAY, local, remote)); continue }
                if (m.command == AdbMessage.CLSE && m.arg1 == local) throw IOException("stream closed by the TV")
            }
        }
    }

    /** Reads a stream to its end. */
    private fun readAll(local: Int, remote: Int, sink: ByteArrayOutputStream = ByteArrayOutputStream()): ByteArray {
        while (true) {
            val m = recv()
            if (m.arg1 != local) continue
            when (m.command) {
                AdbMessage.WRTE -> { sink.write(m.data); send(AdbMessage(AdbMessage.OKAY, local, remote)) }
                AdbMessage.CLSE -> { send(AdbMessage(AdbMessage.CLSE, local, remote)); return sink.toByteArray() }
            }
        }
    }

    /** Runs a shell command and returns its output (stdout and stderr together), without \r. */
    fun shell(cmd: String, timeoutMs: Int = 60_000): String {
        val old = socket.soTimeout
        socket.soTimeout = timeoutMs
        try {
            val (l, r) = open("shell:$cmd")
            return String(readAll(l, r)).replace("\r", "")
        } finally { socket.soTimeout = old }
    }

    /** `exec:` with data on stdin (no tty, binary-safe). */
    fun execWithInput(cmd: String, data: ByteArray, timeoutMs: Int = 300_000): String {
        val old = socket.soTimeout
        socket.soTimeout = timeoutMs
        try {
            val (l, r) = open("exec:$cmd")
            val sink = ByteArrayOutputStream()
            write(l, r, data, sink = sink)
            return String(readAll(l, r, sink)).replace("\r", "")
        } finally { socket.soTimeout = old }
    }

    /** Copies a file to the TV with the sync protocol (`adb push`). */
    fun push(data: ByteArray, remotePath: String, mode: Int = 420) {
        val old = socket.soTimeout
        socket.soTimeout = 300_000
        try {
            val (l, r) = open("sync:")
            fun req(id: String, payload: ByteArray): ByteArray =
                ByteBuffer.allocate(8 + payload.size).order(ByteOrder.LITTLE_ENDIAN).put(id.toByteArray()).putInt(payload.size).put(payload).array()
            val out = ByteArrayOutputStream()
            out.write(req("SEND", "$remotePath,$mode".toByteArray()))
            var pos = 0
            while (pos < data.size) { val n = minOf(64 * 1024, data.size - pos); out.write(req("DATA", data.copyOfRange(pos, pos + n))); pos += n }
            out.write(ByteBuffer.allocate(8).order(ByteOrder.LITTLE_ENDIAN).put("DONE".toByteArray()).putInt((System.currentTimeMillis() / 1000).toInt()).array())
            val all = out.toByteArray()
            write(l, r, all)
            // reply: OKAY or FAIL <len> <message>
            val reply = ByteArrayOutputStream()
            while (reply.size() < 8) {
                val m = recv()
                if (m.arg1 != l) continue
                if (m.command == AdbMessage.WRTE) { reply.write(m.data); send(AdbMessage(AdbMessage.OKAY, l, r)) }
                if (m.command == AdbMessage.CLSE) break
            }
            val rb = reply.toByteArray()
            send(AdbMessage(AdbMessage.WRTE, l, r, req("QUIT", ByteArray(0))))
            try { readAll(l, r) } catch (e: IOException) { /* the TV may just close */ }
            if (rb.size < 4 || String(rb, 0, 4) != "OKAY") throw IOException("push failed: " + (if (rb.size > 8) String(rb, 8, rb.size - 8) else "no reply"))
        } finally { socket.soTimeout = old }
    }

    /** Installs (or updates) an APK: streamed `cmd package install`, else push + pm install. */
    fun install(apk: ByteArray, replace: Boolean = true): String {
        val flag = if (replace) "-r " else ""
        val direct = try { execWithInput("cmd package install $flag-S ${apk.size}", apk) } catch (e: IOException) { e.message ?: "" }
        if (direct.contains("Success")) return "Success"
        val tmp = "/data/local/tmp/tvsetup.apk"
        push(apk, tmp)
        val out = shell("pm install $flag$tmp", 300_000)
        shell("rm -f $tmp")
        return if (out.contains("Success")) "Success" else out.trim().ifEmpty { direct.trim() }
    }

    override fun close() { try { socket.close() } catch (e: IOException) { /* gone */ } }
}
