package com.rel.stockdisplay;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * Reads the three tabs of the Google Sheet as CSV. The sheet must be shared as
 * "Anyone with the link - Viewer"; no sign-in is needed.
 */
final class SheetFetcher {
    static final String TAB_STOCK = "Stock";
    static final String TAB_TICKER = "Ticker";
    static final String TAB_SETTINGS = "Settings";

    private SheetFetcher() {}

    /** Returns {"stock":csv,"ticker":csv,"settings":csv,"fetchedAt":millis}. Stock is required. */
    static JSONObject fetchAll(String sheetId) throws IOException, JSONException {
        JSONObject out = new JSONObject();
        out.put("stock", fetchTab(sheetId, TAB_STOCK));
        out.put("ticker", fetchOptional(sheetId, TAB_TICKER));
        out.put("settings", fetchOptional(sheetId, TAB_SETTINGS));
        out.put("fetchedAt", System.currentTimeMillis());
        return out;
    }

    private static String fetchOptional(String sheetId, String tab) {
        try {
            return fetchTab(sheetId, tab);
        } catch (IOException e) {
            return "";
        }
    }

    static String fetchTab(String sheetId, String tab) throws IOException {
        String url = "https://docs.google.com/spreadsheets/d/" + sheetId
                + "/gviz/tq?tqx=out:csv&headers=1&sheet=" + URLEncoder.encode(tab, "UTF-8")
                + "&_=" + System.currentTimeMillis();
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(20000);
        conn.setInstanceFollowRedirects(true);
        conn.setUseCaches(false);
        conn.setRequestProperty("Cache-Control", "no-cache");
        try {
            int code = conn.getResponseCode();
            if (code != 200) throw new IOException("HTTP " + code + " for tab " + tab);
            String type = conn.getContentType();
            if (type != null && type.contains("text/html")) {
                // Google answers with a sign-in page when the sheet is not shared publicly.
                throw new IOException("Sheet is not shared as 'Anyone with the link'");
            }
            try (InputStream in = conn.getInputStream()) {
                ByteArrayOutputStream buf = new ByteArrayOutputStream();
                byte[] b = new byte[8192];
                int n;
                while ((n = in.read(b)) > 0) buf.write(b, 0, n);
                return buf.toString(StandardCharsets.UTF_8.name());
            }
        } finally {
            conn.disconnect();
        }
    }
}
