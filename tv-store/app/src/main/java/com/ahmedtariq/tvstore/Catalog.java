package com.ahmedtariq.tvstore;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** The list of apps: a copy kept on the TV, renewed from the internet at every start. */
final class Catalog {

    interface Listener {
        void onCatalog();

        void onCatalogError(IOException error);
    }

    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static List<App> apps = Collections.emptyList();

    private Catalog() {}

    /** Call from the main thread. */
    static List<App> apps() {
        return apps;
    }

    static App find(String id) {
        for (App app : apps) if (app.id.equals(id)) return app;
        return null;
    }

    /** Reports the stored list at once, then the new one if there is one. */
    static void load(Context activity, Listener listener) {
        Context context = activity.getApplicationContext();
        new Thread(() -> {
            File file = new File(context.getFilesDir(), "catalog.json");
            boolean stored = false;
            if (file.exists()) {
                try (InputStream in = new FileInputStream(file)) {
                    publish(parse(read(in)), listener);
                    stored = true;
                } catch (IOException | JSONException e) {
                    Log.w("TVStore", "The stored list is damaged", e);
                }
            }
            try {
                byte[] fresh = download(context, stored);
                if (fresh != null) publish(parse(fresh), listener);
            } catch (IOException e) {
                Log.w("TVStore", "Cannot renew the list", e);
                if (!stored) MAIN.post(() -> listener.onCatalogError(e));
            } catch (JSONException e) {
                Log.w("TVStore", "The new list is damaged", e);
                if (!stored) MAIN.post(() -> listener.onCatalogError(new IOException(e)));
            }
        }).start();
    }

    /** Returns null when the stored list is still the newest. */
    private static byte[] download(Context context, boolean stored) throws IOException, JSONException {
        SharedPreferences prefs = context.getSharedPreferences("catalog", Context.MODE_PRIVATE);
        HttpURLConnection connection = Net.open(context, BuildConfig.CATALOG);
        try {
            String tag = prefs.getString("etag", null);
            if (stored && tag != null) connection.setRequestProperty("If-None-Match", tag);
            int status = connection.getResponseCode();
            if (status == HttpURLConnection.HTTP_NOT_MODIFIED) return null;
            if (status != HttpURLConnection.HTTP_OK) throw new IOException("HTTP " + status);
            byte[] data;
            try (InputStream in = connection.getInputStream()) {
                data = read(in);
            }
            parse(data); // Never store a list that cannot be read
            File temp = new File(context.getFilesDir(), "catalog.new");
            try (FileOutputStream out = new FileOutputStream(temp)) {
                out.write(data);
            }
            if (!temp.renameTo(new File(context.getFilesDir(), "catalog.json"))) {
                throw new IOException("Cannot store the list");
            }
            prefs.edit().putString("etag", connection.getHeaderField("ETag")).apply();
            return data;
        } finally {
            connection.disconnect();
        }
    }

    private static void publish(List<App> list, Listener listener) {
        MAIN.post(() -> {
            apps = list;
            listener.onCatalog();
        });
    }

    private static List<App> parse(byte[] data) throws IOException, JSONException {
        JSONArray array = new JSONObject(new String(data, "UTF-8")).getJSONArray("apps");
        List<App> list = new ArrayList<>(array.length());
        for (int i = 0; i < array.length(); i++) list.add(new App(array.getJSONObject(i)));
        return list;
    }

    private static byte[] read(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream(1 << 20);
        byte[] buffer = new byte[1 << 15];
        for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
        return out.toByteArray();
    }

    /** Returns the installed version, or -1. Apps that came with the TV do not count. */
    static int installedCode(Context context, App app) {
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo(app.id, 0);
            boolean factory = (info.applicationInfo.flags & ApplicationInfo.FLAG_SYSTEM) != 0;
            return factory ? -1 : info.versionCode;
        } catch (PackageManager.NameNotFoundException e) {
            return -1;
        }
    }
}
