package com.khatabondhu.app.ui.screens

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Backspace
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import com.khatabondhu.app.container
import com.khatabondhu.app.ui.components.heroDecor
import com.khatabondhu.app.ui.theme.Money
import com.khatabondhu.app.util.Fmt

@Composable
fun LockScreen(onUnlocked: () -> Unit) {
    val c = LocalContext.current.container
    var pin by remember { mutableStateOf("") }
    var wrong by remember { mutableIntStateOf(0) }
    var forgot by remember { mutableStateOf(false) }
    val shake = remember { Animatable(0f) }

    LaunchedEffect(pin) {
        if (pin.length == 4) {
            if (c.settings.checkPin(pin)) onUnlocked()
            else {
                wrong++
                for (x in listOf(24f, -24f, 16f, -16f, 0f)) shake.animateTo(x, spring(stiffness = 4000f))
                pin = ""
            }
        }
    }

    Box(
        Modifier.fillMaxSize()
            // swallow touches so nothing behind the lock screen can be tapped
            .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) {}
            .background(Money.colors.heroBrush).heroDecor()
    ) {
        Column(
            Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding().padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Spacer(Modifier.height(20.dp))
            AppLogo(72.dp)
            Spacer(Modifier.height(16.dp))
            Text(c.settings.current.shopName.ifBlank { "খাতা বন্ধু" }, color = Color.White, style = MaterialTheme.typography.headlineSmall)
            Text(
                if (wrong > 0) "ভুল পিন, আবার চেষ্টা করুন" else "পিন দিয়ে খুলুন",
                color = if (wrong > 0) Color(0xFFFFC2CC) else Color.White.copy(alpha = 0.85f),
                style = MaterialTheme.typography.bodyLarge,
            )
            Spacer(Modifier.height(24.dp))
            Row(Modifier.offset { IntOffset(shake.value.toInt(), 0) }, horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                repeat(4) { i ->
                    Box(
                        Modifier.size(18.dp).clip(CircleShape)
                            .background(if (i < pin.length) Color.White else Color.White.copy(alpha = 0.25f))
                    )
                }
            }
            Spacer(Modifier.weight(1f))
            val keys = listOf("1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫")
            keys.chunked(3).forEach { row ->
                Row(horizontalArrangement = Arrangement.spacedBy(28.dp), modifier = Modifier.padding(vertical = 6.dp)) {
                    row.forEach { k ->
                        Box(
                            Modifier.size(68.dp).clip(CircleShape)
                                .background(if (k.isEmpty()) Color.Transparent else Color.White.copy(alpha = 0.13f))
                                .clickable(enabled = k.isNotEmpty()) {
                                    when (k) {
                                        "⌫" -> pin = pin.dropLast(1)
                                        else -> if (pin.length < 4) pin += k
                                    }
                                },
                            contentAlignment = Alignment.Center,
                        ) {
                            if (k == "⌫") Icon(Icons.AutoMirrored.Rounded.Backspace, "মুছুন", tint = Color.White)
                            else Text(Fmt.digits(k), color = Color.White, style = MaterialTheme.typography.headlineMedium)
                        }
                    }
                }
            }
            TextButton(onClick = { forgot = true }) { Text("পিন ভুলে গেছেন?", color = Color.White) }
        }
    }

    if (forgot) AlertDialog(
        onDismissRequest = { forgot = false },
        title = { Text("পিন ভুলে গেছেন?") },
        text = {
            Text(
                "নিরাপত্তার জন্য পিন ছাড়া অ্যাপ খোলা যায় না। পিন মনে না পড়লে ফোনের Settings > Apps > খাতা বন্ধু > Storage থেকে \"Clear data\" করে নতুন করে শুরু করতে হবে (এতে সব ডেটা মুছে যাবে)। ব্যাকআপ ফাইল থাকলে সেখান থেকে ডেটা ফেরত আনতে পারবেন।",
                textAlign = TextAlign.Start,
            )
        },
        confirmButton = { TextButton(onClick = { forgot = false }) { Text("বুঝেছি") } },
    )
}
