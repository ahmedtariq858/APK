package com.ahmedtariq.tvstore;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.text.Editable;
import android.text.TextWatcher;
import android.text.format.DateFormat;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.BaseAdapter;
import android.widget.EditText;
import android.widget.GridView;
import android.widget.ImageView;
import android.widget.ListView;
import android.widget.TextView;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;

import javax.net.ssl.SSLException;

/** Categories on the left, apps on the right, search on top. */
public class MainActivity extends Activity implements Catalog.Listener {

    private static final String HOME = "home";
    private static final String INSTALLED = "installed";
    private static final String[] SECTIONS = {
            HOME, INSTALLED, "video", "music", "games", "internet", "learning", "tools"};
    private static final int[] TITLES = {
            R.string.home, R.string.installed, R.string.video, R.string.music, R.string.games,
            R.string.internet, R.string.learning, R.string.tools};

    private final Cells cells = new Cells();
    private List<App> shown = new ArrayList<>();
    private ListView side;
    private GridView grid;
    private EditText search;
    private int section;
    private boolean started;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.main);
        side = findViewById(R.id.side);
        grid = findViewById(R.id.grid);
        search = findViewById(R.id.search);

        List<String> titles = new ArrayList<>();
        for (int title : TITLES) titles.add(getString(title));
        side.setAdapter(new ArrayAdapter<>(this, R.layout.side_item, titles));
        side.setItemChecked(0, true);
        side.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override
            public void onItemSelected(AdapterView<?> parent, View v, int position, long id) {
                if (side.hasFocus()) openSection(position);
            }

            @Override
            public void onNothingSelected(AdapterView<?> parent) {}
        });
        side.setOnItemClickListener((parent, v, position, id) -> {
            openSection(position);
            grid.requestFocus();
        });
        grid.setAdapter(cells);
        grid.setOnItemClickListener((parent, v, position, id) -> startActivity(
                new Intent(this, DetailActivity.class).putExtra("id", shown.get(position).id)));

        search.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {}

            @Override
            public void onTextChanged(CharSequence s, int start, int before, int count) {}

            @Override
            public void afterTextChanged(Editable s) {
                refresh(true);
            }
        });
        findViewById(R.id.retry).setOnClickListener(v -> load());
        load();
    }

    private void load() {
        if (Catalog.apps().isEmpty()) message(getString(R.string.loading), false);
        Catalog.load(this, this);
    }

    private void openSection(int position) {
        side.setItemChecked(position, true);
        if (position == section && search.length() == 0) return;
        section = position;
        if (search.length() > 0) search.setText(""); // Refreshes the list as well
        else refresh(true);
    }

    /** Something may have been installed or removed in the meantime. */
    @Override
    protected void onResume() {
        super.onResume();
        if (!Catalog.apps().isEmpty()) refresh(false);
    }

    @Override
    public void onBackPressed() {
        if (search.length() > 0) search.setText("");
        else super.onBackPressed();
    }

    @Override
    public void onCatalog() {
        if (isFinishing()) return;
        refresh(false);
        if (!started && !shown.isEmpty()) {
            started = true;
            grid.requestFocus();
        }
    }

    @Override
    public void onCatalogError(IOException error) {
        if (isFinishing()) return;
        if (error instanceof SSLException) {
            Date now = new Date();
            message(getString(R.string.check_clock, DateFormat.getLongDateFormat(this).format(now)
                    + ", " + DateFormat.getTimeFormat(this).format(now)), true);
        } else {
            message(getString(R.string.no_list), true);
        }
    }

    private void refresh(boolean toTop) {
        if (Catalog.apps().isEmpty()) return;
        String words = search.getText().toString().trim();
        List<App> updates = new ArrayList<>();
        List<App> list = new ArrayList<>();
        for (App app : Catalog.apps()) {
            if (!words.isEmpty()) {
                if (app.matches(words)) list.add(app);
            } else if (SECTIONS[section].equals(HOME)) {
                if (app.own || app.pick) list.add(app);
            } else if (SECTIONS[section].equals(INSTALLED)) {
                int code = Catalog.installedCode(this, app);
                if (code >= 0) (code < app.code ? updates : list).add(app);
            } else if (app.category.equals(SECTIONS[section])) {
                list.add(app);
            }
        }
        updates.addAll(list);
        shown = updates;
        cells.notifyDataSetChanged();
        if (toTop) grid.setSelection(0);
        if (shown.isEmpty()) message(getString(R.string.nothing), false);
        else findViewById(R.id.message_box).setVisibility(View.GONE);
    }

    private void message(String text, boolean retry) {
        findViewById(R.id.message_box).setVisibility(View.VISIBLE);
        ((TextView) findViewById(R.id.message)).setText(text);
        View button = findViewById(R.id.retry);
        button.setVisibility(retry ? View.VISIBLE : View.GONE);
        if (retry) button.requestFocus();
    }

    private class Cells extends BaseAdapter {
        @Override
        public int getCount() {
            return shown.size();
        }

        @Override
        public App getItem(int position) {
            return shown.get(position);
        }

        @Override
        public long getItemId(int position) {
            return position;
        }

        @Override
        public View getView(int position, View old, ViewGroup parent) {
            View cell = old != null ? old
                    : getLayoutInflater().inflate(R.layout.cell, parent, false);
            App app = getItem(position);
            ((TextView) cell.findViewById(R.id.name)).setText(app.name);
            Icons.show(app, (ImageView) cell.findViewById(R.id.icon));
            TextView badge = cell.findViewById(R.id.badge);
            int code = Catalog.installedCode(MainActivity.this, app);
            boolean update = code >= 0 && code < app.code;
            badge.setText(code < 0 ? "" : getString(
                    update ? R.string.badge_update : R.string.badge_installed));
            badge.setTextColor(getResources().getColor(update ? R.color.accent : R.color.quiet));
            return cell;
        }
    }
}
