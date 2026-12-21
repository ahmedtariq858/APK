package com.khatabondhu.mess.ui.screens

import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Calculate
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Phone
import androidx.compose.material.icons.rounded.Restaurant
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.res.painterResource
import com.khatabondhu.mess.R
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.khatabondhu.mess.container
import com.khatabondhu.mess.ui.components.AppTextField
import com.khatabondhu.mess.ui.components.BigButton
import com.khatabondhu.mess.ui.components.heroDecor
import com.khatabondhu.mess.ui.theme.Brand500
import com.khatabondhu.mess.ui.theme.Brand800
import com.khatabondhu.mess.ui.theme.Money
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** Brand mark – the same artwork as the launcher icon. */
@Composable
fun AppLogo(size: Dp = 88.dp) {
    Box(
        Modifier.size(size).shadow(12.dp, RoundedCornerShape(size * 0.28f))
            .clip(RoundedCornerShape(size * 0.28f))
            .background(Brush.linearGradient(listOf(Brand500, Brand800))),
        contentAlignment = Alignment.Center,
    ) {
        Image(
            painterResource(R.mipmap.ic_launcher_foreground), null,
            modifier = Modifier.fillMaxSize().scale(1.45f),
        )
    }
}

@Composable
fun OnboardingScreen(onDone: () -> Unit) {
    val ctx = LocalContext.current
    val c = ctx.container
    val scope = rememberCoroutineScope()
    var mess by rememberSaveable { mutableStateOf("") }
    var owner by rememberSaveable { mutableStateOf("") }
    var phone by rememberSaveable { mutableStateOf("") }
    var error by rememberSaveable { mutableStateOf(false) }

    val restore = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            try {
                val json = withContext(Dispatchers.IO) { ctx.contentResolver.openInputStream(uri)?.use { it.readBytes().decodeToString() } } ?: error("empty")
                val r = c.repo.importJson(json)
                val (n, o, p) = r.mess ?: Triple("", "", "")
                c.settings.update { it.copy(onboarded = true, messName = n, managerName = o, managerPhone = p) }
                Toast.makeText(ctx, "ব্যাকআপ থেকে ফেরত আনা হয়েছে ✔", Toast.LENGTH_LONG).show()
                onDone()
            } catch (e: Exception) {
                Toast.makeText(ctx, "ফাইলটি পড়া যায়নি", Toast.LENGTH_LONG).show()
            }
        }
    }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).imePadding()) {
        Box(
            Modifier.fillMaxWidth()
                .clip(RoundedCornerShape(bottomStart = 36.dp, bottomEnd = 36.dp))
                .background(Money.colors.heroBrush).heroDecor()
        ) {
            Column(
                Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = 24.dp, vertical = 28.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                AppLogo(92.dp)
                Spacer(Modifier.height(16.dp))
                Text("মেস বন্ধু", color = Color.White, style = MaterialTheme.typography.displaySmall)
                Text(
                    "মেসের মিল, বাজার আর খরচের হিসাব —\nমাস শেষে এক চাপে।",
                    color = Color.White.copy(alpha = 0.88f), textAlign = TextAlign.Center,
                    style = MaterialTheme.typography.bodyLarge,
                )
                Spacer(Modifier.height(20.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Feature(Icons.Rounded.Restaurant, "রোজকার মিল", Modifier.weight(1f))
                    Feature(Icons.Rounded.Calculate, "অটো মিল রেট", Modifier.weight(1f))
                    Feature(Icons.Rounded.Share, "মাস শেষে রিপোর্ট", Modifier.weight(1f))
                }
            }
        }
        Column(Modifier.padding(24.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Text("আপনার মেসের তথ্য দিন", style = MaterialTheme.typography.titleLarge)
            AppTextField(mess, { mess = it; error = false }, "মেসের নাম *", leading = Icons.Rounded.Home, isError = error, supporting = if (error) "মেসের নাম লিখুন" else null)
            AppTextField(owner, { owner = it }, "ম্যানেজারের নাম (ঐচ্ছিক)", leading = Icons.Rounded.Person)
            AppTextField(phone, { phone = it }, "ম্যানেজারের মোবাইল (ঐচ্ছিক)", leading = Icons.Rounded.Phone, keyboardType = KeyboardType.Phone, supporting = "সদস্যদের পাঠানো হিসাবে দেখাবে")
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.Lock, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(6.dp))
                Text(
                    "সব তথ্য শুধু আপনার ফোনেই থাকে। ইন্টারনেট লাগে না।",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            BigButton("শুরু করুন", {
                if (mess.isBlank()) { error = true; return@BigButton }
                c.settings.update { it.copy(onboarded = true, messName = mess.trim(), managerName = owner.trim(), managerPhone = phone.trim()) }
                onDone()
            }, Modifier.fillMaxWidth())
            TextButton(
                onClick = { restore.launch(arrayOf("application/json", "application/octet-stream", "text/plain")) },
                modifier = Modifier.fillMaxWidth().navigationBarsPadding(),
            ) { Text("আগের ব্যাকআপ আছে? ফেরত আনুন") }
        }
    }
}

@Composable
private fun Feature(icon: ImageVector, text: String, modifier: Modifier) {
    Column(
        modifier.clip(RoundedCornerShape(18.dp)).background(Color.White.copy(alpha = 0.14f)).padding(vertical = 12.dp, horizontal = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Icon(icon, null, tint = Color.White, modifier = Modifier.size(26.dp))
        Spacer(Modifier.height(6.dp))
        Text(text, color = Color.White, style = MaterialTheme.typography.labelMedium, textAlign = TextAlign.Center)
    }
}
