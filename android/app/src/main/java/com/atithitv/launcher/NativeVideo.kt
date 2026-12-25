package com.atithitv.launcher

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Matrix
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.TextureView
import android.view.View
import android.widget.FrameLayout
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.VideoSize
import androidx.media3.exoplayer.ExoPlayer
import org.json.JSONObject

/**
 * Videos of the signage screen played by Android's own player (Media3 ExoPlayer) instead of the WebView:
 * much lighter on low-cost TV boxes. Each area of the page that shows a video gets a slot: a TextureView at
 * the area's place, under the WebView, which keeps a see-through hole there. The page drives it through
 * Bridge.nv*; what happens comes back as window.__nvEvent(id, 'playing' | 'ended' | 'error', code).
 * A slot keeps its player between videos (one decoder per area, also while the next video starts).
 * All calls on the main thread.
 */
class NativeVideo(private val a: MainActivity, private val layer: FrameLayout) {
    private class Slot(val view: TextureView, val player: ExoPlayer) {
        var url = ""
        var fit = "cover"
        var vw = 0
        var vh = 0
        var idleSince = 0L
    }

    private val slots = HashMap<String, Slot>()
    private val main = Handler(Looper.getMainLooper())
    private val tag = "NativeVideo"

    init {
        // players that were not used for a minute give their decoder back
        main.postDelayed(object : Runnable {
            override fun run() {
                val t = System.currentTimeMillis()
                slots.entries.filter { it.value.url.isEmpty() && t - it.value.idleSince > 60_000 }.map { it.key }.forEach { release(it) }
                main.postDelayed(this, 30_000)
            }
        }, 30_000)
    }

    fun play(id: String, url: String, x: Int, y: Int, w: Int, h: Int, loop: Boolean, muted: Boolean, fit: String) {
        val s = slots[id] ?: create(id)
        place(s, x, y, w, h)
        s.fit = fit
        s.view.visibility = View.VISIBLE
        s.player.repeatMode = if (loop) Player.REPEAT_MODE_ONE else Player.REPEAT_MODE_OFF
        s.player.volume = if (muted) 0f else 1f
        if (s.url != url) {
            s.url = url
            s.player.setMediaItem(MediaItem.fromUri(url))
            s.player.prepare()
        } else if (s.player.playbackState == Player.STATE_ENDED || s.player.playbackState == Player.STATE_IDLE) {
            if (s.player.playbackState == Player.STATE_IDLE) s.player.prepare()
            s.player.seekTo(0)
        }
        s.player.playWhenReady = true
        applyFit(s)
    }

    fun rect(id: String, x: Int, y: Int, w: Int, h: Int) { slots[id]?.let { place(it, x, y, w, h); applyFit(it) } }

    /** The area shows something else now: stop, keep the player a minute for the next video. */
    fun stop(id: String) {
        val s = slots[id] ?: return
        s.player.stop()
        s.player.clearMediaItems()
        s.url = ""
        s.idleSince = System.currentTimeMillis()
        s.view.visibility = View.INVISIBLE
    }

    fun stopAll() { slots.keys.toList().forEach { release(it) } }

    /** The videos as they are now, drawn under the page for the admin panel's screenshot. */
    fun drawInto(c: Canvas) {
        for (s in slots.values) {
            if (s.view.visibility != View.VISIBLE || !s.view.isAvailable) continue
            val b: Bitmap = s.view.getBitmap() ?: continue
            val m = Matrix(s.view.getTransform(null))
            m.postTranslate(s.view.left.toFloat(), s.view.top.toFloat())
            c.drawBitmap(b, m, null)
            b.recycle()
        }
    }

    private fun create(id: String): Slot {
        val tv = TextureView(a)
        layer.addView(tv, FrameLayout.LayoutParams(1, 1))
        val p = ExoPlayer.Builder(a).build()
        p.setVideoTextureView(tv)
        val s = Slot(tv, p)
        p.addListener(object : Player.Listener {
            override fun onRenderedFirstFrame() = emit(id, "playing", 0)
            override fun onPlaybackStateChanged(state: Int) { if (state == Player.STATE_ENDED && s.player.repeatMode == Player.REPEAT_MODE_OFF) emit(id, "ended", 0) }
            override fun onPlayerError(error: PlaybackException) {
                Log.w(tag, "video $id: ${error.errorCodeName}", error)
                emit(id, "error", error.errorCode)
            }
            override fun onVideoSizeChanged(size: VideoSize) {
                s.vw = (size.width * size.pixelWidthHeightRatio).toInt()
                s.vh = size.height
                applyFit(s)
            }
        })
        slots[id] = s
        return s
    }

    private fun release(id: String) {
        val s = slots.remove(id) ?: return
        try { s.player.release() } catch (e: Exception) { Log.w(tag, "release", e) }
        layer.removeView(s.view)
    }

    private fun place(s: Slot, x: Int, y: Int, w: Int, h: Int) {
        val lp = (s.view.layoutParams as? FrameLayout.LayoutParams) ?: FrameLayout.LayoutParams(w, h)
        if (lp.width == w && lp.height == h && lp.leftMargin == x && lp.topMargin == y) return
        lp.width = w.coerceAtLeast(1); lp.height = h.coerceAtLeast(1); lp.leftMargin = x; lp.topMargin = y
        s.view.layoutParams = lp
    }

    /**
     * The picture inside its area: 'stretch' fills it exactly, 'contain' shows all of it, 'cover' fills it and
     * cuts the edges, 'smart' covers when the shapes are close and shows all of it otherwise (like the page).
     */
    private fun applyFit(s: Slot) {
        val lp = s.view.layoutParams ?: return
        val w = lp.width.toFloat(); val h = lp.height.toFloat()
        if (s.vw <= 0 || s.vh <= 0 || w <= 1f || h <= 1f) return
        val r = (s.vw.toFloat() / s.vh) / (w / h)
        val mode = if (s.fit == "smart") (if (r < 1.05f && r > 0.952f) "cover" else "contain") else s.fit
        val m = Matrix()
        if (mode != "stretch") {
            val k = if (mode == "contain") minOf(w / s.vw, h / s.vh) else maxOf(w / s.vw, h / s.vh)
            m.setScale(s.vw * k / w, s.vh * k / h, w / 2f, h / 2f)
        }
        s.view.setTransform(m)
    }

    private fun emit(id: String, ev: String, code: Int) {
        try { a.web.evaluateJavascript("window.__nvEvent&&window.__nvEvent(${JSONObject.quote(id)},'$ev',$code)", null) } catch (e: Exception) { /* page gone */ }
    }
}
