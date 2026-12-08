package com.atithitv.setup

import android.app.Activity
import android.app.AlertDialog
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.RadioButton
import android.widget.RadioGroup
import android.widget.ScrollView
import android.widget.TextView
import com.atithitv.setup.adb.AdbClient
import com.atithitv.setup.adb.AdbKey
import com.atithitv.setup.adb.Pairing
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/** One screen: find TVs on the Wi-Fi, pair (first time), set up, and a log of what happened. */
class MainActivity : Activity() {
    private val ui = Handler(Looper.getMainLooper())
    private val worker = Executors.newSingleThreadExecutor()
    private val prefs by lazy { getSharedPreferences("setup", Context.MODE_PRIVATE) }
    private val key by lazy { AdbKey.loadOrCreate(File(filesDir, "adb")) }
    private val myName get() = "tv-setup@" + (Build.MODEL ?: "phone").replace(' ', '-')

    private lateinit var found: LinearLayout
    private lateinit var pairAddr: EditText
    private lateinit var pairCode: EditText
    private lateinit var tvAddr: EditText
    private lateinit var appGroup: RadioGroup
    private lateinit var modeGroup: RadioGroup
    private lateinit var token: EditText
    private lateinit var room: EditText
    private lateinit var reboot: CheckBox
    private lateinit var removeApp: CheckBox
    private lateinit var tokenBox: LinearLayout
    private lateinit var startBtn: Button
    private lateinit var logView: TextView
    private lateinit var scroll: ScrollView
    private var busy = false

