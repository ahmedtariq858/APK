package com.atithitv.setup.adb

import java.math.BigInteger

/**
 * Edwards25519 group arithmetic (extended coordinates, BigInteger), as much as SPAKE2 needs:
 * add, subtract, scalar multiply, encode and decode. Speed does not matter here — a pairing does
 * a handful of multiplications.
 */
object Ed25519 {
    val P: BigInteger = BigInteger.ONE.shiftLeft(255).subtract(BigInteger.valueOf(19))
    /** Order of the prime-order subgroup. */
    val L: BigInteger = BigInteger.ONE.shiftLeft(252).add(BigInteger("27742317777372353535851937790883648493"))
    private val TWO = BigInteger.valueOf(2)
    private val D: BigInteger = BigInteger.valueOf(-121665).multiply(BigInteger.valueOf(121666).modInverse(P)).mod(P)
    private val D2: BigInteger = D.multiply(TWO).mod(P)
    private val SQRT_M1: BigInteger = TWO.modPow(P.subtract(BigInteger.ONE).shiftRight(2), P)

    /** A point in extended coordinates: x = X/Z, y = Y/Z, x·y = T/Z. */
    class Point(val x: BigInteger, val y: BigInteger, val z: BigInteger, val t: BigInteger)

    val IDENTITY = Point(BigInteger.ZERO, BigInteger.ONE, BigInteger.ONE, BigInteger.ZERO)
    val BASE: Point = run {
        val y = BigInteger.valueOf(4).multiply(BigInteger.valueOf(5).modInverse(P)).mod(P)
        decode(encodeAffine(recoverX(y, 0)!!, y))
    }

    private fun m(a: BigInteger) = a.mod(P)

    fun add(p: Point, q: Point): Point {
        val a = m(p.y.subtract(p.x).multiply(q.y.subtract(q.x)))
        val b = m(p.y.add(p.x).multiply(q.y.add(q.x)))
        val c = m(p.t.multiply(D2).multiply(q.t))
        val d = m(p.z.multiply(TWO).multiply(q.z))
        val e = b.subtract(a); val f = d.subtract(c); val g = d.add(c); val h = b.add(a)
        return Point(m(e.multiply(f)), m(g.multiply(h)), m(f.multiply(g)), m(e.multiply(h)))
    }

    fun negate(p: Point) = Point(m(p.x.negate()), p.y, p.z, m(p.t.negate()))
    fun sub(p: Point, q: Point) = add(p, negate(q))

    /** k·p for any non-negative integer k (no reduction of k: small-order parts matter in SPAKE2). */
    fun mul(k: BigInteger, p: Point): Point {
        var r = IDENTITY
        for (i in k.bitLength() - 1 downTo 0) {
            r = add(r, r)
            if (k.testBit(i)) r = add(r, p)
        }
        return r
    }

    fun encode(p: Point): ByteArray {
        val zi = p.z.modInverse(P)
        return encodeAffine(m(p.x.multiply(zi)), m(p.y.multiply(zi)))
    }

    private fun encodeAffine(x: BigInteger, y: BigInteger): ByteArray {
        val out = toLe(y, 32)
        if (x.testBit(0)) out[31] = (out[31].toInt() or 0x80).toByte()
        return out
    }

    private fun recoverX(y: BigInteger, sign: Int): BigInteger? {
        val y2 = m(y.multiply(y))
        val u = m(y2.subtract(BigInteger.ONE))
        val v = m(D.multiply(y2).add(BigInteger.ONE))
        val x2 = m(u.multiply(v.modInverse(P)))
        var x = x2.modPow(P.add(BigInteger.valueOf(3)).shiftRight(3), P)
        if (m(x.multiply(x).subtract(x2)).signum() != 0) x = m(x.multiply(SQRT_M1))
        if (m(x.multiply(x).subtract(x2)).signum() != 0) return null
        if (x.signum() == 0 && sign == 1) return null
        if (x.testBit(0) != (sign == 1)) x = P.subtract(x)
        return x
    }

    /** Decodes a 32-byte point; throws if it is not on the curve. */
    fun decode(b: ByteArray): Point {
        require(b.size == 32) { "point must be 32 bytes" }
        val sign = (b[31].toInt() shr 7) and 1
        val yb = b.copyOf(); yb[31] = (yb[31].toInt() and 0x7f).toByte()
        val y = fromLe(yb)
        require(y < P) { "point not canonical" }
        val x = recoverX(y, sign) ?: throw IllegalArgumentException("point not on the curve")
        return Point(x, y, BigInteger.ONE, m(x.multiply(y)))
    }

    fun fromLe(b: ByteArray): BigInteger = BigInteger(1, b.reversedArray())

    fun toLe(v: BigInteger, len: Int): ByteArray {
        val be = v.toByteArray()
        val out = ByteArray(len)
        for (i in be.indices) {
            val j = be.size - 1 - i
            if (i < len) out[i] = be[j]
        }
        return out
    }

    fun equal(p: Point, q: Point) = encode(p).contentEquals(encode(q))
}
