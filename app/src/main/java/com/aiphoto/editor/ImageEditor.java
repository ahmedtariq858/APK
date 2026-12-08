package com.aiphoto.editor;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.ColorMatrix;
import android.graphics.ColorMatrixColorFilter;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.Shader;

/** Pure on-device image operations. Every method returns a new bitmap. */
public final class ImageEditor {

    private ImageEditor() {}

    public static Bitmap apply(Bitmap src, EditOp op) {
        float v = op.value;
        switch (op.type) {
            case "brightness": return colorMatrix(src, brightness(clamp(v, -100, 100)));
            case "exposure": return colorMatrix(src, scaleAll(1f + clamp(v, -100, 100) / 100f));
            case "contrast": return colorMatrix(src, contrast(clamp(v, -100, 100)));
            case "saturation": {
                ColorMatrix m = new ColorMatrix();
                m.setSaturation(Math.max(0f, 1f + clamp(v, -100, 100) / 100f));
                return colorMatrix(src, m);
            }
            case "warmth": return colorMatrix(src, warmth(clamp(v, -100, 100)));
            case "grayscale": {
                ColorMatrix m = new ColorMatrix();
                m.setSaturation(0f);
                return colorMatrix(src, m);
            }
            case "sepia": return colorMatrix(src, sepia());
            case "invert": return colorMatrix(src, new ColorMatrix(new float[]{
                    -1, 0, 0, 0, 255, 0, -1, 0, 0, 255, 0, 0, -1, 0, 255, 0, 0, 0, 1, 0}));
            case "blur": return blur(src, Math.round(clamp(v == 0 ? 30 : v, 1, 100) / 4f) + 1);
            case "sharpen": return sharpen(src, clamp(v == 0 ? 40 : v, 1, 100) / 100f);
            case "rotate": return rotate(src, v == 0 ? 90 : v);
            case "flip_horizontal": return flip(src, true);
            case "flip_vertical": return flip(src, false);
            case "crop_square": return cropSquare(src);
            case "vignette": return vignette(src, clamp(v == 0 ? 50 : v, 1, 100) / 100f);
            case "auto_enhance": return autoEnhance(src);
            case "vintage": {
                Bitmap a = colorMatrix(src, sepia());
                Bitmap b = colorMatrix(a, contrast(-10));
                a.recycle();
                Bitmap c = vignette(b, 0.6f);
                b.recycle();
                return c;
            }
            default: return src.copy(Bitmap.Config.ARGB_8888, true);
        }
    }

    private static float clamp(float v, float lo, float hi) {
        return Math.max(lo, Math.min(hi, v));
    }

    // ---------- colour matrices ----------

    private static ColorMatrix brightness(float v) {
        float t = v * 1.6f;
        return new ColorMatrix(new float[]{1, 0, 0, 0, t, 0, 1, 0, 0, t, 0, 0, 1, 0, t, 0, 0, 0, 1, 0});
    }

    private static ColorMatrix scaleAll(float s) {
        return new ColorMatrix(new float[]{s, 0, 0, 0, 0, 0, s, 0, 0, 0, 0, 0, s, 0, 0, 0, 0, 0, 1, 0});
    }

    private static ColorMatrix contrast(float v) {
        float c = 1f + v / 100f;
        float t = 128f * (1f - c);
        return new ColorMatrix(new float[]{c, 0, 0, 0, t, 0, c, 0, 0, t, 0, 0, c, 0, t, 0, 0, 0, 1, 0});
    }

    private static ColorMatrix warmth(float v) {
        float r = v * 0.35f, b = -v * 0.35f, g = v * 0.08f;
        return new ColorMatrix(new float[]{1, 0, 0, 0, r, 0, 1, 0, 0, g, 0, 0, 1, 0, b, 0, 0, 0, 1, 0});
    }

    private static ColorMatrix sepia() {
        return new ColorMatrix(new float[]{
                0.393f, 0.769f, 0.189f, 0, 0,
                0.349f, 0.686f, 0.168f, 0, 0,
                0.272f, 0.534f, 0.131f, 0, 0,
                0, 0, 0, 1, 0});
    }

    private static Bitmap colorMatrix(Bitmap src, ColorMatrix m) {
        Bitmap out = Bitmap.createBitmap(src.getWidth(), src.getHeight(), Bitmap.Config.ARGB_8888);
        Paint p = new Paint(Paint.FILTER_BITMAP_FLAG);
        p.setColorFilter(new ColorMatrixColorFilter(m));
        new Canvas(out).drawBitmap(src, 0, 0, p);
        return out;
    }

    // ---------- geometry ----------

    private static Bitmap rotate(Bitmap src, float deg) {
        Matrix m = new Matrix();
        m.postRotate(deg);
        return Bitmap.createBitmap(src, 0, 0, src.getWidth(), src.getHeight(), m, true);
    }

    private static Bitmap flip(Bitmap src, boolean horizontal) {
        Matrix m = new Matrix();
        if (horizontal) m.preScale(-1, 1); else m.preScale(1, -1);
        return Bitmap.createBitmap(src, 0, 0, src.getWidth(), src.getHeight(), m, true);
    }

    private static Bitmap cropSquare(Bitmap src) {
        int s = Math.min(src.getWidth(), src.getHeight());
        int x = (src.getWidth() - s) / 2, y = (src.getHeight() - s) / 2;
        return Bitmap.createBitmap(src, x, y, s, s).copy(Bitmap.Config.ARGB_8888, true);
    }

    // ---------- effects ----------

