package com.ahmedtariq.tvtube;

import android.view.KeyEvent;

/** Turns remote control buttons into keys that the page understands. */
final class RemoteKeys {

    private RemoteKeys() {}

    /** F5 to F9 are handled by assets/remote/remote.js. Unknown buttons are returned as they are. */
    static int map(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER:
            case KeyEvent.KEYCODE_BUTTON_A:
            case KeyEvent.KEYCODE_BUTTON_SELECT:
                return KeyEvent.KEYCODE_ENTER;
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:
            case KeyEvent.KEYCODE_HEADSETHOOK:
                return KeyEvent.KEYCODE_F5;
            case KeyEvent.KEYCODE_MEDIA_PLAY:
                return KeyEvent.KEYCODE_F6;
            case KeyEvent.KEYCODE_MEDIA_PAUSE:
            case KeyEvent.KEYCODE_MEDIA_STOP:
                return KeyEvent.KEYCODE_F7;
            case KeyEvent.KEYCODE_MEDIA_REWIND:
                return KeyEvent.KEYCODE_F8;
            case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD:
                return KeyEvent.KEYCODE_F9;
            default:
                return code;
        }
    }
}