    private val blue = Color.rgb(11, 92, 171)
    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        scroll = ScrollView(this).apply { setBackgroundColor(Color.rgb(243, 244, 246)) }
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(14), dp(14), dp(14), dp(24)) }
        scroll.addView(root)
        setContentView(scroll)

        root.addView(TextView(this).apply {
            text = "TV Setup"; textSize = 24f; setTypeface(typeface, Typeface.BOLD); setTextColor(blue)
        })
        root.addView(TextView(this).apply {
            text = "ফোন থেকে হোটেল / শোরুমের টিভি সেটআপ। ফোন আর টিভি একই Wi-Fi-তে থাকতে হবে। টিভিতে: Developer options → Wireless debugging চালু।"
            textSize = 13f; setTextColor(Color.DKGRAY); setPadding(0, dp(4), 0, dp(10))
        })

        // ---- find
        val findCard = card(root, "১. টিভি খুঁজুন")
        findCard.addView(button("Wi-Fi-তে টিভি খুঁজুন") { discover() })
        found = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        findCard.addView(found)

        // ---- pair
        val pairCard = card(root, "২. পেয়ার (প্রতিটা টিভিতে প্রথমবার)")
        pairCard.addView(hint("টিভিতে Wireless debugging → “Pair device with pairing code” খুলুন। সেখানে দেখানো IP:port আর ৬ অঙ্কের কোড দিন।"))
        pairAddr = field(pairCard, "পেয়ারিং IP:port (যেমন 192.168.1.107:37215)", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI)
        pairCode = field(pairCard, "৬ অঙ্কের কোড", InputType.TYPE_CLASS_NUMBER)
        pairCard.addView(button("পেয়ার করুন") { pair() })

        // ---- setup
        val setupCard = card(root, "৩. সেটআপ")
        setupCard.addView(hint("Wireless debugging-এর মূল পাতার IP:port দিন (পেয়ারিং-এর port নয়)। পুরোনো টিভিতে (ADB over network) শুধু IP দিলেই হবে, port 5555 ধরা হবে।"))
        tvAddr = field(setupCard, "টিভির IP:port (যেমন 192.168.1.107:41043)", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI)
        setupCard.addView(label("কোন অ্যাপ"))
        appGroup = radios(setupCard, listOf("Atithi TV", "Rangs Hotel TV"))
        setupCard.addView(label("কী করবেন"))
        modeGroup = radios(setupCard, listOf("হোটেল রুমের টিভি", "শোরুম ডেমো টিভি", "আগের মতো ফেরান (restore)"))
        tokenBox = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        setupCard.addView(tokenBox)
        token = field(tokenBox, "৬ অঙ্কের টিভি টোকেন (সুপার অ্যাডমিন দেন) — খালি রাখলে টিভিতে পরে দেবেন", InputType.TYPE_CLASS_NUMBER)
        room = field(tokenBox, "রুম / স্ক্রিন নম্বর (যেমন 101)", InputType.TYPE_CLASS_TEXT)
        removeApp = CheckBox(this).apply { text = "হোটেল অ্যাপও মুছে ফেলুন"; visibility = View.GONE }
        setupCard.addView(removeApp)
        reboot = CheckBox(this).apply { text = "শেষে টিভি রিস্টার্ট করুন"; isChecked = true }
        setupCard.addView(reboot)
        modeGroup.setOnCheckedChangeListener { _, _ ->
            val restore = modeGroup.indexOfChild(findViewById(modeGroup.checkedRadioButtonId)) == 2
            tokenBox.visibility = if (restore) View.GONE else View.VISIBLE
            removeApp.visibility = if (restore) View.VISIBLE else View.GONE
        }
        startBtn = button("শুরু করুন") { start() }
        setupCard.addView(startBtn)

        // ---- log
        val logCard = card(root, "কী হচ্ছে")
        logView = TextView(this).apply { textSize = 13f; typeface = Typeface.MONOSPACE; setTextIsSelectable(true); text = "—" }
        logCard.addView(logView)

        // last values
        pairAddr.setText(prefs.getString("pairAddr", ""))
        tvAddr.setText(prefs.getString("tvAddr", ""))
        (appGroup.getChildAt(prefs.getInt("app", 0)) as RadioButton).isChecked = true
        (modeGroup.getChildAt(prefs.getInt("mode", 0)) as RadioButton).isChecked = true
    }

    // ------------------------------------------------------------------ small view helpers
    private fun card(parent: LinearLayout, title: String): LinearLayout {
        val c = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; setPadding(dp(14), dp(12), dp(14), dp(12))
            background = GradientDrawable().apply { setColor(Color.WHITE); cornerRadius = dp(12).toFloat() }
        }
        c.addView(TextView(this).apply { text = title; textSize = 17f; setTypeface(typeface, Typeface.BOLD); setTextColor(Color.rgb(29, 35, 48)) })
        parent.addView(c, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(12) })
        return c
    }
    private fun hint(t: String) = TextView(this).apply { text = t; textSize = 13f; setTextColor(Color.GRAY); setPadding(0, dp(4), 0, dp(6)) }
    private fun label(t: String) = TextView(this).apply { text = t; textSize = 13f; setTextColor(Color.DKGRAY); setPadding(0, dp(8), 0, 0) }
    private fun field(parent: LinearLayout, h: String, type: Int) = EditText(this).apply { hint = h; inputType = type; textSize = 15f }.also { parent.addView(it) }
    private fun radios(parent: LinearLayout, items: List<String>) = RadioGroup(this).apply {
        orientation = RadioGroup.VERTICAL
        items.forEach { t -> addView(RadioButton(this@MainActivity).apply { text = t; id = View.generateViewId() }) }
    }.also { parent.addView(it) }
    private fun button(t: String, onClick: () -> Unit) = Button(this).apply {
        text = t; isAllCaps = false; setTextColor(Color.WHITE); textSize = 15f
        background = GradientDrawable().apply { setColor(blue); cornerRadius = dp(10).toFloat() }
        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48)).apply { topMargin = dp(8) }
        setOnClickListener { onClick() }
    }

    private fun log(line: String) {
        ui.post {
            logView.text = if (logView.text == "—") line else logView.text.toString() + "\n" + line
            scroll.post { scroll.fullScroll(View.FOCUS_DOWN) }
        }
    }
    private fun clearLog() { ui.post { logView.text = "—" } }

    private fun parseAddr(s: String, defPort: Int): Pair<String, Int>? {
        val t = s.trim()
        if (t.isEmpty()) return null
        val host = t.substringBeforeLast(':', t)
        val port = if (t.contains(':')) t.substringAfterLast(':').toIntOrNull() ?: return null else defPort
        return host to port
    }

    private fun run(task: String, body: () -> Unit) {
        if (busy) return
        busy = true
        startBtn.isEnabled = false
        worker.execute {
            try { body() } catch (e: Exception) {
                log("[X] $task হয়নি: ${e.message ?: e.javaClass.simpleName}")
            } finally { ui.post { busy = false; startBtn.isEnabled = true } }
        }
    }

    // ------------------------------------------------------------------ actions
    private fun pair() {
        val a = parseAddr(pairAddr.text.toString(), 0) ?: return log("[X] পেয়ারিং IP:port দিন")
        val code = pairCode.text.toString().trim()
        if (code.length != 6) return log("[X] ৬ অঙ্কের কোড দিন")
        prefs.edit().putString("pairAddr", pairAddr.text.toString().trim()).apply()
        clearLog()
        run("পেয়ার") {
            log("[..] ${a.first}:${a.second}-এ পেয়ার করছি")
            Pairing.pair(a.first, a.second, code, key, myName)
            log("[OK] পেয়ার হয়েছে। এবার ৩ নম্বরে টিভির মূল IP:port দিয়ে “শুরু করুন” চাপুন।")
            ui.post { if (tvAddr.text.isEmpty()) tvAddr.setText(a.first + ":") }
        }
    }

    private fun start() {
        val a = parseAddr(tvAddr.text.toString(), 5555) ?: return log("[X] টিভির IP:port দিন")
        val app = if (appGroup.indexOfChild(findViewById(appGroup.checkedRadioButtonId)) == 1) TvSetup.App.RANGS else TvSetup.App.ATITHI
        val mode = modeGroup.indexOfChild(findViewById(modeGroup.checkedRadioButtonId))
        val tok = token.text.toString().trim(); val rm = room.text.toString().trim(); val rb = reboot.isChecked; val rmApp = removeApp.isChecked
        prefs.edit().putString("tvAddr", tvAddr.text.toString().trim()).putInt("app", if (app == TvSetup.App.RANGS) 1 else 0).putInt("mode", mode).apply()
        clearLog()
        run("সেটআপ") {
            log("[..] ${a.first}:${a.second}-এ যুক্ত হচ্ছি")
            AdbClient.connect(a.first, a.second, key, myName, onAuthPrompt = {
                log("[!] টিভির পর্দায় “Allow debugging?” এসেছে — রিমোটে “Always allow” টিক দিয়ে Allow চাপুন")
            }).use { c ->
                log("[OK] যুক্ত হয়েছে: ${c.prop("ro.product.model").ifEmpty { "টিভি" }}${if (c.tls) " (wireless debugging)" else ""}")
                val setup = TvSetup(c, ::log, savedApps)
                when (mode) {
                    2 -> setup.restore(a.first, rmApp)
                    else -> {
                        val apk = downloadApk(app)
                        if (mode == 1) setup.showroom(app, apk, tok, rm) else setup.hotel(a.first, app, apk, tok, rm)
                        ui.post { token.setText(""); room.setText(nextRoom(rm)) }
                    }
                }
                if (rb || mode == 2) { log("[..] টিভি রিস্টার্ট হচ্ছে"); setup.reboot() }
                log("[OK] শেষ ✔")
            }
        }
    }

    /** "101" → "102", so the next TV needs one edit less. */
    private fun nextRoom(r: String) = r.toIntOrNull()?.let { (it + 1).toString() } ?: ""

    private val savedApps = object : TvSetup.SavedApps {
        override fun get(tv: String) = prefs.getString("off:$tv", "")!!.split(',').filter { it.isNotBlank() }
        override fun set(tv: String, apps: List<String>) { prefs.edit().putString("off:$tv", apps.joinToString(",")).apply() }
    }

    /** The latest APK of the app from the server; the last downloaded copy if the internet is down. */
    private fun downloadApk(app: TvSetup.App): ByteArray? {
        val file = File(filesDir, app.apkName)
        val url = BuildConfig.DEFAULT_SERVER.trimEnd('/') + "/apk/" + app.apkName
        log("[..] সর্বশেষ ${app.label} APK নামাচ্ছি")
        return try {
            val conn = URL(url).openConnection() as HttpURLConnection
            conn.connectTimeout = 15_000; conn.readTimeout = 60_000
            if (conn.responseCode != 200) throw IllegalStateException("HTTP ${conn.responseCode}")
            val bytes = conn.inputStream.use { it.readBytes() }
            file.writeBytes(bytes)
            log("[OK] APK নামানো হলো (${bytes.size / 1024} KB)")
            bytes
        } catch (e: Exception) {
            if (file.exists()) { log("[i] নামানো গেল না (${e.message}) — আগে নামানো APK দিয়ে চলছি"); file.readBytes() }
            else { log("[i] APK পাওয়া গেল না (${e.message})"); null }
        }
    }

    // ------------------------------------------------------------------ discovery (mDNS)
    private var nsd: NsdManager? = null
    private val listeners = mutableListOf<NsdManager.DiscoveryListener>()
    private var multicast: WifiManager.MulticastLock? = null
    private val resolveQueue = ArrayDeque<NsdServiceInfo>()
    private var resolving = false

    private fun discover() {
        stopDiscovery()
        found.removeAllViews()
        found.addView(hint("খুঁজছি… (১০ সেকেন্ড)"))
        val wifi = applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
        multicast = wifi.createMulticastLock("tvsetup").apply { setReferenceCounted(false); acquire() }
        val m = getSystemService(Context.NSD_SERVICE) as NsdManager
        nsd = m
        for (type in listOf("_adb-tls-pairing._tcp", "_adb-tls-connect._tcp", "_adb._tcp")) {
            val l = object : NsdManager.DiscoveryListener {
                override fun onDiscoveryStarted(t: String) {}
                override fun onDiscoveryStopped(t: String) {}
                override fun onStartDiscoveryFailed(t: String, e: Int) {}
                override fun onStopDiscoveryFailed(t: String, e: Int) {}
                override fun onServiceLost(s: NsdServiceInfo) {}
                override fun onServiceFound(s: NsdServiceInfo) { ui.post { resolveQueue.add(s); resolveNext() } }
            }
            listeners += l
            try { m.discoverServices(type, NsdManager.PROTOCOL_DNS_SD, l) } catch (e: Exception) { /* not on this phone */ }
        }
        ui.postDelayed({ stopDiscovery(); if (found.childCount == 1) (found.getChildAt(0) as TextView).text = "কোনো টিভি পাওয়া যায়নি। টিভিতে Wireless debugging চালু আছে কিনা দেখুন, বা IP:port হাতে লিখুন।" }, 10_000)
    }

    private fun resolveNext() {
        if (resolving) return
        val s = resolveQueue.removeFirstOrNull() ?: return
        resolving = true
        nsd?.resolveService(s, object : NsdManager.ResolveListener {
            override fun onResolveFailed(info: NsdServiceInfo, e: Int) { ui.post { resolving = false; resolveNext() } }
            override fun onServiceResolved(info: NsdServiceInfo) {
                @Suppress("DEPRECATION") val host = info.host?.hostAddress ?: ""
                ui.post {
                    resolving = false
                    if (host.isNotEmpty() && !host.contains(':')) showFound(info.serviceType, host, info.port)
                    resolveNext()
                }
            }
        }) ?: run { resolving = false }
    }

    private fun showFound(type: String, host: String, port: Int) {
        if (found.childCount == 1 && found.getChildAt(0) is TextView && found.getChildAt(0) !is Button) found.removeAllViews()
        val pairing = type.contains("pairing")
        val label = (if (pairing) "পেয়ারিং: " else "টিভি: ") + "$host:$port"
        for (i in 0 until found.childCount) if ((found.getChildAt(i) as? Button)?.text == label) return
        found.addView(Button(this).apply {
            text = label; isAllCaps = false; gravity = Gravity.START or Gravity.CENTER_VERTICAL
            setOnClickListener {
                if (pairing) { pairAddr.setText("$host:$port"); pairCode.requestFocus() } else tvAddr.setText("$host:$port")
            }
        })
    }

    private fun stopDiscovery() {
        nsd?.let { m -> listeners.forEach { try { m.stopServiceDiscovery(it) } catch (e: Exception) { /* already stopped */ } } }
        listeners.clear()
        multicast?.release(); multicast = null
    }

    override fun onDestroy() { stopDiscovery(); worker.shutdownNow(); super.onDestroy() }

    @Suppress("unused") private fun confirm(msg: String, yes: () -> Unit) =
        AlertDialog.Builder(this).setMessage(msg).setPositiveButton("হ্যাঁ") { _, _ -> yes() }.setNegativeButton("না", null).show()
}
