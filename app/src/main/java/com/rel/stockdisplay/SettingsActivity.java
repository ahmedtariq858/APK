package com.rel.stockdisplay;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

/** Setup screen, opened from the board with OK x5 or the Menu key. Built in code: no layouts. */
public class SettingsActivity extends Activity {
    private EditText sheetInput;
    private EditText refreshInput;
    private TextView status;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        int pad = dp(32);
        col.setPadding(pad * 2, pad, pad * 2, pad);
        col.setBackgroundColor(Color.parseColor("#111827"));

        col.addView(text("স্টক বোর্ড সেটিংস", 30, true));
        col.addView(text("REL TV Factory · Google Sheet থেকে স্টক দেখায়", 18, false));
        col.addView(space(16));

        col.addView(text("গুগল শিটের লিংক (বা Sheet ID)", 20, true));
        sheetInput = new EditText(this);
        sheetInput.setSingleLine(true);
        sheetInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        sheetInput.setHint("https://docs.google.com/spreadsheets/d/....");
        // A link can be sent from a computer instead of typed on the remote:
        // adb shell am start -n com.rel.stockdisplay/.SettingsActivity --es sheet "<link>"
        String fromAdb = getIntent().getStringExtra("sheet");
        sheetInput.setText(fromAdb != null ? fromAdb : Config.sheetId(this));
        styleInput(sheetInput);
        col.addView(sheetInput);
        col.addView(text("শিটটি Share › \"Anyone with the link\" › Viewer করে রাখতে হবে।", 16, false));
        col.addView(space(12));

        col.addView(text("কত সেকেন্ড পর পর আপডেট হবে (কমপক্ষে " + Config.MIN_REFRESH + ")", 20, true));
        refreshInput = new EditText(this);
        refreshInput.setSingleLine(true);
        refreshInput.setInputType(InputType.TYPE_CLASS_NUMBER);
        refreshInput.setText(String.valueOf(Config.refreshSeconds(this)));
        styleInput(refreshInput);
        col.addView(refreshInput);
        col.addView(space(16));

        LinearLayout row1 = row();
        row1.addView(button("সেভ করে বোর্ডে ফিরুন", v -> save()));
        row1.addView(button("পরীক্ষা করুন", v -> test()));
        row1.addView(button("বাতিল", v -> finish()));
        col.addView(row1);

        status = text("", 18, false);
        status.setTextColor(Color.parseColor("#93C5FD"));
        col.addView(status);
        col.addView(space(20));

        col.addView(text("টিভি", 20, true));
        LinearLayout row2 = row();
        row2.addView(button("Wi-Fi / নেটওয়ার্ক", v -> open(new Intent(Settings.ACTION_WIFI_SETTINGS))));
        row2.addView(button("Android সেটিংস", v -> open(new Intent(Settings.ACTION_SETTINGS))));
        row2.addView(button("\"অন্য অ্যাপের উপর দেখানো\" অনুমতি", v -> openOverlayPermission()));
        col.addView(row2);

        TextView overlayState = text("", 16, false);
        overlayState.setText(KeepAliveService.canOpenFromBackground(this)
                ? "✔ টিভি স্ট্যান্ডবাই থেকে অন হলে বোর্ড নিজে থেকে খুলবে।"
                : "✖ \"Display over other apps\" অনুমতি নেই — স্ট্যান্ডবাই থেকে অন হলে বোর্ড নিজে খুলবে না। README দেখুন (adb কমান্ড)।");
        col.addView(overlayState);
        col.addView(text("সংস্করণ " + versionName(), 14, false));

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Color.parseColor("#111827"));
        scroll.addView(col);
        setContentView(scroll);
        sheetInput.requestFocus();
    }

    private void save() {
        String id = Config.extractSheetId(sheetInput.getText().toString());
        if (id.isEmpty()) {
            status.setText("লিংকটি সঠিক নয়। পুরো গুগল শিট লিংক দিন।");
            return;
        }
        int refresh;
        try {
            refresh = Integer.parseInt(refreshInput.getText().toString().trim());
        } catch (NumberFormatException e) {
            refresh = Config.DEFAULT_REFRESH;
        }
        Config.save(this, id, refresh);
        Toast.makeText(this, "সেভ হয়েছে", Toast.LENGTH_SHORT).show();
        startActivity(MainActivity.launchIntent(this));
        finish();
    }

    private void test() {
        final String id = Config.extractSheetId(sheetInput.getText().toString());
        if (id.isEmpty()) {
            status.setText("লিংকটি সঠিক নয়।");
            return;
        }
        status.setText("পরীক্ষা চলছে…");
        new Thread(() -> {
            String msg;
            try {
                String csv = SheetFetcher.fetchTab(id, SheetFetcher.TAB_STOCK);
                int lines = csv.isEmpty() ? 0 : csv.split("\n").length - 1;
                msg = "✔ শিট পাওয়া গেছে — Stock ট্যাবে " + lines + "টি লাইন।";
            } catch (Exception e) {
                msg = "✖ শিট পড়া যায়নি: " + e.getMessage()
                        + "\nশেয়ার \"Anyone with the link\" আছে কি না এবং ট্যাবের নাম \"Stock\" কি না দেখুন।";
            }
            final String m = msg;
            runOnUiThread(() -> status.setText(m));
        }).start();
    }

    private void openOverlayPermission() {
        if (Build.VERSION.SDK_INT < 23) return;
        Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName()));
        if (!open(i)) {
            status.setText("এই টিভিতে অনুমতির স্ক্রিন নেই। কম্পিউটার থেকে adb দিয়ে দিন (README দেখুন)।");
        }
    }

    private boolean open(Intent i) {
        try {
            startActivity(i);
            return true;
        } catch (ActivityNotFoundException | SecurityException e) {
            Toast.makeText(this, "এই টিভিতে খোলা যায়নি", Toast.LENGTH_SHORT).show();
            return false;
        }
    }

    private String versionName() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "?";
        }
    }

    // ---- small view helpers ----

    private int dp(int v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics());
    }

    private TextView text(String s, int sp, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(bold ? Color.WHITE : Color.parseColor("#CBD5E1"));
        if (bold) t.setTypeface(t.getTypeface(), android.graphics.Typeface.BOLD);
        t.setPadding(0, dp(4), 0, dp(4));
        return t;
    }

    private View space(int h) {
        View v = new View(this);
        v.setLayoutParams(new LinearLayout.LayoutParams(1, dp(h)));
        return v;
    }

    private LinearLayout row() {
        LinearLayout r = new LinearLayout(this);
        r.setOrientation(LinearLayout.HORIZONTAL);
        r.setGravity(Gravity.CENTER_VERTICAL);
        return r;
    }

    private Button button(String label, View.OnClickListener l) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        b.setOnClickListener(l);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMarginEnd(dp(12));
        b.setLayoutParams(lp);
        return b;
    }

    private void styleInput(EditText e) {
        e.setTextColor(Color.WHITE);
        e.setHintTextColor(Color.parseColor("#64748B"));
        e.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
    }
}
