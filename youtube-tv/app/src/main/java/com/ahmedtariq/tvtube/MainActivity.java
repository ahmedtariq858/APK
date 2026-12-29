package com.ahmedtariq.tvtube;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Process;
import android.text.format.DateFormat;
import android.util.Log;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.TextView;

import org.json.JSONException;
import org.json.JSONObject;
import org.mozilla.geckoview.AllowOrDeny;
import org.mozilla.geckoview.ContentBlocking;
import org.mozilla.geckoview.GeckoResult;
import org.mozilla.geckoview.GeckoRuntime;
import org.mozilla.geckoview.GeckoRuntimeSettings;
import org.mozilla.geckoview.GeckoSession;
import org.mozilla.geckoview.GeckoSessionSettings;
import org.mozilla.geckoview.GeckoView;
import org.mozilla.geckoview.WebExtension;
import org.mozilla.geckoview.WebRequestError;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.Date;

/** Shows YouTube's TV page full screen and passes the remote's buttons to it. */
public class MainActivity extends Activity {

    private static final String HOME = "https://www.youtube.com/tv";
    private static final String PREF_MODE = "mode";

    /** The page is laid out this wide, whatever the panel's real resolution is. */
    private static final float PAGE_WIDTH = 1280f;

    /** Gecko can be started only once in a process. */
    private static GeckoRuntime runtime;

    private GeckoView view;
    private GeckoSession session;
    private TextView loading;
    private AlertDialog dialog;
    private SharedPreferences prefs;
    private boolean backHeld;
    private boolean exiting;
    private int returns;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        prefs = getPreferences(MODE_PRIVATE);

        view = new GeckoView(this);
        view.coverUntilFirstPaint(Color.BLACK);
        loading = new TextView(this);
        loading.setText(R.string.loading);
        loading.setTextSize(22);
        loading.setTextColor(Color.WHITE);
        loading.setGravity(Gravity.CENTER);

        FrameLayout root = new FrameLayout(this);
        root.addView(view);
        root.addView(loading);
        setContentView(root);

