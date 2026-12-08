package com.atithitv.setup.adb

import java.math.BigInteger
import java.security.MessageDigest
import java.security.SecureRandom

/**
 * SPAKE2 over Edwards25519, byte-for-byte the variant in BoringSSL's crypto/curve25519/spake25519.cc
 * (including its "password scalar hack"), which ADB wireless-debugging pairing uses.
 * Alice is the pairing client (the phone), Bob the server (the TV).
 */
class Spake2(
    private val alice: Boolean,
    private val myName: ByteArray,
    private val theirName: ByteArray,
    private val random: SecureRandom = SecureRandom()
) {
    companion object {
        // Points M and N from spake25519.cc (encoded form of the documented x, y).
        private val M = Ed25519.decode(hex("5ada7e4bf6ddd9adb6626d32131c6b5c51a1e347a3478f53cfcf441b88eed12e"))
        private val N = Ed25519.decode(hex("10e3df0ae37d8e7a99b5fe74b44672103dbddcbd06af680d71329a11693bc778"))

        fun hex(s: String) = ByteArray(s.length / 2) { s.substring(it * 2, it * 2 + 2).toInt(16).toByte() }

        /** x25519_sc_reduce: a 64-byte little-endian number modulo L. */
        fun scReduce(b: ByteArray): BigInteger = Ed25519.fromLe(b).mod(Ed25519.L)
    }

    private lateinit var privateKey: BigInteger
    private lateinit var passwordScalar: BigInteger
    private lateinit var passwordHash: ByteArray
    private lateinit var myMsg: ByteArray

    fun generateMessage(password: ByteArray): ByteArray {
        val tmp = ByteArray(64).also { random.nextBytes(it) }
        // reduce, then multiply by the cofactor (8) — left_shift_3 on the 32-byte value
        privateKey = scReduce(tmp).shiftLeft(3)
        val p = Ed25519.mul(privateKey, Ed25519.BASE)

        passwordHash = MessageDigest.getInstance("SHA-512").digest(password)
        var ps = scReduce(passwordHash)
        // add l, 2l, 4l so the scalar becomes a multiple of eight (bits checked one after another)
        var order = Ed25519.L
        for (bit in 0..2) {
            if (ps.testBit(bit)) ps = ps.add(order)
            order = order.shiftLeft(1)
        }
        passwordScalar = ps

        val mask = Ed25519.mul(passwordScalar, if (alice) M else N)
        myMsg = Ed25519.encode(Ed25519.add(p, mask))
        return myMsg.copyOf()
    }

    /** The 64-byte shared key, or an exception if their message is not a valid point. */
    fun processMessage(theirMsg: ByteArray): ByteArray {
        require(theirMsg.size == 32) { "SPAKE2 message must be 32 bytes" }
        val qStar = Ed25519.decode(theirMsg)
        val peersMask = Ed25519.mul(passwordScalar, if (alice) N else M)
        val q = Ed25519.sub(qStar, peersMask)
        val dh = Ed25519.encode(Ed25519.mul(privateKey, q))

        val sha = MessageDigest.getInstance("SHA-512")
        fun put(data: ByteArray) {
            val len = ByteArray(8)
            var l = data.size.toLong()
            for (i in 0 until 8) { len[i] = (l and 0xff).toByte(); l = l shr 8 }
            sha.update(len); sha.update(data)
        }
        if (alice) { put(myName); put(theirName); put(myMsg); put(theirMsg) }
        else { put(theirName); put(myName); put(theirMsg); put(myMsg) }
        put(dh)
        put(passwordHash)
        return sha.digest()
    }
}
