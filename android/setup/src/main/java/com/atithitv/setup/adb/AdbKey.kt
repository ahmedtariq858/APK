package com.atithitv.setup.adb

import org.bouncycastle.asn1.x500.X500Name
import org.bouncycastle.cert.jcajce.JcaX509CertificateConverter
import org.bouncycastle.cert.jcajce.JcaX509v3CertificateBuilder
import org.bouncycastle.operator.jcajce.JcaContentSignerBuilder
import java.io.File
import java.math.BigInteger
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.PrivateKey
import java.security.Signature
import java.security.cert.CertificateFactory
import java.security.cert.X509Certificate
import java.security.interfaces.RSAPublicKey
import java.security.spec.PKCS8EncodedKeySpec
import java.util.Base64
import java.util.Date

/**
 * The phone's ADB identity: an RSA-2048 key (the same kind `adb` keeps in ~/.android/adbkey) and a
 * self-signed certificate for it, which TLS (wireless debugging) presents to the TV.
 */
class AdbKey(val privateKey: PrivateKey, val publicKey: RSAPublicKey, val certificate: X509Certificate) {
    companion object {
        private const val MODULUS_SIZE = 256
        private const val MODULUS_WORDS = MODULUS_SIZE / 4

        /** Loads the key from `dir`, or makes and saves one. */
        fun loadOrCreate(dir: File): AdbKey {
            val kf = File(dir, "adbkey.pk8"); val cf = File(dir, "adbkey.crt")
            if (kf.exists() && cf.exists()) {
                try {
                    val priv = KeyFactory.getInstance("RSA").generatePrivate(PKCS8EncodedKeySpec(kf.readBytes()))
                    val cert = CertificateFactory.getInstance("X.509").generateCertificate(cf.inputStream()) as X509Certificate
                    return AdbKey(priv, cert.publicKey as RSAPublicKey, cert)
                } catch (e: Exception) { /* broken files: make a new key */ }
            }
            val k = create()
            dir.mkdirs()
            kf.writeBytes(k.privateKey.encoded)
            cf.writeBytes(k.certificate.encoded)
            return k
        }

        fun create(): AdbKey {
            val kp = KeyPairGenerator.getInstance("RSA").apply { initialize(2048) }.generateKeyPair()
            val name = X500Name("CN=TV Setup")
            val now = System.currentTimeMillis()
            val builder = JcaX509v3CertificateBuilder(name, BigInteger.ONE, Date(now - 86_400_000L),
                Date(now + 30L * 365 * 86_400_000L), name, kp.public)
            val signer = JcaContentSignerBuilder("SHA256withRSA").build(kp.private)
            val cert = JcaX509CertificateConverter().getCertificate(builder.build(signer))
            return AdbKey(kp.private, kp.public as RSAPublicKey, cert)
        }

        /** Android's RSAPublicKey struct (little-endian): words, n0inv, modulus, rr, exponent. */
        fun androidPubkeyStruct(pub: RSAPublicKey): ByteArray {
            val n = pub.modulus
            require(n.bitLength() <= 2048) { "key must be 2048 bits" }
            val out = java.nio.ByteBuffer.allocate(4 + 4 + MODULUS_SIZE * 2 + 4).order(java.nio.ByteOrder.LITTLE_ENDIAN)
            out.putInt(MODULUS_WORDS)
            val r32 = BigInteger.ONE.shiftLeft(32)
            val n0inv = n.mod(r32).modInverse(r32).negate().mod(r32)
            out.putInt(n0inv.toInt())
            out.put(Ed25519.toLe(n, MODULUS_SIZE))
            out.put(Ed25519.toLe(BigInteger.ONE.shiftLeft(4096).mod(n), MODULUS_SIZE))
            out.putInt(pub.publicExponent.toInt())
            return out.array()
        }

        /** The key line adb sends and stores: base64 struct, a space, a name, a NUL. */
        fun androidPubkey(pub: RSAPublicKey, name: String): ByteArray =
            (Base64.getEncoder().encodeToString(androidPubkeyStruct(pub)) + " " + name + "\u0000").toByteArray()

        /** Reads back the modulus/exponent of an Android public key line (for tests and the fake TV). */
        fun parseAndroidPubkey(line: ByteArray): RSAPublicKey {
            val text = String(line).trimEnd('\u0000')
            val b = Base64.getDecoder().decode(text.substringBefore(' '))
            val buf = java.nio.ByteBuffer.wrap(b).order(java.nio.ByteOrder.LITTLE_ENDIAN)
            require(buf.int == MODULUS_WORDS) { "not a 2048-bit adb key" }
            buf.int
            val mod = ByteArray(MODULUS_SIZE).also { buf.get(it) }
            buf.position(buf.position() + MODULUS_SIZE)
            val e = buf.int
            val spec = java.security.spec.RSAPublicKeySpec(Ed25519.fromLe(mod), BigInteger.valueOf(e.toLong()))
            return KeyFactory.getInstance("RSA").generatePublic(spec) as RSAPublicKey
        }

        // DigestInfo prefix of SHA-1: the AUTH token is signed as if it were a SHA-1 hash
        private val SHA1_PREFIX = Spake2.hex("3021300906052b0e03021a05000414")
    }

    /** Signs the 20-byte AUTH token the TV sends (RSA PKCS#1 v1.5, token used as a SHA-1 digest). */
    fun signToken(token: ByteArray): ByteArray =
        Signature.getInstance("NONEwithRSA").run { initSign(privateKey); update(SHA1_PREFIX); update(token); sign() }

    fun pubkeyLine(name: String) = androidPubkey(publicKey, name)
}
