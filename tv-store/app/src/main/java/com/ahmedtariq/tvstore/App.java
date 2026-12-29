package com.ahmedtariq.tvstore;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Locale;

/** One app in the catalog. */
final class App {
    final String id;
    final String name;
    final String summary;
    final String description;
    final String category;
    final String version;
    final int code;
    final String date;
    final long size;
    final String sha256;
    final String url;
    final String icon;
    final boolean own;
    final boolean pick;

    App(JSONObject o) throws JSONException {
        id = o.getString("package");
        name = o.getString("name");
        summary = o.optString("summary");
        description = o.optString("description");
        category = o.getString("category");
        version = o.getString("version");
        code = o.getInt("code");
        date = o.optString("date");
        size = o.getLong("size");
        sha256 = o.getString("sha256");
        url = o.getString("url");
        icon = o.optString("icon");
        own = o.optBoolean("own");
        pick = o.has("pick");
    }

    boolean matches(String words) {
        String text = (name + ' ' + summary + ' ' + id).toLowerCase(Locale.ROOT);
        for (String word : words.toLowerCase(Locale.ROOT).trim().split("\\s+")) {
            if (!text.contains(word)) return false;
        }
        return true;
    }
}
