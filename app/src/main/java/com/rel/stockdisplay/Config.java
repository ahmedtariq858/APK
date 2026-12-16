package com.rel.stockdisplay;

import android.content.Context;
import android.content.SharedPreferences;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Settings kept on the TV: which Google Sheet to read and how often. */
final class Config {
    private static final String PREFS = "stock_display";
    private static final String KEY_SHEET = "sheet_id";
    private static final String KEY_REFRESH = "refresh_seconds";
    private static final String KEY_CACHE = "last_data";

    static final int DEFAULT_REFRESH = 60;
    static final int MIN_REFRESH = 15;

    private Config() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static String sheetId(Context c) {
        return prefs(c).getString(KEY_SHEET, "");
    }

    static int refreshSeconds(Context c) {
        return Math.max(MIN_REFRESH, prefs(c).getInt(KEY_REFRESH, DEFAULT_REFRESH));
    }

    static void save(Context c, String sheetId, int refreshSeconds) {
        prefs(c).edit()
                .putString(KEY_SHEET, sheetId)
                .putInt(KEY_REFRESH, Math.max(MIN_REFRESH, refreshSeconds))
                .remove(KEY_CACHE)
                .apply();
    }

    static String cachedData(Context c) {
        return prefs(c).getString(KEY_CACHE, null);
    }

    static void cacheData(Context c, String json) {
        prefs(c).edit().putString(KEY_CACHE, json).apply();
    }

    private static final Pattern ID_IN_URL = Pattern.compile("/spreadsheets/d/([a-zA-Z0-9_-]{20,})");
    private static final Pattern BARE_ID = Pattern.compile("^[a-zA-Z0-9_-]{20,}$");

    /** Accepts a full Google Sheets link or a bare sheet ID; returns the ID or "" if none found. */
    static String extractSheetId(String input) {
        if (input == null) return "";
        String s = input.trim();
        Matcher m = ID_IN_URL.matcher(s);
        if (m.find()) return m.group(1);
        return BARE_ID.matcher(s).matches() ? s : "";
    }
}
