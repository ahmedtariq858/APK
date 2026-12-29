package com.ahmedtariq.tvstore;

import android.content.Context;

import org.conscrypt.Conscrypt;

import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.security.Provider;
import java.security.cert.Certificate;
import java.security.cert.CertificateFactory;

import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLSocketFactory;
import javax.net.ssl.TrustManagerFactory;

/**
 * HTTPS that works on Android 4.4. Its own TLS is too old for today's servers and it does not know
 * their certificate authorities, so the app brings both.
 */
final class Net {
    private static SSLSocketFactory sockets;

    private Net() {}

    static HttpURLConnection open(Context context, String address) throws IOException {
        URL url = new URL(address);
        if (!"https".equals(url.getProtocol())) throw new IOException("Not HTTPS: " + address);
        HttpsURLConnection connection = (HttpsURLConnection) url.openConnection();
        connection.setSSLSocketFactory(sockets(context));
        connection.setConnectTimeout(20000);
        connection.setReadTimeout(30000);
        connection.setRequestProperty("User-Agent", "TVStore/" + BuildConfig.VERSION_NAME);
        return connection;
    }

    private static synchronized SSLSocketFactory sockets(Context context) throws IOException {
        if (sockets != null) return sockets;
        try (InputStream roots = context.getResources().openRawResource(R.raw.roots)) {
            KeyStore store = KeyStore.getInstance(KeyStore.getDefaultType());
            store.load(null, null);
            int n = 0;
            for (Certificate c : CertificateFactory.getInstance("X.509").generateCertificates(roots)) {
                store.setCertificateEntry("root" + n++, c);
            }
            TrustManagerFactory trust = TrustManagerFactory.getInstance(
                    TrustManagerFactory.getDefaultAlgorithm());
            trust.init(store);
            Provider provider = Conscrypt.newProvider();
            SSLContext tls = SSLContext.getInstance("TLS", provider);
            tls.init(null, trust.getTrustManagers(), null);
            sockets = tls.getSocketFactory();
            return sockets;
        } catch (GeneralSecurityException e) {
            throw new IOException(e);
        }
    }
}
