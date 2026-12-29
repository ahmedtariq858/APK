package com.ahmedtariq.tvstore;

import android.content.Context;
import android.graphics.Rect;
import android.util.AttributeSet;
import android.widget.GridView;

/**
 * Android 4.4's grid takes the focus whenever it lays out its cells, away from the search box or
 * the menu. This one takes it only when it is asked to.
 */
public class CalmGridView extends GridView {
    private boolean layingOut;

    public CalmGridView(Context context, AttributeSet attrs) {
        super(context, attrs);
    }

    @Override
    protected void onLayout(boolean changed, int l, int t, int r, int b) {
        layingOut = true;
        super.onLayout(changed, l, t, r, b);
        layingOut = false;
    }

    @Override
    public boolean requestFocus(int direction, Rect previous) {
        return !layingOut && super.requestFocus(direction, previous);
    }
}
