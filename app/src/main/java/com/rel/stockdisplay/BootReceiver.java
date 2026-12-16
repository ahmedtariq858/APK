package com.rel.stockdisplay;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

/** Opens the board when the TV boots (or after the app is updated). */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        KeepAliveService.start(context);
        try {
            context.startActivity(MainActivity.launchIntent(context));
        } catch (Exception e) {
            // Android 10+ blocks this unless "Display over other apps" is allowed;
            // being the HOME app still brings the board up.
            Log.w("StockDisplay", "Could not open board at boot", e);
        }
    }
}