        startRuntime();
        session = new GeckoSession(new GeckoSessionSettings.Builder()
                .useMultiprocess(false) // One process: old TVs have little memory
                .suspendMediaWhenInactive(true)
                .userAgentOverride(mode().userAgent)
                .build());
        session.setContentDelegate(new Content());
        session.setProgressDelegate(new Progress());
        session.setNavigationDelegate(new Navigation());
        session.open(runtime);
        view.setSession(session);
        view.requestFocus();
        session.loadUri(HOME);
    }

    private void startRuntime() {
        if (runtime != null) return;
        float density = getResources().getDisplayMetrics().widthPixels / PAGE_WIDTH;
        runtime = GeckoRuntime.create(getApplicationContext(), new GeckoRuntimeSettings.Builder()
                .useContentProcessHint(false)
                .configFilePath(writeEngineConfig())
                .displayDensityOverride(density)
                .autoplayDefault(GeckoRuntimeSettings.AUTOPLAY_DEFAULT_ALLOWED)
                .contentBlocking(new ContentBlocking.Settings.Builder()
                        .categories(ContentBlocking.NONE)
                        .cookieBehavior(ContentBlocking.COOKIE_ACCEPT_ALL)
                        .build())
                .build());
        runtime.registerWebExtension(new WebExtension(
                "resource://android/assets/remote/", "remote@tvtube", 0));
    }

    /**
     * Settings that Gecko must have before it starts. The session also carries the TV's name, but
     * applies it a moment too late for the first page.
     */
    private String writeEngineConfig() {
        File file = new File(getFilesDir(), "engine.yaml");
        try (FileOutputStream out = new FileOutputStream(file)) {
            JSONObject prefs = new JSONObject()
                    .put("general.useragent.override", mode().userAgent)
                    .put("media.mediasource.webm.enabled", false) // No VP9: too slow on old chips
                    .put("media.av1.enabled", false);
            // JSON is valid YAML, except for the way Android writes slashes
            String text = new JSONObject().put("prefs", prefs).toString().replace("\\/", "/");
            out.write(text.getBytes("UTF-8"));
        } catch (IOException | JSONException e) {
            Log.w("TVTube", "Cannot write the engine settings", e);
        }
        return file.getPath();
    }

    // ---- Remote control ----

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        if (code == KeyEvent.KEYCODE_BACK) return onBackKey(event);
        if (code == KeyEvent.KEYCODE_MENU) {
            if (event.getAction() == KeyEvent.ACTION_UP) showMenu();
            return true;
        }
        int mapped = RemoteKeys.map(code);
        if (mapped == code) return super.dispatchKeyEvent(event);
        return view.dispatchKeyEvent(copy(event, event.getAction(), mapped, event.getRepeatCount()));
    }

    /** A short press goes one step back in YouTube; holding the button opens the menu. */
    private boolean onBackKey(KeyEvent event) {
        if (event.getAction() == KeyEvent.ACTION_DOWN) {
            if (event.getRepeatCount() == 0) {
                backHeld = false;
            } else if (!backHeld && (event.isLongPress()
                    || event.getEventTime() - event.getDownTime() > 700)) {
                backHeld = true;
                showMenu();
            }
        } else if (event.getAction() == KeyEvent.ACTION_UP && !backHeld && !event.isCanceled()) {
            view.dispatchKeyEvent(copy(event, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_ESCAPE, 0));
            view.dispatchKeyEvent(copy(event, KeyEvent.ACTION_UP, KeyEvent.KEYCODE_ESCAPE, 0));
        }
        return true;
    }

    private static KeyEvent copy(KeyEvent e, int action, int code, int repeat) {
        return new KeyEvent(e.getDownTime(), e.getEventTime(), action, code, repeat, 0,
                e.getDeviceId(), 0, 0, e.getSource());
    }

    // ---- Menu and errors ----

    private TvMode mode() {
        return TvMode.at(prefs.getInt(PREF_MODE, 0));
    }

    private void showMenu() {
        String[] items = {
                getString(R.string.menu_reload),
                getString(R.string.menu_mode, mode().label),
                getString(R.string.menu_exit)
        };
        show(new AlertDialog.Builder(this).setTitle(R.string.menu_title)
                .setItems(items, (d, which) -> {
                    if (which == 0) {
                        reload();
                    } else if (which == 1) {
                        prefs.edit().putInt(PREF_MODE, mode().next().ordinal()).apply();
                        session.getSettings().setUserAgentOverride(mode().userAgent);
                        reload();
                    } else {
                        exit();
                    }
                }));
    }

    private void reload() {
        loading.setVisibility(View.VISIBLE);
        session.loadUri(HOME, GeckoSession.LOAD_FLAGS_BYPASS_CACHE);
    }

    private void showError(WebRequestError error) {
        Date now = new Date();
        String clock = DateFormat.getLongDateFormat(this).format(now)
                + ", " + DateFormat.getTimeFormat(this).format(now);
        boolean security = error.category == WebRequestError.ERROR_CATEGORY_SECURITY;
        show(new AlertDialog.Builder(this).setTitle(R.string.error_title)
                .setMessage(security ? getString(R.string.error_clock, clock)
                        : getString(R.string.error_network))
                .setPositiveButton(R.string.error_retry, (d, w) -> reload())
                .setNegativeButton(R.string.menu_exit, (d, w) -> exit()));
    }

    private void show(AlertDialog.Builder builder) {
        if (exiting || isFinishing()) return;
        if (dialog != null) dialog.dismiss();
        dialog = builder.show();
    }

    private class Content implements GeckoSession.ContentDelegate {
        @Override
        public void onFirstComposite(GeckoSession s) {
            loading.setVisibility(View.GONE);
        }

        /** YouTube closes its page when the viewer chooses to exit. */
        @Override
        public void onCloseRequest(GeckoSession s) {
            exit();
        }

        @Override
        public void onCrash(GeckoSession s) {
            exit();
        }
    }

    private class Progress implements GeckoSession.ProgressDelegate {
        @Override
        public void onPageStop(GeckoSession s, boolean success) {
            loading.setVisibility(View.GONE);
        }
    }

    private class Navigation implements GeckoSession.NavigationDelegate {
        /**
         * YouTube sends viewers it does not take for a TV to its ordinary site, which a remote
         * cannot use. Go back to the TV page when that happens.
         */
        @Override
        public GeckoResult<AllowOrDeny> onLoadRequest(GeckoSession s, LoadRequest request) {
            if (returns >= 3 || !isOrdinarySite(Uri.parse(request.uri))) return null;
            returns++;
            view.post(() -> {
                session.getSettings().setUserAgentOverride(mode().userAgent);
                reload();
            });
            return GeckoResult.fromValue(AllowOrDeny.DENY);
        }

        private boolean isOrdinarySite(Uri uri) {
            String host = uri.getHost();
            String path = uri.getPath();
            return ("www.youtube.com".equals(host) || "m.youtube.com".equals(host))
                    && (path == null || path.isEmpty() || path.equals("/")
                    || path.startsWith("/supported_browsers"));
        }

        @Override
        public GeckoResult<String> onLoadError(GeckoSession s, String uri, WebRequestError error) {
            showError(error);
            return null;
        }
    }

    // ---- Life cycle ----

    /** Lets Gecko save its data, then ends the process so that the TV gets its memory back. */
    private void exit() {
        if (exiting) return;
        exiting = true;
        runtime.setDelegate(this::endProcess);
        new Handler().postDelayed(this::endProcess, 3000); // In case Gecko does not answer
        runtime.shutdown();
    }

    private void endProcess() {
        finish();
        Process.killProcess(Process.myPid());
    }

    @Override
    protected void onStart() {
        super.onStart();
        session.setActive(true);
    }

    @Override
    protected void onStop() {
        session.setActive(false); // Stops the sound when the viewer leaves the app
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        if (dialog != null) dialog.dismiss();
        view.releaseSession();
        session.close();
        super.onDestroy();
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }
}