    private static Bitmap vignette(Bitmap src, float strength) {
        Bitmap out = src.copy(Bitmap.Config.ARGB_8888, true);
        int w = out.getWidth(), h = out.getHeight();
        float r = (float) Math.hypot(w / 2.0, h / 2.0);
        int edge = Math.round(255 * Math.min(1f, strength)) << 24;
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setShader(new RadialGradient(w / 2f, h / 2f, r,
                new int[]{0x00000000, 0x00000000, edge},
                new float[]{0f, 0.45f, 1f}, Shader.TileMode.CLAMP));
        new Canvas(out).drawRect(0, 0, w, h, p);
        return out;
    }

    /** Three-pass box blur (approximates a Gaussian). */
    private static Bitmap blur(Bitmap src, int radius) {
        int w = src.getWidth(), h = src.getHeight();
        int[] px = new int[w * h];
        src.getPixels(px, 0, w, 0, 0, w, h);
        int[] tmp = new int[w * h];
        for (int i = 0; i < 3; i++) {
            boxPass(px, tmp, w, h, radius, true);
            boxPass(tmp, px, w, h, radius, false);
        }
        Bitmap out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        out.setPixels(px, 0, w, 0, 0, w, h);
        return out;
    }

    private static void boxPass(int[] in, int[] out, int w, int h, int r, boolean horizontal) {
        int len = horizontal ? w : h, lines = horizontal ? h : w;
        int step = horizontal ? 1 : w;
        float div = 2 * r + 1;
        for (int line = 0; line < lines; line++) {
            int base = horizontal ? line * w : line;
            int sa = 0, sr = 0, sg = 0, sb = 0;
            for (int k = -r; k <= r; k++) {
                int c = in[base + Math.max(0, Math.min(len - 1, k)) * step];
                sa += c >>> 24; sr += (c >> 16) & 255; sg += (c >> 8) & 255; sb += c & 255;
            }
            for (int i = 0; i < len; i++) {
                out[base + i * step] = (Math.round(sa / div) << 24) | (Math.round(sr / div) << 16)
                        | (Math.round(sg / div) << 8) | Math.round(sb / div);
                int add = in[base + Math.min(len - 1, i + r + 1) * step];
                int rem = in[base + Math.max(0, i - r) * step];
                sa += (add >>> 24) - (rem >>> 24);
                sr += ((add >> 16) & 255) - ((rem >> 16) & 255);
                sg += ((add >> 8) & 255) - ((rem >> 8) & 255);
                sb += (add & 255) - (rem & 255);
            }
        }
    }

    /** Unsharp-style 3x3 sharpen. amount 0..1 */
    private static Bitmap sharpen(Bitmap src, float amount) {
        int w = src.getWidth(), h = src.getHeight();
        int[] in = new int[w * h];
        src.getPixels(in, 0, w, 0, 0, w, h);
        int[] out = new int[w * h];
        float k = amount * 1.5f;
        for (int y = 0; y < h; y++) {
            int yu = Math.max(0, y - 1) * w, yc = y * w, yd = Math.min(h - 1, y + 1) * w;
            for (int x = 0; x < w; x++) {
                int xl = Math.max(0, x - 1), xr = Math.min(w - 1, x + 1);
                int c = in[yc + x];
                int[] n = {in[yu + x], in[yd + x], in[yc + xl], in[yc + xr]};
                int res = c & 0xFF000000;
                for (int sh = 16; sh >= 0; sh -= 8) {
                    int cv = (c >> sh) & 255;
                    int sum = 0;
                    for (int q : n) sum += (q >> sh) & 255;
                    int val = Math.round(cv + k * (4 * cv - sum));
                    res |= Math.max(0, Math.min(255, val)) << sh;
                }
                out[yc + x] = res;
            }
        }
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        b.setPixels(out, 0, w, 0, 0, w, h);
        return b;
    }

    /** Auto levels (0.5% clip) plus a gentle saturation lift. */
    private static Bitmap autoEnhance(Bitmap src) {
        int w = src.getWidth(), h = src.getHeight();
        int[] px = new int[w * h];
        src.getPixels(px, 0, w, 0, 0, w, h);
        int[][] hist = new int[3][256];
        for (int c : px) {
            hist[0][(c >> 16) & 255]++;
            hist[1][(c >> 8) & 255]++;
            hist[2][c & 255]++;
        }
        // One shared stretch for all channels so colours keep their balance; capped to stay natural.
        int clip = px.length / 200;
        int lo = 255, hi = 0;
        for (int ch = 0; ch < 3; ch++) {
            int l = 0, u = 255, acc = 0;
            while (l < 255 && (acc += hist[ch][l]) < clip) l++;
            acc = 0;
            while (u > 0 && (acc += hist[ch][u]) < clip) u--;
            lo = Math.min(lo, l);
            hi = Math.max(hi, u);
        }
        float scale = hi - lo < 10 ? 1f : Math.min(1.5f, 255f / (hi - lo));
        float offset = (hi - lo < 10) ? 0f : -lo * scale + Math.max(0f, (255f - (hi - lo) * scale) / 2f);
        ColorMatrix levels = new ColorMatrix(new float[]{
                scale, 0, 0, 0, offset,
                0, scale, 0, 0, offset,
                0, 0, scale, 0, offset,
                0, 0, 0, 1, 0});
        ColorMatrix sat = new ColorMatrix();
        sat.setSaturation(1.12f);
        levels.postConcat(sat);
        return colorMatrix(src, levels);
    }
}
