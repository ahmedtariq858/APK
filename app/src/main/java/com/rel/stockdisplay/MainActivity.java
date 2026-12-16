package com.rel.stockdisplay;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Full-screen stock board. Also registered as a HOME screen so it can be the TV's launcher. */
public class MainActivity extends Activity {
    private static final long PAGE_RELOAD_MS = 6L * 60 * 60 * 1000; // fresh page every 6 hours
    private static final int SETTINGS_PRESSES = 5;
    private static final long SETTINGS_WINDOW_MS = 3000;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private WebView web;
    private boolean pageReady;
    private boolean fetching;
    private long lastPageLoad;

    private int okPresses;
    private long firstOkPress;

    private final Runnable refreshLoop = new Runnable() {
        @Override public void run() {
            refreshNow();
            handler.postDelayed(this, Config.refreshSeconds(MainActivity.this) * 1000L);
        }
    };

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                | WindowManager.LayoutParams.FLAG_FULLSCREEN);

        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.setFocusable(false);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setTextZoom(100);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                pageReady = true;
                pushConfigState();
                String cached = Config.cachedData(MainActivity.this);
                if (cached != null) callJs("window.onSheetData(" + cached + ", true)");
                refreshNow();
            }
        });
        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        setContentView(web);
        loadPage();
        KeepAliveService.start(this);
    }

    private void loadPage() {
        pageReady = false;
        lastPageLoad = SystemClock.elapsedRealtime();
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onResume() {
        super.onResume();
        hideSystemUi();
        if (SystemClock.elapsedRealtime() - lastPageLoad > PAGE_RELOAD_MS) {
            loadPage();
        } else if (pageReady) {
            pushConfigState();
        }
        handler.removeCallbacks(refreshLoop);
        handler.post(refreshLoop);
        web.onResume();
    }

    @Override
    protected void onPause() {
        super.onPause();
        handler.removeCallbacks(refreshLoop);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        hideSystemUi();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }

    @SuppressWarnings("deprecation")
    private void hideSystemUi() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    private void pushConfigState() {
        boolean configured = !Config.sheetId(this).isEmpty();
        callJs("window.onConfig(" + configured + ")");
    }

    private void refreshNow() {
        final String id = Config.sheetId(this);
        if (id.isEmpty() || fetching || !pageReady) return;
        fetching = true;
        io.execute(() -> {
            String js;
            try {
                JSONObject data = SheetFetcher.fetchAll(id);
                String json = data.toString();
                Config.cacheData(this, json);
                js = "window.onSheetData(" + json + ", false)";
            } catch (Exception e) {
                js = "window.onFetchError(" + JSONObject.quote(String.valueOf(e.getMessage())) + ")";
            }
            final String call = js;
            handler.post(() -> {
                fetching = false;
                callJs(call);
            });
        });
    }

    /** Called from the page (local asset only): fetch weather for the sheet's location. */
    private class Bridge {
        @JavascriptInterface
        public void openSettings() {
            handler.post(MainActivity.this::openSettings);
        }

        @JavascriptInterface
        public void fetchWeather(final double lat, final double lon) {
            io.execute(() -> {
                String js;
                try {
                    js = "window.onWeather(" + JSONObject.quote(WeatherFetcher.fetch(lat, lon)) + ")";
                } catch (Exception e) {
                    js = "window.onWeather(null)";
                }
                final String call = js;
                handler.post(() -> callJs(call));
            });
        }
    }

    private void callJs(String js) {
        if (pageReady) web.evaluateJavascript(js, null);
    }

    // ---- Remote control ----
    // OK pressed 5 times within 3 seconds, or the Menu / Settings key, opens the settings screen.
    // Back does nothing, so the board cannot be closed by accident.

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        if (event.getAction() != KeyEvent.ACTION_DOWN) {
            return code == KeyEvent.KEYCODE_BACK || super.dispatchKeyEvent(event);
        }
        if (event.getRepeatCount() > 0) return true;
        switch (code) {
            case KeyEvent.KEYCODE_BACK:
                return true;
            case KeyEvent.KEYCODE_MENU:
            case KeyEvent.KEYCODE_SETTINGS:
                openSettings();
                return true;
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER:
                long now = SystemClock.elapsedRealtime();
                if (now - firstOkPress > SETTINGS_WINDOW_MS) {
                    firstOkPress = now;
                    okPresses = 0;
                }
                okPresses++;
                if (okPresses >= SETTINGS_PRESSES) {
                    okPresses = 0;
                    openSettings();
                } else {
                    callJs("window.onOkPress(" + okPresses + "," + SETTINGS_PRESSES + ")");
                }
                return true;
            default:
                return super.dispatchKeyEvent(event);
        }
    }

    private void openSettings() {
        startActivity(new Intent(this, SettingsActivity.class));
    }

    @Override
    public void onBackPressed() {
        // Launcher: stay on screen.
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        io.shutdownNow();
        web.destroy();
        super.onDestroy();
    }

    static Intent launchIntent(android.content.Context c) {
        Intent i = new Intent(c, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return i;
    }
}
