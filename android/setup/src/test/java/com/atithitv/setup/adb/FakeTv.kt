package com.atithitv.setup.adb

import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.io.OutputStream
import java.net.ServerSocket
import java.net.Socket
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.security.Signature
import java.security.interfaces.RSAPublicKey
import java.util.concurrent.CopyOnWriteArrayList
import kotlin.concurrent.thread

/**
 * A pretend TV for tests: a wireless-debugging pairing port and an adbd port (TLS like Android 11+,
 * or classic RSA AUTH like older TVs). Shell commands are answered from [shellReplies].
 */
class FakeTv(private val code: String = "482913", val tlsMode: Boolean = true) : AutoCloseable {
    private val key = AdbKey.create()
    val paired = CopyOnWriteArrayList<RSAPublicKey>()
    val commands = CopyOnWriteArrayList<String>()
    val installed = CopyOnWriteArrayList<Int>()
    val pushed = CopyOnWriteArrayList<String>()
    val shellReplies = mutableMapOf<String, String>()
    val errors = CopyOnWriteArrayList<Throwable>()
    private val pairServer = ServerSocket(0)
    private val adbServer = ServerSocket(0)
    val pairPort get() = pairServer.localPort
    val adbPort get() = adbServer.localPort

    init {
        thread(isDaemon = true) { while (!pairServer.isClosed) { val s = try { pairServer.accept() } catch (e: Exception) { break }; thread(isDaemon = true) { pairOne(s) } } }
        thread(isDaemon = true) { while (!adbServer.isClosed) { val s = try { adbServer.accept() } catch (e: Exception) { break }; thread(isDaemon = true) { serveOne(s) } } }
    }

    private fun pairOne(s: Socket) = try {
        s.use {
            val tls = Tls.wrap(Tls.context(key), it, "localhost", pairPort, client = false)
            val their = Pairing.exchange(tls, code, "adb-FAKETV-guid".toByteArray(), alice = false, peerType = Pairing.PEER_DEVICE_GUID)
            paired += AdbKey.parseAndroidPubkey(their.toByteArray())
        }
    } catch (e: Exception) { errors += e }

    private fun serveOne(s: Socket) = try {
        s.use { sock ->
            var input: InputStream = sock.getInputStream(); var output: OutputStream = sock.getOutputStream()
            fun send(m: AdbMessage) = m.write(output)
            fun recv() = AdbMessage.read(input)
            val cnxn = recv(); check(cnxn.command == AdbMessage.CNXN)
            if (tlsMode) {
                send(AdbMessage(AdbMessage.STLS, AdbMessage.STLS_VERSION, 0))
                check(recv().command == AdbMessage.STLS)
                val tls = Tls.wrap(Tls.context(key), sock, "localhost", adbPort, client = false, needClientCert = true)
                val cert = tls.session.peerCertificates[0].publicKey as RSAPublicKey
                if (paired.none { it.modulus == cert.modulus }) return@use // not paired: hang up, like adbd
                input = tls.inputStream; output = tls.outputStream
            } else {
                val token = ByteArray(20) { it.toByte() }
                send(AdbMessage(AdbMessage.AUTH, AdbMessage.AUTH_TOKEN, 0, token))
                while (true) {
                    val a = recv(); check(a.command == AdbMessage.AUTH)
                    if (a.arg0 == AdbMessage.AUTH_SIGNATURE) {
                        val ok = paired.any { k -> Signature.getInstance("NONEwithRSA").run {
                            initVerify(k); update(Spake2.hex("3021300906052b0e03021a05000414")); update(token); verify(a.data) } }
                        if (ok) break
                        send(AdbMessage(AdbMessage.AUTH, AdbMessage.AUTH_TOKEN, 0, token))
                    } else if (a.arg0 == AdbMessage.AUTH_RSAPUBLICKEY) {
                        paired += AdbKey.parseAndroidPubkey(a.data) // "Allow" pressed on the TV
                        break
                    }
                }
            }
            send(AdbMessage(AdbMessage.CNXN, AdbMessage.VERSION, 4096,
                "device::ro.product.name=fake;ro.product.model=Fake TV;ro.product.device=fake;features=cmd\u0000".toByteArray()))
            var nextId = 100
            while (true) {
                val m = try { recv() } catch (e: Exception) { return@use }
                if (m.command != AdbMessage.OPEN) continue
                val dest = String(m.data).trimEnd('\u0000'); val local = nextId++; val remote = m.arg0
                send(AdbMessage(AdbMessage.OKAY, local, remote))
                fun reply(text: String) {
                    if (text.isNotEmpty()) { send(AdbMessage(AdbMessage.WRTE, local, remote, text.toByteArray())); recv() }
                    send(AdbMessage(AdbMessage.CLSE, local, remote))
                    recv() // their CLSE
                }
                fun readStream(n: Int): ByteArray {
                    val buf = ByteArrayOutputStream()
                    while (buf.size() < n) { val w = recv(); if (w.command == AdbMessage.WRTE) { buf.write(w.data); send(AdbMessage(AdbMessage.OKAY, local, remote)) } }
                    return buf.toByteArray()
                }
                when {
                    dest.startsWith("shell:") -> { val c = dest.removePrefix("shell:"); commands += c
                        reply(shellReplies.entries.firstOrNull { c.startsWith(it.key) }?.value ?: if (c.startsWith("echo ")) c.removePrefix("echo ") + "\n" else "") }
                    dest.startsWith("exec:cmd package install") -> {
                        val size = Regex("-S (\\d+)").find(dest)!!.groupValues[1].toInt()
                        installed += readStream(size).size; commands += dest
                        reply("Success\n")
                    }
                    dest == "sync:" -> {
                        // SEND path,mode / DATA… / DONE → OKAY ; then QUIT
                        val buf = ByteArrayOutputStream()
                        fun need(n: Int) { while (buf.size() < n) { val w = recv(); if (w.command == AdbMessage.WRTE) { buf.write(w.data); send(AdbMessage(AdbMessage.OKAY, local, remote)) } } }
                        need(8)
                        var b = buf.toByteArray(); var len = ByteBuffer.wrap(b, 4, 4).order(ByteOrder.LITTLE_ENDIAN).int
                        need(8 + len); b = buf.toByteArray()
                        val path = String(b, 8, len).substringBefore(','); var pos = 8 + len; var total = 0
                        while (true) {
                            need(pos + 8); b = buf.toByteArray()
                            val id = String(b, pos, 4); len = ByteBuffer.wrap(b, pos + 4, 4).order(ByteOrder.LITTLE_ENDIAN).int
                            if (id == "DONE") break
                            need(pos + 8 + len); total += len; pos += 8 + len
                        }
                        pushed += "$path:$total"
                        send(AdbMessage(AdbMessage.WRTE, local, remote, "OKAY\u0000\u0000\u0000\u0000".toByteArray())); recv()
                        recv() // QUIT
                        send(AdbMessage(AdbMessage.CLSE, local, remote)); recv()
                    }
                    else -> send(AdbMessage(AdbMessage.CLSE, local, remote))
                }
            }
        }
    } catch (e: Exception) { errors += e }

    override fun close() { pairServer.close(); adbServer.close() }
}
