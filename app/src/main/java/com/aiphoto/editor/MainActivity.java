package com.aiphoto.editor;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.speech.RecognizerIntent;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {

    private static final int REQ_PICK = 1, REQ_SPEECH = 2, REQ_PERM = 3;
    private static final int MAX_SIDE = 2048, MAX_HISTORY = 15;
    private static final String PREFS = "settings", KEY_API = "api_key", KEY_AI = "use_ai";

    private static final String[][] CHIPS = {
            {"✨ অটো সুন্দর", "ছবিটা অটো সুন্দর করো"},
            {"☀ উজ্জ্বল", "উজ্জ্বলতা বাড়াও"},
            {"🌙 গাঢ়", "একটু অন্ধকার করো"},
            {"◐ কনট্রাস্ট", "কনট্রাস্ট বাড়াও"},
            {"🎨 রঙিন", "রঙ বাড়াও"},
            {"⚫ সাদাকালো", "সাদাকালো করো"},
            {"📜 ভিনটেজ", "ভিনটেজ করো"},
            {"🔥 উষ্ণ", "উষ্ণ করো"},
            {"❄ ঠান্ডা", "ঠান্ডা টোন দাও"},
            {"🔍 শার্প", "শার্প করো"},
            {"💧 ব্লার", "ব্লার করো"},
            {"⭕ ভিনিয়েট", "ভিনিয়েট দাও"},
            {"↻ ঘোরাও", "ডানে ঘোরাও"},
            {"⇋ ফ্লিপ", "ফ্লিপ করো"},
            {"▢ স্কয়ার", "স্কয়ার ক্রপ করো"},
    };

    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Deque<Bitmap> history = new ArrayDeque<>();

    private ImageView imageView;
    private TextView placeholder, status, modeBadge;
    private ProgressBar progress;
    private EditText command;
    private SharedPreferences prefs;

    private Bitmap original, current;
    private boolean busy;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);

        imageView = findViewById(R.id.imageView);
        placeholder = findViewById(R.id.placeholder);
        status = findViewById(R.id.status);
        modeBadge = findViewById(R.id.modeBadge);
        progress = findViewById(R.id.progress);
        command = findViewById(R.id.command);

        imageView.setOnClickListener(v -> { if (current == null) pickImage(); });
        placeholder.setOnClickListener(v -> pickImage());
        findViewById(R.id.btnPick).setOnClickListener(v -> pickImage());
        findViewById(R.id.btnUndo).setOnClickListener(v -> undo());
        findViewById(R.id.btnReset).setOnClickListener(v -> reset());
        findViewById(R.id.btnSave).setOnClickListener(v -> save(false));
        findViewById(R.id.btnShare).setOnClickListener(v -> save(true));
        findViewById(R.id.btnSettings).setOnClickListener(v -> showSettings());
        findViewById(R.id.btnMic).setOnClickListener(v -> startVoice());
        findViewById(R.id.btnSend).setOnClickListener(v -> runCommand(command.getText().toString()));
        command.setOnEditorActionListener((v, actionId, e) -> {
            if (actionId == EditorInfo.IME_ACTION_SEND) {
                runCommand(command.getText().toString());
                return true;
            }
            return false;
        });

        buildChips();
        updateModeBadge();
        handleShareIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleShareIntent(intent);
    }

    private void handleShareIntent(Intent intent) {
        if (intent != null && Intent.ACTION_SEND.equals(intent.getAction())) {
            Uri uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (uri != null) loadImage(uri);
        }
    }

    // ---------------- UI helpers ----------------

    private void buildChips() {
        LinearLayout row = findViewById(R.id.chips);
        int pad = dp(12);
        for (String[] chip : CHIPS) {
            TextView b = new TextView(this);
            b.setText(chip[0]);
            b.setTextColor(getColor(R.color.text));
            b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
            b.setBackgroundResource(R.drawable.btn_bg);
            b.setPadding(pad, dp(8), pad, dp(8));
            b.setGravity(Gravity.CENTER);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            lp.setMarginEnd(dp(6));
            b.setLayoutParams(lp);
            b.setOnClickListener(v -> runCommand(chip[1]));
            row.addView(b);
        }
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private boolean aiEnabled() {
        return prefs.getBoolean(KEY_AI, true) && !prefs.getString(KEY_API, "").isEmpty();
    }

    private void updateModeBadge() {
        modeBadge.setText(aiEnabled() ? "🤖 AI মোড" : "⚡ অফলাইন");
    }

    private void setBusy(boolean b, String msg) {
        busy = b;
        progress.setVisibility(b ? View.VISIBLE : View.GONE);
        if (msg != null) status.setText(msg);
    }

    private void showBitmap(Bitmap bmp) {
        current = bmp;
        imageView.setImageBitmap(bmp);
        placeholder.setVisibility(bmp == null ? View.VISIBLE : View.GONE);
    }

    private void hideKeyboard() {
        InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
        if (imm != null) imm.hideSoftInputFromWindow(command.getWindowToken(), 0);
    }

    // ---------------- Image loading ----------------

    private void pickImage() {
        Intent i = new Intent(Intent.ACTION_GET_CONTENT);
        i.setType("image/*");
        i.addCategory(Intent.CATEGORY_OPENABLE);
        startActivityForResult(Intent.createChooser(i, "ছবি বাছাই করুন"), REQ_PICK);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (resultCode != RESULT_OK || data == null) return;
        if (requestCode == REQ_PICK && data.getData() != null) {
            loadImage(data.getData());
        } else if (requestCode == REQ_SPEECH) {
            ArrayList<String> res = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if (res != null && !res.isEmpty()) {
                command.setText(res.get(0));
                runCommand(res.get(0));
            }
        }
    }

    private void loadImage(Uri uri) {
        setBusy(true, "ছবি লোড হচ্ছে…");
        worker.execute(() -> {
            try {
                Bitmap bmp = decode(uri);
                main.post(() -> {
                    for (Bitmap b : history) if (b != original) b.recycle();
                    history.clear();
                    original = bmp;
                    showBitmap(bmp);
                    setBusy(false, "ছবি তৈরি ✅ এখন কমান্ড দিন — যেমন: “উজ্জ্বলতা ২০ বাড়াও, কনট্রাস্ট বাড়াও”");
                });
            } catch (Exception e) {
                main.post(() -> setBusy(false, "ছবি খোলা যায়নি: " + e.getMessage()));
            }
        });
    }

    private Bitmap decode(Uri uri) throws Exception {
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            BitmapFactory.decodeStream(in, null, bounds);
        }
        int sample = 1;
        while (Math.max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= MAX_SIDE) sample *= 2;
        BitmapFactory.Options opts = new BitmapFactory.Options();
        opts.inSampleSize = sample;
        opts.inPreferredConfig = Bitmap.Config.ARGB_8888;
        Bitmap bmp;
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            bmp = BitmapFactory.decodeStream(in, null, opts);
        }
        if (bmp == null) throw new IllegalStateException("unsupported image");

        float scale = Math.min(1f, (float) MAX_SIDE / Math.max(bmp.getWidth(), bmp.getHeight()));
        int rotation = 0;
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in != null) {
                int o = new ExifInterface(in).getAttributeInt(
                        ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
                if (o == ExifInterface.ORIENTATION_ROTATE_90) rotation = 90;
                else if (o == ExifInterface.ORIENTATION_ROTATE_180) rotation = 180;
                else if (o == ExifInterface.ORIENTATION_ROTATE_270) rotation = 270;
            }
        } catch (Exception ignored) {}

        if (scale < 1f || rotation != 0) {
            Matrix m = new Matrix();
            m.postScale(scale, scale);
            m.postRotate(rotation);
            Bitmap t = Bitmap.createBitmap(bmp, 0, 0, bmp.getWidth(), bmp.getHeight(), m, true);
            if (t != bmp) bmp.recycle();
            bmp = t;
        }
        return bmp.isMutable() ? bmp : bmp.copy(Bitmap.Config.ARGB_8888, true);
    }

    // ---------------- Commands ----------------

    private void runCommand(String text) {
        text = text == null ? "" : text.trim();
        if (busy) return;
        if (current == null) {
            Toast.makeText(this, "আগে একটি ছবি বাছাই করুন", Toast.LENGTH_SHORT).show();
            pickImage();
            return;
        }
        if (text.isEmpty()) {
            Toast.makeText(this, "একটি কমান্ড লিখুন", Toast.LENGTH_SHORT).show();
            return;
        }
        hideKeyboard();
        final String cmd = text;
        final Bitmap base = current;

        if (aiEnabled()) {
            setBusy(true, "🤖 AI কমান্ড বুঝছে…");
            final String key = prefs.getString(KEY_API, "");
            worker.execute(() -> {
                String reply;
                List<EditOp> ops;
                try {
                    ClaudeEditor.Result r = new ClaudeEditor(key).interpret(cmd, base);
                    ops = r.ops;
                    reply = r.reply;
                } catch (Exception e) {
                    ops = CommandParser.parse(cmd);
                    reply = "AI-তে সমস্যা (" + shortError(e) + ") — অফলাইনে করা হলো।";
                }
                applyOps(ops, reply, cmd, base);
            });
        } else {
            setBusy(true, "এডিট হচ্ছে…");
            worker.execute(() -> applyOps(CommandParser.parse(cmd), null, cmd, base));
        }
    }

    private static String shortError(Exception e) {
        String m = e.getMessage();
        if (m == null) m = e.getClass().getSimpleName();
        return m.length() > 80 ? m.substring(0, 80) + "…" : m;
    }

    /** Runs on the worker thread. */
    private void applyOps(List<EditOp> ops, String reply, String cmd, Bitmap start) {
        if (ops.isEmpty()) {
            String msg = reply != null && !reply.isEmpty() ? reply
                    : "“" + cmd + "” বুঝতে পারিনি 🤔 চেষ্টা করুন: উজ্জ্বল করো, সাদাকালো, ব্লার, ঘোরাও, ভিনটেজ…";
            main.post(() -> setBusy(false, msg));
            return;
        }
        // undo/reset are handled on the UI thread because they touch history.
        List<EditOp> pixelOps = new ArrayList<>();
        for (EditOp op : ops) {
            if (op.type.equals("undo") || op.type.equals("reset")) {
                final EditOp special = op;
                main.post(() -> { if (special.type.equals("undo")) undo(); else reset(); });
            } else {
                pixelOps.add(op);
            }
        }
        if (pixelOps.isEmpty()) {
            main.post(() -> setBusy(false, reply != null && !reply.isEmpty() ? reply : status.getText().toString()));
            return;
        }
        try {
            Bitmap bmp = start;
            StringBuilder done = new StringBuilder();
            for (EditOp op : pixelOps) {
                Bitmap next = ImageEditor.apply(bmp, op);
                if (bmp != start) bmp.recycle();
                bmp = next;
                if (done.length() > 0) done.append(", ");
                done.append(op);
            }
            final Bitmap result = bmp;
            final String msg = (reply != null && !reply.isEmpty() ? reply + "\n" : "✅ ") + "[" + done + "]";
            main.post(() -> {
                history.push(start);
                while (history.size() > MAX_HISTORY) {
                    Bitmap old = history.removeLast();
                    if (old != original) old.recycle();
                }
                showBitmap(result);
                command.setText("");
                setBusy(false, msg);
            });
        } catch (OutOfMemoryError e) {
            main.post(() -> setBusy(false, "মেমোরি কম — ছোট ছবি দিয়ে চেষ্টা করুন।"));
        } catch (Exception e) {
            main.post(() -> setBusy(false, "এডিট ব্যর্থ: " + shortError(e)));
        }
    }

    private void undo() {
        if (history.isEmpty()) {
            setBusy(false, "আর কোনো আগের ধাপ নেই।");
            return;
        }
        Bitmap prev = history.pop();
        if (current != original && current != prev) current.recycle();
        showBitmap(prev);
        setBusy(false, "↶ আগের অবস্থায় ফেরানো হলো।");
    }

    private void reset() {
        if (original == null) return;
        for (Bitmap b : history) if (b != original && b != current) b.recycle();
        history.clear();
        if (current != original) history.push(current);
        showBitmap(original);
        setBusy(false, "⟲ আসল ছবিতে ফেরানো হলো (চাইলে “আগের” চাপুন)।");
    }

    // ---------------- Voice ----------------

    private void startVoice() {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "bn-BD");
        i.putExtra(RecognizerIntent.EXTRA_PROMPT, "কমান্ড বলুন…");
        try {
            startActivityForResult(i, REQ_SPEECH);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "এই ফোনে ভয়েস ইনপুট নেই", Toast.LENGTH_SHORT).show();
        }
    }

    // ---------------- Save / share ----------------

    private boolean pendingShare;

    private void save(boolean share) {
        if (current == null) {
            Toast.makeText(this, "আগে একটি ছবি বাছাই করুন", Toast.LENGTH_SHORT).show();
            return;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q
                && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
            pendingShare = share;
            requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, REQ_PERM);
            return;
        }
        final Bitmap bmp = current;
        setBusy(true, "সেভ হচ্ছে…");
        worker.execute(() -> {
            try {
                Uri uri = writeToGallery(bmp);
                main.post(() -> {
                    setBusy(false, "💾 গ্যালারিতে সেভ হয়েছে (Pictures/AI Photo Editor)");
                    if (share) {
                        Intent s = new Intent(Intent.ACTION_SEND);
                        s.setType("image/jpeg");
                        s.putExtra(Intent.EXTRA_STREAM, uri);
                        s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivity(Intent.createChooser(s, "শেয়ার করুন"));
                    }
                });
            } catch (Exception e) {
                main.post(() -> setBusy(false, "সেভ ব্যর্থ: " + shortError(e)));
            }
        });
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == REQ_PERM && results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) {
            save(pendingShare);
        }
    }

    private Uri writeToGallery(Bitmap bmp) throws Exception {
        String name = "AIEdit_" + System.currentTimeMillis() + ".jpg";
        ContentValues v = new ContentValues();
        v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
        v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/AI Photo Editor");
            v.put(MediaStore.Images.Media.IS_PENDING, 1);
        }
        Uri uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
        if (uri == null) throw new IllegalStateException("MediaStore insert failed");
        try (OutputStream out = getContentResolver().openOutputStream(uri)) {
            if (out == null || !bmp.compress(Bitmap.CompressFormat.JPEG, 95, out)) {
                throw new IllegalStateException("write failed");
            }
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            v.clear();
            v.put(MediaStore.Images.Media.IS_PENDING, 0);
            getContentResolver().update(uri, v, null, null);
        }
        return uri;
    }

    // ---------------- Settings ----------------

    private void showSettings() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(20), dp(8), dp(20), 0);

        TextView info = new TextView(this);
        info.setText("AI মোডে যেকোনো ভাষায় স্বাধীনভাবে কমান্ড দেওয়া যায় (যেমন “ছবিটা প্রফেশনাল লুক দাও”)। "
                + "এর জন্য Anthropic (Claude) API key লাগবে — console.anthropic.com থেকে নিতে পারবেন। "
                + "Key শুধু এই ফোনেই থাকে।\n\nKey না দিলে অ্যাপ অফলাইন মোডে চলবে (বাংলা/ইংরেজি কিওয়ার্ড বোঝে, ইন্টারনেট লাগে না)।");
        info.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        box.addView(info);

        EditText key = new EditText(this);
        key.setHint("sk-ant-…");
        key.setSingleLine(true);
        key.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        key.setText(prefs.getString(KEY_API, ""));
        box.addView(key);

        CheckBox useAi = new CheckBox(this);
        useAi.setText("AI মোড চালু রাখুন");
        useAi.setChecked(prefs.getBoolean(KEY_AI, true));
        box.addView(useAi);

        new AlertDialog.Builder(this)
                .setTitle("⚙ সেটিংস")
                .setView(box)
                .setPositiveButton("সেভ", (d, w) -> {
                    prefs.edit()
                            .putString(KEY_API, key.getText().toString().trim())
                            .putBoolean(KEY_AI, useAi.isChecked())
                            .apply();
                    updateModeBadge();
                })
                .setNegativeButton("বাতিল", null)
                .show();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        worker.shutdownNow();
    }
}
