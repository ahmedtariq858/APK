package com.khatabondhu.app.ui.screens

import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForwardIos
import androidx.compose.material.icons.rounded.Backup
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.DeleteForever
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Numbers
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Phone
import androidx.compose.material.icons.rounded.PrivacyTip
import androidx.compose.material.icons.rounded.Restore
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material.icons.rounded.Storefront
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.khatabondhu.app.BuildConfigInfo
import com.khatabondhu.app.container
import com.khatabondhu.app.ui.components.AppCard
import com.khatabondhu.app.ui.components.AppTextField
import com.khatabondhu.app.ui.components.ConfirmDialog
import com.khatabondhu.app.ui.components.GradientHeader
import com.khatabondhu.app.ui.components.IconBadge
import com.khatabondhu.app.ui.components.PillToggle
import com.khatabondhu.app.ui.theme.Money
import com.khatabondhu.app.util.Fmt
import com.khatabondhu.app.util.Intents
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun SettingsScreen(onBack: () -> Unit) {
    val ctx = LocalContext.current
    val c = ctx.container
    val s by c.settings.state.collectAsStateWithLifecycle()
    val scope = rememberCoroutineScope()
    val m = Money.colors
    var editShop by remember { mutableStateOf(false) }
    var setPin by remember { mutableStateOf(false) }
    var confirmRestore by remember { mutableStateOf<android.net.Uri?>(null) }
    var confirmWipe by remember { mutableStateOf(false) }
    var showPrivacy by remember { mutableStateOf(false) }

    fun toast(msg: String) = Toast.makeText(ctx, msg, Toast.LENGTH_LONG).show()

    val exportLauncher = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            try {
                val json = c.repo.exportJson(c.settings.current)
                withContext(Dispatchers.IO) {
                    ctx.contentResolver.openOutputStream(uri)?.use { it.write(json.toByteArray()) }
                }
                toast("ব্যাকআপ সেভ হয়েছে ✔")
            } catch (e: Exception) {
                toast("ব্যাকআপ নেওয়া যায়নি")
            }
        }
    }
    val importLauncher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) confirmRestore = uri
    }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).navigationBarsPadding()) {
        GradientHeader(title = "সেটিংস", subtitle = s.shopName.ifBlank { null }, onBack = onBack)

        Group("দোকান") {
            SettingRow(Icons.Rounded.Storefront, "দোকানের তথ্য", listOf(s.shopName, s.ownerName).filter { it.isNotBlank() }.joinToString(" · ").ifBlank { "যোগ করুন" }, m.paid, m.paidBg) { editShop = true }
        }

        Group("নিরাপত্তা") {
            SettingRow(
                Icons.Rounded.Lock, "পিন লক", if (s.hasPin) "চালু – অ্যাপ খুলতে পিন লাগবে" else "বন্ধ", m.info, m.infoBg,
                trailing = { Switch(checked = s.hasPin, onCheckedChange = { on -> if (on) setPin = true else c.settings.setPin(null) }) },
            ) { if (!s.hasPin) setPin = true else c.settings.setPin(null) }
        }

        Group("দেখার ধরন") {
            Row(Modifier.padding(horizontal = 16.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                IconBadge(Icons.Rounded.DarkMode, m.warn, m.warnBg, size = 40.dp, iconSize = 20.dp)
                Spacer(Modifier.width(14.dp))
                Text("থিম", style = MaterialTheme.typography.titleSmall, modifier = Modifier.width(60.dp))
                PillToggle(listOf("অটো", "লাইট", "ডার্ক"), s.themeMode, { mode -> c.settings.update { it.copy(themeMode = mode) } }, Modifier.weight(1f))
            }
            HorizontalDivider(color = m.cardBorder)
            SettingRow(
                Icons.Rounded.Numbers, "বাংলা সংখ্যা", if (s.banglaDigits) "১২৩ দেখাবে" else "123 দেখাবে", m.paid, m.paidBg,
                trailing = { Switch(checked = s.banglaDigits, onCheckedChange = { v -> c.settings.update { it.copy(banglaDigits = v) }; Fmt.bangla = v }) },
            ) { val v = !s.banglaDigits; c.settings.update { it.copy(banglaDigits = v) }; Fmt.bangla = v }
        }

        Group("ব্যাকআপ") {
            Text(
                "আপনার সব হিসাব শুধু এই ফোনে থাকে। ফোন হারালে বা বদলালে যেন ডেটা না হারায়, নিয়মিত ব্যাকআপ নিয়ে Google Drive বা অন্য কোথাও রাখুন।",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
            )
            SettingRow(Icons.Rounded.Backup, "ব্যাকআপ নিন", "সব ডেটা একটি ফাইলে সেভ করুন", m.info, m.infoBg) {
                val stamp = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
                exportLauncher.launch("khatabondhu-backup-$stamp.json")
            }
            HorizontalDivider(color = m.cardBorder)
            SettingRow(Icons.Rounded.Restore, "ব্যাকআপ থেকে ফেরত আনুন", "আগের ব্যাকআপ ফাইল বেছে নিন", m.warn, m.warnBg) {
                importLauncher.launch(arrayOf("application/json", "application/octet-stream", "text/plain"))
            }
        }

        Group("অ্যাপ") {
            SettingRow(Icons.Rounded.Star, "রেটিং দিন", "ভালো লাগলে ৫ স্টার দিন ⭐", m.warn, m.warnBg) {
                Intents.openUrl(ctx, "https://play.google.com/store/apps/details?id=${ctx.packageName.removeSuffix(".debug")}")
            }
            HorizontalDivider(color = m.cardBorder)
            SettingRow(Icons.Rounded.Share, "বন্ধুদের সাথে শেয়ার করুন", "অন্য দোকানদারদেরও সাহায্য করুন", m.paid, m.paidBg) {
                Intents.share(ctx, "দোকানের বাকি, বিক্রি আর খরচের হিসাব রাখুন সহজে – খাতা বন্ধু অ্যাপ:\nhttps://play.google.com/store/apps/details?id=${ctx.packageName.removeSuffix(".debug")}")
            }
            HorizontalDivider(color = m.cardBorder)
            SettingRow(Icons.Rounded.PrivacyTip, "প্রাইভেসি পলিসি", "আপনার ডেটা কীভাবে রাখা হয়", m.info, m.infoBg) { showPrivacy = true }
            HorizontalDivider(color = m.cardBorder)
            SettingRow(Icons.Rounded.Info, "ভার্সন", Fmt.digits(BuildConfigInfo.versionName(ctx)), MaterialTheme.colorScheme.onSurfaceVariant, MaterialTheme.colorScheme.surfaceVariant, trailing = {}) {}
        }

        Group("বিপদজনক") {
            SettingRow(Icons.Rounded.DeleteForever, "সব ডেটা মুছে ফেলুন", "সব কাস্টমার, লেনদেন ও হিসাব মুছে যাবে", m.due, m.dueBg) { confirmWipe = true }
        }
        Spacer(Modifier.height(24.dp))
    }

    if (editShop) ShopDialog(s.shopName, s.ownerName, s.shopPhone, onDismiss = { editShop = false }) { n, o, p ->
        c.settings.update { it.copy(shopName = n, ownerName = o, shopPhone = p) }
        editShop = false
    }
    if (setPin) PinSetupDialog(onDismiss = { setPin = false }) { pin ->
        c.settings.setPin(pin); setPin = false; toast("পিন লক চালু হয়েছে")
    }
    confirmRestore?.let { uri ->
        ConfirmDialog(
            "ব্যাকআপ থেকে ফেরত আনবেন?", "এখনকার সব ডেটা মুছে ব্যাকআপ ফাইলের ডেটা বসানো হবে।", "ফেরত আনুন",
            onConfirm = {
                scope.launch {
                    try {
                        val json = withContext(Dispatchers.IO) {
                            ctx.contentResolver.openInputStream(uri)?.use { it.readBytes().decodeToString() }
                        } ?: error("empty")
                        val r = c.repo.importJson(json)
                        r.shop?.let { (n, o, p) ->
                            if (n.isNotBlank()) c.settings.update { it.copy(shopName = n, ownerName = o, shopPhone = p, onboarded = true) }
                        }
                        toast("ফেরত আনা হয়েছে: ${Fmt.num(r.parties)} জন, ${Fmt.num(r.entries + r.cash)}টি লেনদেন")
                    } catch (e: Exception) {
                        toast("ফাইলটি পড়া যায়নি। সঠিক ব্যাকআপ ফাইল বেছে নিন।")
                    }
                }
            },
            onDismiss = { confirmRestore = null },
        )
    }
    if (confirmWipe) ConfirmDialog(
        "সব ডেটা মুছবেন?", "সব কাস্টমার, সাপ্লায়ার, বাকি, বিক্রি ও খরচের হিসাব চিরতরে মুছে যাবে। আগে ব্যাকআপ নিয়ে রাখুন।", "সব মুছুন",
        onConfirm = { scope.launch { c.repo.deleteAll(); toast("সব ডেটা মুছে ফেলা হয়েছে") } },
        onDismiss = { confirmWipe = false },
    )
    if (showPrivacy) AlertDialog(
        onDismissRequest = { showPrivacy = false },
        title = { Text("প্রাইভেসি পলিসি") },
        text = {
            Column(Modifier.heightIn(max = 420.dp).verticalScroll(rememberScrollState())) {
                Text(PRIVACY_TEXT, style = MaterialTheme.typography.bodyMedium)
            }
        },
        confirmButton = { TextButton(onClick = { showPrivacy = false }) { Text("ঠিক আছে") } },
        shape = RoundedCornerShape(24.dp),
    )
}

