package com.atithitv.launcher

import android.annotation.SuppressLint
import android.app.Activity
import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient

class MainActivity : Activity() {

    companion object {
        private const val TAG = "HotelLauncher"
        const val ASSET_URL = "file:///android_asset/tv/index.html"
        private const val LOAD_TIMEOUT_MS = 20_000L
    }

    lateinit var prefs: Prefs
        private set
    lateinit var web: WebView
    /** signage videos played by Android itself, under the page (see NativeVideo) */
    var nativeVideo: NativeVideo? = null
        private set
    private val main = Handler(Looper.getMainLooper())
    private var pageFinished = false
    private var usingFallback = false
    private lateinit var volumeGuard: VolumeGuard

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = Prefs(this)
        if (forwardHomeIfExited(intent)) return

        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        hideSystemUi()

        resetAfterUpdate()
        // No usable WebView (missing, switched off, broken update): say so on a plain screen with a way out,
        // instead of crashing or sitting on black.
        try {
            WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
            web = WebView(this)
        } catch (e: Throwable) {
            Log.e(TAG, "no WebView", e)
            showRescueScreen("Android System WebView চালু নেই বা নষ্ট — অ্যাপের পর্দা আঁকা যাচ্ছে না।\nAndroid System WebView is missing or broken.\n\n${e.javaClass.simpleName}: ${e.message ?: ""}")
            return
        }
        if (prefs.softRender) web.setLayerType(View.LAYER_TYPE_SOFTWARE, null)
        // the page is see-through where a video plays natively: the videos live on a layer under it
        val screenBg = Color.parseColor(if (BuildConfig.BRAND == "rangs") "#EEF0F4" else "#0D1420")
        val videoLayer = android.widget.FrameLayout(this) // see-through: the screen colour behind shows as before
        web.apply {
            setBackgroundColor(Color.TRANSPARENT)
            isFocusable = true
            isFocusableInTouchMode = true
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                @Suppress("DEPRECATION")
                databaseEnabled = true
                mediaPlaybackRequiresUserGesture = false
                cacheMode = WebSettings.LOAD_DEFAULT
                allowFileAccess = true
                @Suppress("DEPRECATION")
                allowFileAccessFromFileURLs = true
                @Suppress("DEPRECATION")
                allowUniversalAccessFromFileURLs = true
                mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
                useWideViewPort = true
                loadWithOverviewMode = true
                textZoom = 100
            }
            addJavascriptInterface(Bridge(this@MainActivity), "Android")
            webViewClient = Client()
            // no grey "▶" picture in place of a video that has not started yet
            webChromeClient = object : android.webkit.WebChromeClient() {
                override fun getDefaultVideoPoster(): Bitmap? = Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888).apply { eraseColor(Color.TRANSPARENT) }
            }
        }
        val root = android.widget.FrameLayout(this).apply { setBackgroundColor(screenBg) }
        root.addView(videoLayer, android.widget.FrameLayout.LayoutParams(-1, -1))
        root.addView(web, android.widget.FrameLayout.LayoutParams(-1, -1))
        nativeVideo = NativeVideo(this, videoLayer)
        setContentView(root)
        web.requestFocus()

        volumeGuard = VolumeGuard(applicationContext, prefs)
        volumeGuard.start()

        Launcher.applyOwnerPolicies(this, prefs)
        KeepAliveService.start(this)
        HomeGuardService.ensureEnabled(this)
        loadStartPage()
        startWatchdog()
        main.postDelayed(::usbTick, 4000)
        firstRunSetup()
    }

    // ---------------------------------------------------------------- safety: black screen, way out

    @Volatile private var pageAlive = false
    private val backPresses = ArrayList<Long>()
    private var okLongShown = false
    private var rescueDialog: android.app.AlertDialog? = null

    // ---------------------------------------------------------------- pendrive

    /** Look for a pendrive every 5 s (signage only); the page asks and shows the copying. */
    private fun usbTick() {
        if (isFinishing) return
        if (prefs.mode != "hotel") {
            Thread { try { UsbContent.scan(this) } catch (e: Exception) { Log.w(TAG, "usb scan", e) } }.start()
            if (UsbContent.status == "noperm" && !usbAsked) { usbAsked = true; askUsbPermission() }
        }
        main.postDelayed(::usbTick, 5000)
    }
    private var usbAsked = false

    /** Android 11+: "All files access" for this app; older: the storage permission. */
    fun askUsbPermission() {
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                stopKiosk()
                val tries = listOf(
                    Intent(android.provider.Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION, android.net.Uri.parse("package:$packageName")),
                    Intent(android.provider.Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION))
                for (i in tries) { try { startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return } catch (e: Exception) { /* next */ } }
            } else requestPermissions(arrayOf(android.Manifest.permission.READ_EXTERNAL_STORAGE), 52)
        } catch (e: Exception) { Log.w(TAG, "usb permission", e) }
    }

    /** The page has drawn its first screen (Bridge.pageReady). */
    fun onPageAlive() { pageAlive = true }

    /**
     * If the page has not drawn anything within 40 s, open the rescue menu (it shows why and offers the ways out).
     * Drawing without the GPU is only ever chosen by hand there: done automatically (1.2.0) it could stop
     * videos from showing on TVs where the page was merely slow to start.
     */
    private fun startWatchdog() {
        pageAlive = false
        main.postDelayed(::watchdogTick, 40_000)
    }

    private fun watchdogTick() {
        if (pageAlive || isFinishing) return
        Log.w(TAG, "page not drawn after 40 s: opening the rescue menu")
        showRescueMenu("পর্দা আসছে না — The screen did not load.")
    }

    /** A new app version starts with normal (GPU) drawing and a clean crash count, whatever an older one left. */
    private fun resetAfterUpdate() {
        val sp = getSharedPreferences("launcher", MODE_PRIVATE)
        if (sp.getInt("ranVersion", 0) == BuildConfig.VERSION_CODE) return
        sp.edit().putInt("ranVersion", BuildConfig.VERSION_CODE).putBoolean("softRender", false).remove("rgCount").remove("rgAt").commit()
    }

    /** What this TV runs, for the rescue menu: Android, WebView and how the page is drawn. */
    private fun diagnostics(): String {
        val wv = webViewVersion()
        val major = wv.substringBefore('.').toIntOrNull() ?: 0
        val old = if (major in 1..50) "  ⚠ পুরোনো — ৫১ বা নতুন দরকার / too old, 51+ needed" else ""
        return "Android ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT}) · ${Build.MANUFACTURER} ${Build.MODEL}\n" +
            "WebView: ${wv.ifBlank { "?" }}$old\n" +
            "App: ${BuildConfig.VERSION_NAME} · drawing: ${if (prefs.softRender) "software" else "GPU"} · page: ${if (pageAlive) "OK" else "not drawn"}\n" +
            "Server: ${prefs.effectiveServer.ifBlank { "—" }} · room/screen: ${prefs.room.ifBlank { "—" }}"
    }

    private fun webViewVersion(): String {
        try {
            if (Build.VERSION.SDK_INT >= 26) WebView.getCurrentWebViewPackage()?.let { return it.versionName ?: "" }
        } catch (e: Throwable) { /* fall through */ }
        for (pkg in listOf("com.google.android.webview", "com.android.webview", "com.android.chrome")) {
            try { return packageManager.getPackageInfo(pkg, 0).versionName ?: "" } catch (e: Exception) { /* next */ }
        }
        return ""
    }

    /** A native menu (not drawn by the WebView), so it works even when the page is black. */
    fun showRescueMenu(reason: String = "") {
        if (isFinishing || rescueDialog?.isShowing == true) return
        val items = arrayOf(
            "🔄  আবার চালু করুন — Restart the app",
            if (prefs.softRender) "🖥  GPU দিয়ে আঁকুন (স্বাভাবিক) — Draw with the GPU" else "🖥  GPU ছাড়া আঁকুন (কালো পর্দায়) — Draw without the GPU",
            "⚙  Android সেটিংস খুলুন — Open Android settings",
            "🚪  অ্যাপ থেকে বের হন (রিস্টার্ট পর্যন্ত) — Leave until restart",
            "✖  বন্ধ করুন — Close this menu"
        )
        rescueDialog = android.app.AlertDialog.Builder(this)
            .setTitle((if (reason.isNotBlank()) "$reason\n\n" else "") + diagnostics())
            .setItems(items) { d, which ->
                d.dismiss()
                when (which) {
                    0 -> restartApp()
                    1 -> { prefs.softRender = !prefs.softRender; restartApp() }
                    2 -> openAndroidSettings()
                    3 -> leave(false)
                }
            }
            .create()
        try { rescueDialog?.show() } catch (e: Exception) { Log.w(TAG, "rescue menu", e) }
    }

    private fun openAndroidSettings() {
        stopKiosk()
        try { startActivity(Intent(android.provider.Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: Exception) { Log.w(TAG, "settings", e) }
    }

    /** Shown instead of the page when there is no WebView at all: the reason and the same ways out, as buttons. */
    private fun showRescueScreen(msg: String) {
        val pad = (24 * resources.displayMetrics.density).toInt()
        val box = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#0D1420"))
            setPadding(pad * 2, pad * 2, pad * 2, pad * 2)
        }
        box.addView(android.widget.TextView(this).apply {
            setTextColor(Color.WHITE); textSize = 22f; text = msg + "\n\n" + diagnostics()
        })
        fun button(label: String, act: () -> Unit) = android.widget.Button(this).apply {
            text = label; isFocusable = true; setOnClickListener { act() }
            box.addView(this)
        }
        val first = button("⚙  Android সেটিংস খুলুন — Open Android settings") { openAndroidSettings() }
        button("🔄  আবার চেষ্টা করুন — Try again") { restartApp() }
        button("🚪  অ্যাপ থেকে বের হন — Leave the app") { leave(false) }
        setContentView(box)
        first.requestFocus()
    }

    // ---------------------------------------------------------------- become the TV's main screen

    /** Is this app the TV's default Home app (what the Home button and power-on open)? */
    fun isDefaultHome(): Boolean {
        val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        return packageManager.resolveActivity(home, android.content.pm.PackageManager.MATCH_DEFAULT_ONLY)
            ?.activityInfo?.packageName == packageName
    }

    /** Ask Android to make this the Home app (Android 10+ role dialog, else the Home chooser). */
    fun requestHomeRole(): Boolean {
        if (isDefaultHome()) return true
        if (Build.VERSION.SDK_INT >= 29) {
            val rm = getSystemService(android.app.role.RoleManager::class.java)
            if (rm != null && rm.isRoleAvailable(android.app.role.RoleManager.ROLE_HOME)) {
                try { startActivityForResult(rm.createRequestRoleIntent(android.app.role.RoleManager.ROLE_HOME), 41); return true } catch (e: Exception) { Log.w(TAG, "role", e) }
            }
        }
        for (i in listOf(Intent(android.provider.Settings.ACTION_HOME_SETTINGS),
                Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))) {
            try { startActivity(i); return true } catch (e: Exception) { /* try next */ }
        }
        return false
    }

    /** Open "Display over other apps" for this app, needed on Android 10+ to auto-open on boot / wake. */
    fun requestAutoStart(): Boolean {
        if (KeepAliveService.canAutoStart(this)) return true
        val tries = listOf(
            Intent(android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION, android.net.Uri.parse("package:$packageName")),
            Intent(android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION),
            Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:$packageName"))
        )
        for (i in tries) {
            try { startActivity(i); return true } catch (e: Exception) { /* this TV hides it; try the next screen */ }
        }
        return false
    }

    /** Open Accessibility settings so staff can switch on the Home-button guard. */
    fun requestHomeGuard(): Boolean {
        if (HomeGuardService.isEnabled(this)) return true
        for (i in listOf(Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS), Intent(android.provider.Settings.ACTION_SETTINGS))) {
            try { startActivity(i); return true } catch (e: Exception) { /* next */ }
        }
        return false
    }

    /** First time the app is opened: ask once to become the Home app. */
    private fun firstRunSetup() {
        if (Launcher.isDeviceOwner(this) || prefs.permanentlyDisabled) return
        val sp = getSharedPreferences("launcher", MODE_PRIVATE)
        if (sp.getBoolean("askedHome", false)) return
        sp.edit().putBoolean("askedHome", true).apply()
        if (!isDefaultHome()) main.postDelayed({ requestHomeRole() }, 1500)
    }

    /** The server's live page when configured, otherwise the copy built into the APK. */
    fun loadStartPage() {
        if (prefs.standalone) {
            try { LocalServer.start(this) } catch (e: Exception) { Log.e(TAG, "local server", e) }
        }
        val server = prefs.effectiveServer
        pageFinished = false
        usingFallback = false
        if (server.isBlank() || !prefs.standalone) {
            // Cloud server: show the built-in hotel screen at once (with the last saved guest data).
            // A sleeping server can take a minute to answer, which used to leave a black screen.
            // The page moves itself to the server's live copy as soon as the server answers.
            loadFallback()
            return
        }
        web.loadUrl("$server/tv/")
        main.postDelayed({ if (!pageFinished && !usingFallback) loadFallback() }, LOAD_TIMEOUT_MS)
    }

    private fun loadFallback() {
        if (usingFallback) return
        usingFallback = true
        Log.i(TAG, "server page unavailable, using built-in guest screen")
        web.stopLoading()
        web.loadUrl(ASSET_URL)
    }

    private inner class Client : WebViewClient() {
        override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
            pageFinished = false
            nativeVideo?.stopAll() // a new page draws its own videos
        }

        override fun onPageFinished(view: WebView, url: String) {
            pageFinished = true
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame && !request.url.toString().startsWith("file:")) main.post { loadFallback() }
        }

        // The page's renderer crashed or was killed for memory: start the app again instead of staying black,
        // but not over and over: the third time within 5 minutes, the rescue menu opens instead.
        @android.annotation.TargetApi(26)
        override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
            Log.e(TAG, "WebView renderer gone (crash=${detail.didCrash()})")
            val sp = getSharedPreferences("launcher", MODE_PRIVATE)
            val now = System.currentTimeMillis()
            val n = if (now - sp.getLong("rgAt", 0) < 5 * 60_000) sp.getInt("rgCount", 0) + 1 else 1
            // commit(), not apply(): restartApp() ends the process at once, and a lost count meant restarting forever
            sp.edit().putLong("rgAt", now).putInt("rgCount", n).commit()
            main.post { if (n >= 3) showRescueMenu("পর্দার অংশ বারবার বন্ধ হয়ে যাচ্ছে — The page keeps crashing.") else restartApp() }
            return true
        }

        override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
            if (request.isForMainFrame && response.statusCode >= 400) main.post { loadFallback() }
        }

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            // a web page or YouTube player inside the screen (an iframe) may go where it needs to
            if (!request.isForMainFrame) return false
            val url = request.url.toString()
            // Only the hotel's own pages may open inside the launcher.
            val server = prefs.effectiveServer
            val allowed = url.startsWith("file:///android_asset/") || (server.isNotBlank() && url.startsWith(server))
            if (allowed && !url.startsWith("file:")) {
                // Moving to the server's live page: if it doesn't load in time, go back to the built-in one.
                usingFallback = false
                pageFinished = false
                main.postDelayed({ if (!pageFinished && !usingFallback) loadFallback() }, LOAD_TIMEOUT_MS)
            }
            return !allowed
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (intent.getBooleanExtra("configChanged", false)) {
            if (::web.isInitialized) js("window.HotelTV && HotelTV.configChanged()")
            return
        }
        if (forwardHomeIfExited(intent)) return
        // Home pressed while YouTube/Netflix (or a menu) was open: back to the welcome screen.
        if (::web.isInitialized) js("window.HotelTV && HotelTV.home()")
    }

    override fun onResume() {
        super.onResume()
        KeepAliveService.foreground = true
        KeepAliveService.touch()
        hideSystemUi()
        if (::web.isInitialized) {
            web.onResume()
            js("window.HotelTV && HotelTV.resumed && HotelTV.resumed()")
            if (prefs.kiosk) startKioskIfAllowed()
        }
    }

    override fun onPause() {
        KeepAliveService.foreground = false
        KeepAliveService.touch()
        if (::web.isInitialized) web.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        if (::volumeGuard.isInitialized) volumeGuard.stop()
        nativeVideo?.stopAll()
        if (::web.isInitialized) web.destroy()
        super.onDestroy()
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        KeepAliveService.touch()
        // Way out that never depends on the page: Back 5 times within 3 s, or OK held for 10 s, opens the rescue menu.
        val ok = event.keyCode == KeyEvent.KEYCODE_DPAD_CENTER || event.keyCode == KeyEvent.KEYCODE_ENTER
        if (ok && event.action == KeyEvent.ACTION_DOWN) {
            if (event.repeatCount == 0) okLongShown = false
            if (!okLongShown && event.eventTime - event.downTime >= 10_000) { okLongShown = true; showRescueMenu(); return true }
        }
        if (event.keyCode == KeyEvent.KEYCODE_BACK || event.keyCode == KeyEvent.KEYCODE_ESCAPE) {
            if (event.action == KeyEvent.ACTION_UP) {
                val now = event.eventTime
                backPresses.add(now)
                backPresses.removeAll { now - it > 3000 }
                if (backPresses.size >= 5) { backPresses.clear(); showRescueMenu(); return true }
            }
            // The guest can never back out of the launcher; the page closes its own screens.
            if (event.action == KeyEvent.ACTION_UP && ::web.isInitialized) js("window.HotelTV && HotelTV.back()")
            return true
        }
        return super.dispatchKeyEvent(event)
    }

    @SuppressLint("MissingSuperCall")
    @Deprecated("Back is handled in dispatchKeyEvent")
    override fun onBackPressed() { /* never leave */ }

    fun js(code: String) = main.post { if (::web.isInitialized) web.evaluateJavascript(code, null) }

    private fun hideSystemUi() {
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = (View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_FULLSCREEN
            or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION)
    }

    /** After "অ্যাপ থেকে বের হন" the Home button goes to the stock launcher until the TV restarts. */
    private fun forwardHomeIfExited(intent: Intent?): Boolean {
        val isHome = intent?.hasCategory(Intent.CATEGORY_HOME) == true
        val exited = prefs.permanentlyDisabled || prefs.exitedOnBoot == prefs.bootId()
        if (!isHome || !exited) return false
        val other = Launcher.otherHomeIntent(this) ?: return false
        return try { startActivity(other); finish(); true } catch (e: Exception) { false }
    }

    // ---------------------------------------------------------------- kiosk

    fun startKioskIfAllowed() {
        if (!Launcher.isDeviceOwner(this)) return
        val am = getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        if (am.lockTaskModeState == ActivityManager.LOCK_TASK_MODE_NONE) {
            try { startLockTask() } catch (e: Exception) { Log.w(TAG, "startLockTask", e) }
        }
    }

    fun stopKiosk() {
        val am = getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        if (am.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE) {
            try { stopLockTask() } catch (e: Exception) { Log.w(TAG, "stopLockTask", e) }
        }
    }

    /** Leave the launcher: temporarily (until reboot) or for good. */
    fun leave(permanent: Boolean) {
        stopKiosk()
        if (permanent) {
            prefs.permanentlyDisabled = true
            Launcher.clearOwnerHome(this)
            Launcher.setHomeEnabled(this, false)
        } else {
            prefs.exitedOnBoot = prefs.bootId()
        }
        // If the TV's own launcher was turned off by setup-tv.bat, open Settings instead
        // (restore-tv.bat turns the TV's launcher back on).
        val other = Launcher.otherHomeIntent(this)
        val settings = Intent(android.provider.Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try { startActivity(other ?: settings) } catch (e: Exception) {
            try { startActivity(settings) } catch (e2: Exception) { Log.w(TAG, "leave", e2) }
        }
        finish()
    }

    fun reenable() {
        prefs.permanentlyDisabled = false
        prefs.exitedOnBoot = ""
        Launcher.setHomeEnabled(this, true)
        Launcher.applyOwnerPolicies(this, prefs)
    }

    fun restartApp() {
        val restart = Intent.makeRestartActivityTask(componentName)
        startActivity(restart)
        Runtime.getRuntime().exit(0)
    }

    val sdkInt get() = Build.VERSION.SDK_INT
}
