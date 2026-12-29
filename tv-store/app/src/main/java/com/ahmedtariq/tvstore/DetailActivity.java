package com.ahmedtariq.tvstore;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.text.format.Formatter;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.ProgressBar;
import android.widget.TextView;

import java.io.File;
import java.util.Calendar;

/** One app: what it is, and the buttons to install, update, open and remove it. */
public class DetailActivity extends Activity implements Download.Listener {

    private static final int OLD_YEARS = 3;

    private App app;
    private Download download;
    private Button mainButton;
    private View open;
    private View remove;
    private ProgressBar progress;
    private TextView status;
    private int shownCode = -1;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        app = Catalog.find(getIntent().getStringExtra("id"));
        if (app == null) { // Android ended the app in the meantime and the list is gone
            startActivity(new Intent(this, MainActivity.class));
            finish();
            return;
        }
        setContentView(R.layout.detail);
        mainButton = findViewById(R.id.main_button);
        open = findViewById(R.id.open);
        remove = findViewById(R.id.remove);
        progress = findViewById(R.id.progress);
        status = findViewById(R.id.status);

        Icons.show(app, (ImageView) findViewById(R.id.icon));
        text(R.id.name, app.name);
        text(R.id.summary, app.summary);
        text(R.id.description, app.description);
        String size = Formatter.formatShortFileSize(this, app.size);
        text(R.id.facts, getString(app.date.isEmpty() ? R.string.facts : R.string.facts_date,
                app.version, size, app.date) + "\n"
                + getString(app.own ? R.string.from_own : R.string.from_fdroid));
        text(R.id.warning, isOld() ? getString(R.string.old_version, app.date.substring(0, 4)) : "");

        mainButton.setOnClickListener(v -> {
            if (download != null) stop();
            else install();
        });
        open.setOnClickListener(v -> {
            Intent launch = launchIntent();
            if (launch != null) startActivity(launch);
        });
        remove.setOnClickListener(v -> startActivity(
                new Intent(Intent.ACTION_DELETE, Uri.parse("package:" + app.id))));
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (app != null) showButtons();
    }

    @Override
    protected void onDestroy() {
        if (download != null) download.cancel();
        super.onDestroy();
    }

    private void text(int id, String text) {
        TextView view = findViewById(id);
        view.setText(text);
        view.setVisibility(text.isEmpty() ? View.GONE : View.VISIBLE);
    }

    private boolean isOld() {
        return app.date.length() >= 4 && Calendar.getInstance().get(Calendar.YEAR)
                - Integer.parseInt(app.date.substring(0, 4)) >= OLD_YEARS;
    }

    /** Apps made for Android TV may have only a TV entry, which Android 4.4 does not look for. */
    private Intent launchIntent() {
        Intent normal = getPackageManager().getLaunchIntentForPackage(app.id);
        if (normal != null) return normal;
        Intent tv = new Intent(Intent.ACTION_MAIN).addCategory("android.intent.category.LEANBACK_LAUNCHER")
                .setPackage(app.id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        android.content.ComponentName found = tv.resolveActivity(getPackageManager());
        return found == null ? null : tv.setComponent(found);
    }

    private void showButtons() {
        int code = Catalog.installedCode(this, app);
        boolean installed = code >= 0;
        boolean self = app.id.equals(getPackageName());
        if (download != null) {
            mainButton.setText(R.string.cancel);
        } else {
            mainButton.setText(installed ? R.string.update : R.string.install);
        }
        mainButton.setVisibility(download != null || code < app.code ? View.VISIBLE : View.GONE);
        open.setVisibility(installed && !self && launchIntent() != null ? View.VISIBLE : View.GONE);
        remove.setVisibility(installed && !self ? View.VISIBLE : View.GONE);
        if (getCurrentFocus() == null || getCurrentFocus().getVisibility() != View.VISIBLE) {
            for (View v : new View[]{mainButton, open, remove}) {
                if (v.getVisibility() == View.VISIBLE) {
                    v.requestFocus();
                    break;
                }
            }
        }
        if (code != shownCode) status.setText(""); // It was about the situation before
        shownCode = code;
    }

    // ---- Installing ----

    private void install() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O && Settings.Secure.getInt(
                getContentResolver(), Settings.Secure.INSTALL_NON_MARKET_APPS, 0) == 0) {
            askForUnknownSources();
            return;
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        download = new Download(this, app, this);
        onProgress(0);
        progress.setVisibility(View.VISIBLE);
        showButtons();
        download.start();
    }

    private void askForUnknownSources() {
        new AlertDialog.Builder(this).setTitle(R.string.unknown_title)
                .setMessage(R.string.unknown_text)
                .setPositiveButton(R.string.settings, (d, w) -> {
                    try {
                        startActivity(new Intent(Settings.ACTION_SECURITY_SETTINGS));
                    } catch (ActivityNotFoundException e) {
                        startActivity(new Intent(Settings.ACTION_SETTINGS));
                    }
                })
                .setNegativeButton(R.string.cancel, null)
                .show();
    }

    private void stop() {
        if (download != null) download.cancel();
        download = null;
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        progress.setVisibility(View.INVISIBLE);
        status.setText("");
        showButtons();
    }

    @Override
    public void onProgress(int percent) {
        progress.setProgress(percent);
        status.setText(getString(R.string.downloading, percent));
    }

    @Override
    public void onReady(File apk) {
        stop();
        status.setText(R.string.ready);
        startActivity(new Intent(Intent.ACTION_VIEW)
                .setDataAndType(Uri.fromFile(apk), "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    @Override
    public void onProblem(Download.Problem problem) {
        stop();
        switch (problem) {
            case SPACE:
                status.setText(getString(R.string.failed_space,
                        Formatter.formatShortFileSize(this, app.size * 2)));
                break;
            case CHECK:
                status.setText(R.string.failed_check);
                break;
            case KEY:
                status.setText(R.string.failed_key);
                break;
            default:
                status.setText(R.string.failed_network);
        }
    }
}
