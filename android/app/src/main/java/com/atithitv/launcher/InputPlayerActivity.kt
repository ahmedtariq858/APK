package com.atithitv.launcher

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.ColorDrawable
import android.media.tv.TvContract
import android.media.tv.TvInputManager
import android.media.tv.TvView
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.TextView

/**
 * Shows an HDMI / AV input full screen inside the app (Android TV Input Framework, TvView).
 * Many AOSP boards (e.g. CVTE/Amlogic) do not answer the standard "open this input" intent, but
 * their inputs work in any app's TvView. Back returns to the hotel screen.
 */
class InputPlayerActivity : Activity() {

    companion object {
        private const val TAG = "HotelInput"
        const val EXTRA_INPUT = "inputId"
        const val EXTRA_LABEL = "label"

        fun intent(c: Context, inputId: String, label: String): Intent =
            Intent(c, InputPlayerActivity::class.java).putExtra(EXTRA_INPUT, inputId).putExtra(EXTRA_LABEL, label)
    }

    private lateinit var tv: TvView
    private lateinit var info: TextView
    private val main = Handler(Looper.getMainLooper())
    private var inputId = ""
    private var label = ""
    private var gotVideo = false
    private var triedParent = false
    private var stuck = false // no picture: OK opens the TV's own Source menu
    private var lastReason = -1

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or WindowManager.LayoutParams.FLAG_FULLSCREEN)
        // Realtek/TCL (and other) boards draw HDMI on a hardware video plane *under* the app window:
        // the window must be see-through or a black background hides the picture.
        window.setFormat(PixelFormat.TRANSLUCENT)
        window.setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
        inputId = intent.getStringExtra(EXTRA_INPUT) ?: ""
        label = intent.getStringExtra(EXTRA_LABEL) ?: "HDMI"

        val root = FrameLayout(this).apply { setBackgroundColor(Color.TRANSPARENT) }
        tv = TvView(this)
        root.addView(tv, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        info = TextView(this).apply {
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
            setBackgroundColor(0xB3000000.toInt())
            setPadding(40, 20, 40, 20)
            gravity = Gravity.CENTER
        }
        root.addView(info, FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.TOP or Gravity.CENTER_HORIZONTAL).apply { topMargin = 48 })
        setContentView(root)
        hideSystemUi()

        tv.setCallback(object : TvView.TvInputCallback() {
            override fun onConnectionFailed(id: String) { fallback("connection failed") }
            override fun onDisconnected(id: String) { fallback("disconnected") }
            override fun onVideoAvailable(id: String) {
                gotVideo = true; stuck = false
                watchdog.let { main.removeCallbacks(it) }
                Log.i(TAG, "video available $id")
                flash("$label · ছবি না দেখালে OK চাপুন — টিভির নিজের অ্যাপে খুলবে\nNo picture? Press OK to open it in the TV's own app")
            }
            override fun onVideoUnavailable(id: String, reason: Int) {
                gotVideo = false
                lastReason = reason
                Log.i(TAG, "video unavailable $id reason=$reason")
                // 1 = tuning, 3 = buffering: still switching, keep waiting for the watchdog
                if (reason == 1 || reason == 3) show("$label — চালু হচ্ছে… · Starting…")
            }
        })
        tune()
    }

    /**
     * Some boards (e.g. Toptech/Realtek, MStar) accept the request but only show HDMI inside their own
     * system app. If no picture comes within a few seconds, try the parent input, then let the TV's own
     * app switch to this input; if there is none, explain and offer the TV's Source menu on OK.
     */
    private val watchdog = Runnable {
        if (gotVideo || isFinishing) return@Runnable
        val tim = getSystemService(Context.TV_INPUT_SERVICE) as? TvInputManager
        val parent = try { tim?.getTvInputInfo(inputId)?.parentId } catch (e: Exception) { null }
        if (!triedParent && !parent.isNullOrBlank()) {
            triedParent = true
            Log.i(TAG, "no picture on $inputId, trying parent $parent")
            try { tv.tune(parent, TvContract.buildChannelUriForPassthroughInput(parent)); armWatchdog(); return@Runnable } catch (e: Exception) { /* fall through */ }
        }
        if (Launcher.openInputViaSystem(this, inputId)) { Log.i(TAG, "handed $inputId to the system"); finish(); return@Runnable }
        stuck = true
        show("$label — ছবি আসছে না · No picture\n" +
            "বক্স চালু ও কেবল লাগানো থাকলে: OK চাপুন — টিভির নিজের Source মেনু খুলবে, সেখান থেকে $label বাছুন\n" +
            "If the box is on: press OK to open the TV's Source menu · Back = ফিরে যান\n" +
            "(${Launcher.boardName(this)} · code $lastReason)")
    }

    private fun armWatchdog() {
        main.removeCallbacks(watchdog)
        main.postDelayed(watchdog, 7000)
    }

    private fun tune() {
        if (inputId.isBlank()) return fallback("no input")
        try {
            val tim = getSystemService(Context.TV_INPUT_SERVICE) as? TvInputManager
            if (tim?.getTvInputInfo(inputId) == null) return fallback("unknown input")
            show("$label — চালু হচ্ছে… · Back চাপলে ফিরে যাবেন")
            tv.tune(inputId, TvContract.buildChannelUriForPassthroughInput(inputId))
            armWatchdog()
        } catch (e: Exception) {
            Log.w(TAG, "tune $inputId", e)
            fallback("tune error")
        }
    }

    /** This board does not let apps show the input: hand over to the system / the TV's own Source menu. */
    private fun fallback(why: String) {
        Log.w(TAG, "fallback ($why) for $inputId on ${Launcher.boardName(this)}")
        if (isFinishing) return
        if (!Launcher.openInputViaSystem(this, inputId)) Launcher.openSourceMenu(this)
        finish()
    }

    private fun show(text: String) {
        main.removeCallbacks(hideInfo)
        info.text = text
        info.visibility = View.VISIBLE
    }

    private val hideInfo = Runnable { info.visibility = View.GONE }
    private fun flash(text: String) {
        show(text)
        main.postDelayed(hideInfo, 3000)
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent): Boolean {
        KeepAliveService.touch()
        if (keyCode == KeyEvent.KEYCODE_BACK || keyCode == KeyEvent.KEYCODE_ESCAPE) { finish(); return true }
        if (keyCode == KeyEvent.KEYCODE_DPAD_CENTER || keyCode == KeyEvent.KEYCODE_ENTER || keyCode == KeyEvent.KEYCODE_NUMPAD_ENTER) {
            // Hand this input to the TV's own app (it shows HDMI on every board); else its Source menu.
            try { tv.reset() } catch (e: Exception) { /* ignore */ }
            if (Launcher.openInputViaSystem(this, inputId)) {
                Prefs(this).inputViaSystem = true // next time open inputs in the TV's own app straight away
                finish()
            } else if (Launcher.openSourceMenu(this)) finish()
            else show("$label — এই টিভিতে Source মেনু খোলা যায়নি। রিমোটের Source / Input বোতাম চাপুন।\nPress the Source / Input button on the remote.")
            return true
        }
        return super.onKeyDown(keyCode, event)
    }

    override fun onStop() {
        super.onStop()
        try { tv.reset() } catch (e: Exception) { /* already released */ }
        if (!isFinishing) finish() // leaving the input (Home, power) ends it; the hotel screen comes back
    }

    override fun onDestroy() {
        main.removeCallbacksAndMessages(null)
        super.onDestroy()
    }

    @Suppress("DEPRECATION")
    private fun hideSystemUi() {
        window.decorView.systemUiVisibility = (View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_LAYOUT_STABLE)
        if (Build.VERSION.SDK_INT >= 28) window.attributes.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
    }
}
