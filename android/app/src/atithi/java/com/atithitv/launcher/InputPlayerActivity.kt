package com.atithitv.launcher
// Atithi TV: the HDMI/AV player exactly as in 2.4.2 (works on its TVs). Rangs has its own copy in src/rangs.

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Color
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

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or WindowManager.LayoutParams.FLAG_FULLSCREEN)
        inputId = intent.getStringExtra(EXTRA_INPUT) ?: ""
        label = intent.getStringExtra(EXTRA_LABEL) ?: "HDMI"

        val root = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }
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
            override fun onVideoAvailable(id: String) { flash("$label") }
            override fun onVideoUnavailable(id: String, reason: Int) {
                // Reason 0/… : usually nothing plugged in or the box is off.
                show("$label — কোনো সিগন্যাল নেই · No signal\nকেবল আর বক্স চালু আছে কি না দেখুন · Back চাপলে ফিরে যাবেন")
            }
        })
        tune()
    }

    private fun tune() {
        if (inputId.isBlank()) return fallback("no input")
        try {
            val tim = getSystemService(Context.TV_INPUT_SERVICE) as? TvInputManager
            if (tim?.getTvInputInfo(inputId) == null) return fallback("unknown input")
            show("$label — চালু হচ্ছে… · Back চাপলে ফিরে যাবেন")
            tv.tune(inputId, TvContract.buildChannelUriForPassthroughInput(inputId))
        } catch (e: Exception) {
            Log.w(TAG, "tune $inputId", e)
            fallback("tune error")
        }
    }

    /** This board does not let apps show the input: hand over to the system / the TV's own Source menu. */
    private fun fallback(why: String) {
        Log.w(TAG, "fallback ($why) for $inputId")
        if (isFinishing) return
        val viaSystem = try {
            startActivity(Intent(Intent.ACTION_VIEW, TvContract.buildChannelUriForPassthroughInput(inputId)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            true
        } catch (e: Exception) { false }
        if (!viaSystem && Launcher.installed(this, "com.cvte.tv.globalui")) {
            try {
                startActivity(Intent().setClassName("com.cvte.tv.globalui", "com.cvte.tv.globalui.InputSourceActivity").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            } catch (e: Exception) { /* nothing else to try */ }
        }
        finish()
    }

    private fun show(text: String) {
        main.removeCallbacksAndMessages(null)
        info.text = text
        info.visibility = View.VISIBLE
    }

    private fun flash(text: String) {
        show(text)
        main.postDelayed({ info.visibility = View.GONE }, 3000)
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent): Boolean {
        KeepAliveService.touch()
        if (keyCode == KeyEvent.KEYCODE_BACK || keyCode == KeyEvent.KEYCODE_ESCAPE) { finish(); return true }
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