const val PRIVACY_TEXT = """খাতা বন্ধু আপনার গোপনীয়তাকে সম্মান করে।

• আপনি যে তথ্য লেখেন (দোকানের নাম, কাস্টমার/সাপ্লায়ারের নাম, মোবাইল নম্বর, লেনদেন) তা শুধুমাত্র আপনার ফোনেই সংরক্ষিত থাকে।
• আমরা কোনো সার্ভারে আপনার তথ্য পাঠাই না, সংগ্রহ করি না বা কারো সাথে শেয়ার করি না।
• অ্যাপে কোনো বিজ্ঞাপন বা ট্র্যাকিং নেই এবং ইন্টারনেট পারমিশন নেই।
• কন্টাক্ট থেকে নম্বর নিলে শুধু আপনার বেছে নেওয়া নম্বরটিই পড়া হয়; পুরো কন্টাক্ট লিস্ট পড়া হয় না।
• কল, এসএমএস বা হোয়াটসঅ্যাপ বাটন শুধু আপনার ফোনের সংশ্লিষ্ট অ্যাপ খুলে দেয়; আপনি নিজে পাঠালে তবেই মেসেজ যায়।
• ব্যাকআপ ফাইল আপনি যেখানে সেভ করবেন সেখানেই থাকে।
• Android-এর স্বয়ংক্রিয় ব্যাকআপ চালু থাকলে, Google আপনার অ্যাকাউন্টে অ্যাপের ডেটার কপি রাখতে পারে (এটি Google-এর নীতিমালা অনুযায়ী)।
• অ্যাপ আনইনস্টল করলে বা "সব ডেটা মুছে ফেলুন" চাপলে সব তথ্য মুছে যায়।"""

