package com.aiphoto.editor;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Offline (no internet) command parser for Bengali and English.
 * Splits a command into parts and maps keywords to edit operations.
 */
public final class CommandParser {

    private CommandParser() {}

    private static final Pattern SPLIT = Pattern.compile(
            "\\s*(?:,|;|।|\\.|\\bthen\\b|\\band\\b|\\s+এবং\\s+|\\s+আর\\s+|\\s+তারপর\\s+|\\s+ও\\s+)\\s*");
    private static final Pattern NUMBER = Pattern.compile("-?\\d+(?:\\.\\d+)?");

    public static List<EditOp> parse(String raw) {
        List<EditOp> ops = new ArrayList<>();
        if (raw == null) return ops;
        String text = toLatinDigits(raw.toLowerCase(Locale.ROOT)).replace('%', ' ');
        for (String part : SPLIT.split(text)) {
            part = part.trim();
            if (part.isEmpty()) continue;
            parsePart(part, ops);
        }
        return ops;
    }

    private static void parsePart(String p, List<EditOp> ops) {
        Float num = findNumber(p);
        boolean down = has(p, "কমা", "কমিয়ে", "কমিয়ে", "কম ", "হালকা কর", "decrease", "reduce", "less", "lower", "down", "minus");
        boolean little = has(p, "একটু", "অল্প", "সামান্য", "হালকা", "slight", "little", "bit", "subtle");
        boolean lot = has(p, "অনেক", "খুব", "বেশি বেশি", "very", "lot", "much", "strong", "extra");
        float amount = num != null ? Math.abs(num) : (little ? 15 : lot ? 55 : 30);

        // Commands without a direction first
        if (has(p, "undo", "আনডু", "আগের", "ফিরিয়ে", "পূর্বের")) { ops.add(new EditOp("undo", 0)); return; }
        if (has(p, "reset", "রিসেট", "আসল", "original", "মূল ছবি")) { ops.add(new EditOp("reset", 0)); return; }
        if (has(p, "সাদা কালো", "সাদাকালো", "সাদা-কালো", "black and white", "black & white", "b&w", "bw",
                "gray", "grey", "monochrome", "mono", "গ্রে")) { ops.add(new EditOp("grayscale", 0)); return; }
        if (has(p, "vintage", "ভিনটেজ", "রেট্রো", "retro", "পুরনো", "পুরানো", "old photo")) { ops.add(new EditOp("vintage", 0)); return; }
        if (has(p, "sepia", "সেপিয়া", "সিপিয়া")) { ops.add(new EditOp("sepia", 0)); return; }
        if (has(p, "invert", "ইনভার্ট", "negative", "নেগেটিভ")) { ops.add(new EditOp("invert", 0)); return; }
        if (has(p, "vignette", "ভিনিয়েট", "ভিগনেট", "কোণা কালো", "কোনা কালো")) { ops.add(new EditOp("vignette", num != null ? amount : 50)); return; }
        if (has(p, "square", "স্কয়ার", "স্কোয়ার", "বর্গ", "crop", "ক্রপ")) { ops.add(new EditOp("crop_square", 0)); return; }
        if (has(p, "flip", "mirror", "ফ্লিপ", "উল্টা", "উল্টো", "মিরর")) {
            boolean vertical = has(p, "vertical", "upside", "উপর-নিচ", "উপর নিচ", "উপরে নিচে", "ভার্টিক্যাল");
            ops.add(new EditOp(vertical ? "flip_vertical" : "flip_horizontal", 0));
            return;
        }
        if (has(p, "rotate", "turn", "ঘোরা", "ঘুরা", "ঘুরি", "রোটেট")) {
            float deg = num != null ? num : 90;
            if (has(p, "left", "বাম", "anticlockwise", "counter")) deg = -Math.abs(deg);
            ops.add(new EditOp("rotate", deg));
            return;
        }
        if (has(p, "blur", "ব্লার", "ঝাপসা", "অস্পষ্ট", "soft", "bokeh")) { ops.add(new EditOp("blur", num != null ? amount : 30)); return; }
        if (has(p, "sharp", "শার্প", "ধারালো", "স্পষ্ট", "clear", "crisp", "detail")) { ops.add(new EditOp("sharpen", num != null ? amount : 40)); return; }
        if (has(p, "auto", "অটো", "enhance", "improve", "better", "fix", "beautiful", "সুন্দর", "ভালো", "ভাল", "এনহ্যান্স", "ঠিক করো")) {
            ops.add(new EditOp("auto_enhance", 0));
            return;
        }

        // Adjustments with direction
        if (has(p, "dark", "অন্ধকার", "ডার্ক", "গাঢ়")) { ops.add(new EditOp("brightness", -amount)); return; }
        if (has(p, "bright", "light", "উজ্জ্বল", "উজ্জল", "ব্রাইট", "আলো", "লাইট")) {
            ops.add(new EditOp("brightness", down ? -amount : amount));
            return;
        }
        if (has(p, "exposure", "এক্সপোজার")) { ops.add(new EditOp("exposure", down ? -amount : amount)); return; }
        if (has(p, "contrast", "কনট্রাস্ট", "কন্ট্রাস্ট")) { ops.add(new EditOp("contrast", down ? -amount : amount)); return; }
        if (has(p, "cool", "cold", "blue", "ঠান্ডা", "ঠাণ্ডা", "কুল", "নীল")) { ops.add(new EditOp("warmth", -amount)); return; }
        if (has(p, "warm", "ওয়ার্ম", "উষ্ণ", "গরম", "golden", "সোনালি", "sunset")) { ops.add(new EditOp("warmth", down ? -amount : amount)); return; }
        if (has(p, "dull", "fade", "ফ্যাকাশে", "মলিন")) { ops.add(new EditOp("saturation", -amount)); return; }
        if (has(p, "saturat", "স্যাচুরেশন", "রঙ", "রং", "কালার", "color", "colour", "vivid", "vibrant", "উজ্জ্বল রঙ")) {
            ops.add(new EditOp("saturation", down ? -amount : amount));
            return;
        }
    }

    private static boolean has(String p, String... keys) {
        for (String k : keys) if (p.contains(k)) return true;
        return false;
    }

    private static Float findNumber(String p) {
        Matcher m = NUMBER.matcher(p);
        if (m.find()) {
            try { return Float.parseFloat(m.group()); } catch (NumberFormatException ignored) {}
        }
        return null;
    }

    /** Converts Bengali digits (০-৯) to ASCII digits. */
    static String toLatinDigits(String s) {
        StringBuilder sb = new StringBuilder(s.length());
        for (char c : s.toCharArray()) {
            if (c >= '০' && c <= '৯') sb.append((char) ('0' + (c - '০')));
            else sb.append(c);
        }
        return sb.toString();
    }
}
