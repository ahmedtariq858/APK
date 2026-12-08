package com.atithitv.setup.adb

import org.conscrypt.Conscrypt
import java.net.Socket
import java.security.Principal
import java.security.PrivateKey
import java.security.cert.X509Certificate
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLEngine
import javax.net.ssl.SSLSocket
import javax.net.ssl.X509ExtendedKeyManager
import javax.net.ssl.X509TrustManager

/**
 * TLS 1.3 as adb uses it: both sides show a self-signed certificate and nobody checks the other's
 * (pairing proves the password through SPAKE2; adbd checks our key against its paired list).
 * Conscrypt is bundled so the same code runs on every Android version and in JVM tests.
 */
object Tls {
    const val EXPORTED_KEY_LABEL = "adb-label\u0000"
    const val EXPORTED_KEY_SIZE = 64
    private val provider by lazy { Conscrypt.newProvider() }

    fun context(key: AdbKey): SSLContext {
        val km = object : X509ExtendedKeyManager() {
            override fun getClientAliases(keyType: String?, issuers: Array<out Principal>?) = arrayOf("key")
            override fun chooseClientAlias(keyType: Array<out String>?, issuers: Array<out Principal>?, socket: Socket?) = "key"
            override fun getServerAliases(keyType: String?, issuers: Array<out Principal>?) = arrayOf("key")
            override fun chooseServerAlias(keyType: String?, issuers: Array<out Principal>?, socket: Socket?) = "key"
            override fun chooseEngineClientAlias(keyType: Array<out String>?, issuers: Array<out Principal>?, engine: SSLEngine?) = "key"
            override fun chooseEngineServerAlias(keyType: String?, issuers: Array<out Principal>?, engine: SSLEngine?) = "key"
            override fun getCertificateChain(alias: String?): Array<X509Certificate> = arrayOf(key.certificate)
            override fun getPrivateKey(alias: String?): PrivateKey = key.privateKey
        }
        val tm = object : X509TrustManager {
            override fun checkClientTrusted(chain: Array<out X509Certificate>?, authType: String?) {}
            override fun checkServerTrusted(chain: Array<out X509Certificate>?, authType: String?) {}
            override fun getAcceptedIssuers(): Array<X509Certificate> = arrayOf()
        }
        return SSLContext.getInstance("TLSv1.3", provider).apply { init(arrayOf(km), arrayOf(tm), null) }
    }

    /** Wraps a connected socket in TLS and finishes the handshake. */
    fun wrap(ctx: SSLContext, plain: Socket, host: String, port: Int, client: Boolean, needClientCert: Boolean = false): SSLSocket {
        val s = ctx.socketFactory.createSocket(plain, host, port, true) as SSLSocket
        s.enabledProtocols = arrayOf("TLSv1.3")
        s.useClientMode = client
        if (!client) s.needClientAuth = needClientCert
        s.startHandshake()
        return s
    }

    fun exportKey(s: SSLSocket): ByteArray = Conscrypt.exportKeyingMaterial(s, EXPORTED_KEY_LABEL, null, EXPORTED_KEY_SIZE)
}
