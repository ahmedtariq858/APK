package com.atithitv.setup.adb

import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.IOException
import java.net.InetSocketAddress
import java.net.Socket
import java.nio.ByteBuffer
import java.nio.ByteOrder
import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec
import javax.net.ssl.SSLSocket

/**
 * ADB wireless-debugging pairing ("Pair device with pairing code"), the same steps as `adb pair`:
 * TLS 1.3 → SPAKE2 with (code + exported TLS key) → AES-128-GCM → swap PeerInfo (our public key).
 * After this the TV accepts our key on its wireless-debugging port.
 */
object Pairing {
    private val CLIENT_NAME = "adb pair client\u0000".toByteArray()
    private val SERVER_NAME = "adb pair server\u0000".toByteArray()
    private val HKDF_INFO = "adb pairing_auth aes-128-gcm key".toByteArray()
    const val PEER_INFO_SIZE = 1 shl 13
    const val TYPE_SPAKE2 = 0
    const val TYPE_PEER_INFO = 1
    const val PEER_RSA_PUB_KEY = 0
    const val PEER_DEVICE_GUID = 1

    /** Pairs with host:port using the 6-digit code; returns the TV's PeerInfo text (its GUID). */
    fun pair(host: String, port: Int, code: String, key: AdbKey, myName: String, timeoutMs: Int = 15_000): String {
        Socket().use { plain ->
            plain.connect(InetSocketAddress(host, port), timeoutMs)
            plain.soTimeout = timeoutMs
            plain.tcpNoDelay = true
            val tls = Tls.wrap(Tls.context(key), plain, host, port, client = true)
            return exchange(tls, code, key.pubkeyLine(myName), alice = true, peerType = PEER_RSA_PUB_KEY)
        }
    }

    /** Both roles (the TV side is used by tests). Returns the other side's PeerInfo data as text. */
    fun exchange(tls: SSLSocket, code: String, myInfo: ByteArray, alice: Boolean, peerType: Int): String {
        val input = DataInputStream(tls.inputStream)
        val output = DataOutputStream(tls.outputStream)
        val password = code.toByteArray() + Tls.exportKey(tls)
        val spake = if (alice) Spake2(true, CLIENT_NAME, SERVER_NAME) else Spake2(false, SERVER_NAME, CLIENT_NAME)

        writePacket(output, TYPE_SPAKE2, spake.generateMessage(password))
        val theirMsg = readPacket(input, TYPE_SPAKE2)
        val keyMaterial = spake.processMessage(theirMsg)
        val aes = Aes(hkdfSha256(keyMaterial, HKDF_INFO, 16))

        val info = ByteArray(PEER_INFO_SIZE)
        info[0] = peerType.toByte()
        System.arraycopy(myInfo, 0, info, 1, minOf(myInfo.size, PEER_INFO_SIZE - 1))
        writePacket(output, TYPE_PEER_INFO, aes.encrypt(info))
        val theirs = try { aes.decrypt(readPacket(input, TYPE_PEER_INFO)) }
            catch (e: Exception) { throw IOException("pairing code is wrong", e) }
        if (theirs.size != PEER_INFO_SIZE) throw IOException("bad PeerInfo size ${theirs.size}")
        return String(theirs, 1, theirs.size - 1).substringBefore('\u0000')
    }

    private fun writePacket(out: DataOutputStream, type: Int, payload: ByteArray) {
        val h = ByteBuffer.allocate(6).order(ByteOrder.BIG_ENDIAN).put(1).put(type.toByte()).putInt(payload.size)
        out.write(h.array()); out.write(payload); out.flush()
    }

    private fun readPacket(input: DataInputStream, expected: Int): ByteArray {
        val h = ByteArray(6).also { input.readFully(it) }
        val b = ByteBuffer.wrap(h).order(ByteOrder.BIG_ENDIAN)
        val version = b.get().toInt(); val type = b.get().toInt(); val size = b.int
        if (version != 1) throw IOException("pairing version $version not supported")
        if (type != expected) throw IOException("unexpected pairing packet $type (wanted $expected)")
        if (size <= 0 || size > 2 * PEER_INFO_SIZE) throw IOException("bad pairing packet size $size")
        return ByteArray(size).also { input.readFully(it) }
    }

    /** HKDF-SHA256 with no salt. */
    fun hkdfSha256(ikm: ByteArray, info: ByteArray, len: Int): ByteArray {
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(ByteArray(32), "HmacSHA256"))
        val prk = mac.doFinal(ikm)
        mac.init(SecretKeySpec(prk, "HmacSHA256"))
        val out = ByteArray(len); var t = ByteArray(0); var pos = 0; var i = 1
        while (pos < len) {
            mac.update(t); mac.update(info); mac.update(i.toByte())
            t = mac.doFinal()
            val n = minOf(t.size, len - pos); System.arraycopy(t, 0, out, pos, n); pos += n; i++
        }
        return out
    }

    /** AES-128-GCM with a 12-byte nonce = message counter (little-endian), one counter per direction. */
    private class Aes(private val key: ByteArray) {
        private var enc = 0L
        private var dec = 0L
        private fun iv(n: Long) = ByteBuffer.allocate(12).order(ByteOrder.LITTLE_ENDIAN).putLong(n).array()
        fun encrypt(b: ByteArray): ByteArray = Cipher.getInstance("AES/GCM/NoPadding").run {
            init(Cipher.ENCRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, iv(enc++))); doFinal(b)
        }
        fun decrypt(b: ByteArray): ByteArray = Cipher.getInstance("AES/GCM/NoPadding").run {
            init(Cipher.DECRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, iv(dec++))); doFinal(b)
        }
    }
}
