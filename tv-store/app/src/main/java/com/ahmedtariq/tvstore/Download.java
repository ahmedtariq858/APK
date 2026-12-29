package com.ahmedtariq.tvstore;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.HashSet;

/** Fetches one APK and checks that it is the file the catalog promised. */
final class Download {

    enum Problem {NETWORK, CHECK, SPACE, KEY}

    interface Listener {
        void onProgress(int percent);

        void onReady(File apk);

        void onProblem(Problem problem);
    }

    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    private final Context context;
    private final App app;
    private final Listener listener;
    private volatile boolean cancelled;

    Download(Context context, App app, Listener listener) {
        this.context = context.getApplicationContext();
        this.app = app;
        this.listener = listener;
    }

    void start() {
        new Thread(() -> {
            File file = null;
            try {
                File folder = prepareFolder();
                // The installer needs room for its own copy as well
                if (folder.getUsableSpace() < app.size * 2) {
                    report(Problem.SPACE);
                    return;
                }
                file = File.createTempFile("app", ".apk", folder);
                if (!fetch(file)) {
                    file.delete();
                    if (!cancelled) report(Problem.CHECK);
                    return;
                }
                Problem problem = inspect(file);
                if (problem != null) {
                    file.delete();
                    report(problem);
                    return;
                }
                file.setReadable(true, false); // The system's installer must be able to read it
                File ready = file;
                post(() -> listener.onReady(ready));
            } catch (IOException | NoSuchAlgorithmException e) {
                Log.w("TVStore", "Download of " + app.url, e);
                if (file != null) file.delete();
                report(Problem.NETWORK);
            }
        }).start();
    }

    void cancel() {
        cancelled = true;
    }

    private void post(Runnable action) {
        MAIN.post(() -> {
            if (!cancelled) action.run();
        });
    }

    private void report(Problem problem) {
        post(() -> listener.onProblem(problem));
    }

    /** Earlier downloads are of no more use, so they make room for this one. */
    private File prepareFolder() {
        File cache = context.getExternalCacheDir();
        if (cache == null) {
            cache = context.getCacheDir();
            cache.setExecutable(true, false);
        }
        File folder = new File(cache, "apk");
        folder.mkdirs();
        folder.setExecutable(true, false);
        File[] old = folder.listFiles();
        if (old != null) for (File f : old) f.delete();
        return folder;
    }

    /** Returns false if the content is not what the catalog promised. */
    private boolean fetch(File file) throws IOException, NoSuchAlgorithmException {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        HttpURLConnection connection = Net.open(context, app.url);
        long done = 0;
        try {
            if (connection.getResponseCode() != HttpURLConnection.HTTP_OK) {
                throw new IOException("HTTP " + connection.getResponseCode());
            }
            try (InputStream in = connection.getInputStream();
                 FileOutputStream out = new FileOutputStream(file)) {
                byte[] buffer = new byte[1 << 16];
                int shown = -1;
                for (int n; (n = in.read(buffer)) > 0; ) {
                    if (cancelled) return false;
                    done += n;
                    if (done > app.size) return false;
                    out.write(buffer, 0, n);
                    digest.update(buffer, 0, n);
                    int percent = (int) (done * 100 / app.size);
                    if (percent != shown) {
                        shown = percent;
                        post(() -> listener.onProgress(percent));
                    }
                }
            }
        } finally {
            connection.disconnect();
        }
        if (done < app.size) throw new IOException("Only " + done + " of " + app.size + " bytes");
        StringBuilder hex = new StringBuilder();
        for (byte b : digest.digest()) hex.append(String.format("%02x", b));
        return app.sha256.equalsIgnoreCase(hex.toString());
    }

    /** Finds what would make Android refuse the file with a message that explains nothing. */
    private Problem inspect(File file) {
        PackageManager packages = context.getPackageManager();
        PackageInfo fresh = packages.getPackageArchiveInfo(
                file.getPath(), PackageManager.GET_SIGNATURES);
        if (fresh == null || !app.id.equals(fresh.packageName)) return Problem.CHECK;
        try {
            PackageInfo present = packages.getPackageInfo(app.id, PackageManager.GET_SIGNATURES);
            if (fresh.signatures == null) return null; // Unknown: let Android decide
            HashSet<Signature> a = new HashSet<>(Arrays.asList(fresh.signatures));
            HashSet<Signature> b = new HashSet<>(Arrays.asList(present.signatures));
            return a.equals(b) ? null : Problem.KEY;
        } catch (PackageManager.NameNotFoundException e) {
            return null;
        }
    }
}
