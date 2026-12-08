package com.atithitv.setup.adb

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import java.io.File
import java.math.BigInteger

class Spake2Test {
    private val client = "adb pair client\u0000".toByteArray()
    private val server = "adb pair server\u0000".toByteArray()
    private fun hex(b: ByteArray) = b.joinToString("") { "%02x".format(it) }

    @Test fun curvePointsAreTheDocumentedOnes() {
        // x, y of N and M as written in spake25519.cc
        val n = Ed25519.decode(Spake2.hex("10e3df0ae37d8e7a99b5fe74b44672103dbddcbd06af680d71329a11693bc778"))
        val zi = n.z.modInverse(Ed25519.P)
        assertEquals(BigInteger("49918732221787544735331783592030787422991506689877079631459872391322455579424"), n.x.multiply(zi).mod(Ed25519.P))
        assertEquals(BigInteger("54629554431565467720832445949441049581317094546788069926228343916274969994000"), n.y.multiply(zi).mod(Ed25519.P))
        // the base point has order L
        assertTrue(Ed25519.equal(Ed25519.mul(Ed25519.L, Ed25519.BASE), Ed25519.IDENTITY))
        assertEquals("5866666666666666666666666666666666666666666666666666666666666666", hex(Ed25519.encode(Ed25519.BASE)))
    }

    @Test fun aliceAndBobAgree() {
        val pw = "123456".toByteArray() + ByteArray(64) { it.toByte() }
        val a = Spake2(true, client, server); val b = Spake2(false, server, client)
        val am = a.generateMessage(pw); val bm = b.generateMessage(pw)
        assertArrayEquals(a.processMessage(bm), b.processMessage(am))
    }

    @Test fun wrongPasswordGivesAnotherKey() {
        val a = Spake2(true, client, server); val b = Spake2(false, server, client)
        val am = a.generateMessage("111111".toByteArray()); val bm = b.generateMessage("222222".toByteArray())
        assertTrue(!a.processMessage(bm).contentEquals(b.processMessage(am)))
    }

    /** Against BoringSSL itself (the code adbd uses): -DspakeRef=/path/to/spake_ref (see the README). */
    private fun againstBoringSsl(kotlinIsAlice: Boolean) {
        val ref = System.getProperty("spakeRef") ?: ""
        assumeTrue("BoringSSL reference not given", ref.isNotEmpty() && File(ref).canExecute())
        repeat(5) {
            val pw = "48291${it}".toByteArray() + ByteArray(64) { i -> (i * 7 + it).toByte() }
            val me = if (kotlinIsAlice) Spake2(true, client, server) else Spake2(false, server, client)
            val p = ProcessBuilder(ref, if (kotlinIsAlice) "bob" else "alice", hex(pw)).start()
            val out = p.inputStream.bufferedReader()
            val theirMsg = Spake2.hex(out.readLine())
            val myMsg = me.generateMessage(pw)
            p.outputStream.write((hex(myMsg) + "\n").toByteArray()); p.outputStream.flush()
            val theirKey = out.readLine()
            assertEquals(0, p.waitFor())
            assertEquals(theirKey, hex(me.processMessage(theirMsg)))
        }
    }
    @Test fun kotlinAliceWithBoringSslBob() = againstBoringSsl(true)
    @Test fun kotlinBobWithBoringSslAlice() = againstBoringSsl(false)
}
