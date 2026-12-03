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
        private const val LOAD_TIMEOUT_MS = 10_000L
    }

    lateinit var prefs: Prefs
        private set
    lateinit var web: WebView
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

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        web = WebView(this).apply {
            setBackgroundColor(Color.parseColor(if (BuildConfig.BRAND == "rangs") "#EEF0F4" else "#0D1420"))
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
        }
        setContentView(web)
        web.requestFocus()

        volumeGuard = VolumeGuard(applicationContext, prefs)
        volumeGuard.start()

        Launcher.applyOwnerPolicies(this, prefs)
        KeepAliveService.start(this)
        HomeGuardService.ensureEnabled(this)
        loadStartPage()
        firstRunSetup()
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
        }

        override fun onPageFinished(view: WebView, url: String) {
            pageFinished = true
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame && !request.url.toString().startsWith("file:")) main.post { loadFallback() }
        }

        override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
            if (request.isForMainFrame && response.statusCode >= 400) main.post { loadFallback() }
        }

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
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
        if (::web.isInitialized) web.destroy()
        super.onDestroy()
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        KeepAliveService.touch()
        if (event.keyCode == KeyEvent.KEYCODE_BACK || event.keyCode == KeyEvent.KEYCODE_ESCAPE) {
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
