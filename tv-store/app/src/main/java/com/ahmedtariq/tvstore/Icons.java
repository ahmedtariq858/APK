package com.ahmedtariq.tvstore;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Handler;
import android.os.Looper;
import android.util.LruCache;
import android.widget.ImageView;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.util.concurrent.LinkedBlockingDeque;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/** Loads app icons in the background and keeps them on the TV. */
final class Icons {
    private static final int SIZE = 192;
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final LruCache<String, Bitmap> MEMORY = new LruCache<String, Bitmap>(12 << 20) {
        @Override
        protected int sizeOf(String key, Bitmap value) {
            return value.getByteCount();
        }
    };

    /** The newest request goes first: it is the one on the screen. */
    private static final ThreadPoolExecutor WORKERS = new ThreadPoolExecutor(3, 3, 10,
            TimeUnit.SECONDS, new LinkedBlockingDeque<Runnable>() {
        @Override
        public boolean offer(Runnable task) {
            return offerFirst(task);
        }
    });

    private Icons() {}

    static void show(App app, ImageView view) {
        String url = app.icon;
        view.setTag(url);
        Bitmap ready = MEMORY.get(url);
        if (ready != null) {
            view.setImageBitmap(ready);
            return;
        }
        view.setImageResource(android.R.drawable.sym_def_app_icon);
        if (url.isEmpty()) return;
        Context context = view.getContext().getApplicationContext();
        WORKERS.execute(() -> {
            if (view.getTag() != url) return; // The cell shows another app by now
            Bitmap bitmap = load(context, url);
            if (bitmap == null) return;
            MEMORY.put(url, bitmap);
            MAIN.post(() -> {
                if (view.getTag() == url) view.setImageBitmap(bitmap);
            });
        });
    }

    private static Bitmap load(Context context, String url) {
        File folder = new File(context.getCacheDir(), "icons");
        File file = new File(folder, Integer.toHexString(url.hashCode()) + "-" + url.length());
        if (!file.exists()) {
            try {
                folder.mkdirs();
                HttpURLConnection connection = Net.open(context, url);
                File temp = File.createTempFile("icon", null, folder);
                try (InputStream in = connection.getInputStream();
                     FileOutputStream out = new FileOutputStream(temp)) {
                    byte[] buffer = new byte[1 << 14];
                    for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
                } catch (IOException e) {
                    temp.delete();
                    throw e;
                } finally {
                    connection.disconnect();
                }
                temp.renameTo(file);
            } catch (IOException e) {
                return null; // The standard icon stays
            }
        }
        BitmapFactory.Options options = new BitmapFactory.Options();
        options.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(file.getPath(), options);
        options.inJustDecodeBounds = false;
        options.inSampleSize = 1;
        while (options.outWidth / (options.inSampleSize * 2) >= SIZE) options.inSampleSize *= 2;
        return BitmapFactory.decodeFile(file.getPath(), options);
    }
}
