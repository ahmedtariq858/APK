package com.ahmedtariq.tvstore;

import android.content.Context;
import android.graphics.Rect;
import android.util.AttributeSet;
import android.widget.ListView;

/** A list that the remote always enters at the open section, not at the row it happens to be near. */
public class MenuListView extends ListView {
    public MenuListView(Context context, AttributeSet attrs) {
        super(context, attrs);
    }

    @Override
    protected void onFocusChanged(boolean gained, int direction, Rect previous) {
        super.onFocusChanged(gained, direction, null);
        if (gained && getCheckedItemPosition() != INVALID_POSITION) {
            setSelection(getCheckedItemPosition());
        }
    }
}