@Composable
private fun Group(title: String, content: @Composable () -> Unit) {
    Text(
        title, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary,
        modifier = Modifier.padding(start = 24.dp, top = 18.dp, bottom = 8.dp),
    )
    AppCard(Modifier.padding(horizontal = 16.dp).fillMaxWidth(), padding = PaddingValues(vertical = 4.dp)) { content() }
}

@Composable
private fun SettingRow(
    icon: ImageVector, title: String, subtitle: String, fg: Color, bg: Color,
    trailing: (@Composable () -> Unit)? = null, onClick: () -> Unit,
) {
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        IconBadge(icon, fg, bg, size = 40.dp, iconSize = 20.dp)
        Spacer(Modifier.width(14.dp))
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleSmall)
            Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        if (trailing != null) trailing()
        else Icon(Icons.AutoMirrored.Rounded.ArrowForwardIos, null, Modifier.padding(start = 8.dp).width(14.dp), tint = MaterialTheme.colorScheme.outline)
    }
}

@Composable
private fun ShopDialog(name0: String, owner0: String, phone0: String, onDismiss: () -> Unit, onSave: (String, String, String) -> Unit) {
    var name by remember { mutableStateOf(name0) }
    var owner by remember { mutableStateOf(owner0) }
    var phone by remember { mutableStateOf(phone0) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("দোকানের তথ্য") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                AppTextField(name, { name = it }, "দোকানের নাম", leading = Icons.Rounded.Storefront)
                AppTextField(owner, { owner = it }, "মালিকের নাম", leading = Icons.Rounded.Person)
                AppTextField(phone, { phone = it }, "দোকানের মোবাইল", leading = Icons.Rounded.Phone, keyboardType = KeyboardType.Phone)
            }
        },
        confirmButton = { TextButton(onClick = { onSave(name.trim(), owner.trim(), phone.trim()) }) { Text("সেভ করুন") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("বাতিল") } },
        shape = RoundedCornerShape(24.dp),
    )
}

@Composable
private fun PinSetupDialog(onDismiss: () -> Unit, onSet: (String) -> Unit) {
    var pin by remember { mutableStateOf("") }
    var again by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("৪ সংখ্যার পিন দিন") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("অ্যাপ খুলতে এই পিন লাগবে। পিন ভুলে গেলে ডেটা ফেরত পাওয়া যাবে না, তাই মনে রাখুন ও ব্যাকআপ রাখুন।", style = MaterialTheme.typography.bodySmall)
                listOf("পিন" to pin, "আবার পিন দিন" to again).forEachIndexed { i, (label, v) ->
                    OutlinedTextField(
                        value = v,
                        onValueChange = { nv -> val f = nv.filter { it.isDigit() }.take(4); if (i == 0) pin = f else again = f; error = null },
                        label = { Text(label) }, singleLine = true,
                        visualTransformation = PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                        shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth(),
                    )
                }
                error?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
            }
        },
        confirmButton = {
            TextButton(onClick = {
                when {
                    pin.length != 4 -> error = "৪ সংখ্যার পিন দিন"
                    pin != again -> error = "দুটি পিন মেলেনি"
                    else -> onSet(pin)
                }
            }) { Text("চালু করুন") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("বাতিল") } },
        shape = RoundedCornerShape(24.dp),
    )
}
