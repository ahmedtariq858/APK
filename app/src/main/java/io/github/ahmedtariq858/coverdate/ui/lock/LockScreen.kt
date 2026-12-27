package io.github.ahmedtariq858.coverdate.ui.lock

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.hardware.biometrics.BiometricManager.Authenticators
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.CancellationSignal
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.annotation.RequiresApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.res.colorResource
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import io.github.ahmedtariq858.coverdate.R

/** True when the phone itself has a PIN, pattern or password. App lock depends on it. */
fun phoneHasScreenLock(context: Context): Boolean =
    context.getSystemService(KeyguardManager::class.java)?.isDeviceSecure == true

@Composable
fun LockScreen(onUnlocked: () -> Unit) {
    val authenticate = rememberAuthenticator(onUnlocked)
    // Asks by itself once. After a refusal the person decides when to try again.
    var asked by rememberSaveable { mutableStateOf(false) }
    // Waits for this window to be in front, so the phone's prompt opens on top of it.
    val inFront = LocalWindowInfo.current.isWindowFocused
    LaunchedEffect(inFront) {
        if (inFront && !asked) {
            asked = true
            authenticate()
        }
    }
    Box(Modifier.fillMaxSize().safeDrawingPadding(), Alignment.Center) {
        Column(
            Modifier.verticalScroll(rememberScrollState()).padding(28.dp),
            Arrangement.spacedBy(14.dp),
            Alignment.CenterHorizontally,
        ) {
            Box(
                Modifier.size(88.dp).clip(RoundedCornerShape(20.dp)).background(colorResource(R.color.cobalt)),
                Alignment.Center,
            ) { Image(painterResource(R.drawable.ic_launcher_foreground), null, Modifier.requiredSize(132.dp)) }
            Text(
                stringResource(R.string.locked_title),
                Modifier.semantics { heading() },
                style = MaterialTheme.typography.headlineMedium,
                textAlign = TextAlign.Center,
            )
            Text(
                stringResource(R.string.locked_text),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
            Button(authenticate, Modifier.padding(top = 10.dp).heightIn(min = 48.dp)) {
                Icon(painterResource(R.drawable.ic_finger), null)
                Text(stringResource(R.string.unlock), Modifier.padding(start = 8.dp))
            }
        }
    }
}

/**
 * Asks Android to check the fingerprint, face or phone PIN. CoverDate only learns "yes" or "no".
 * Without a phone screen lock there is nothing to check, so it counts as a yes; otherwise
 * removing the phone's lock would shut the owner out of the app for good.
 */
@Composable
fun rememberAuthenticator(onSuccess: () -> Unit): () -> Unit {
    val context = LocalContext.current
    val success by rememberUpdatedState(onSuccess)
    val title = stringResource(R.string.unlock_prompt)
    val signal = remember { mutableStateOf<CancellationSignal?>(null) }
    DisposableEffect(Unit) { onDispose { signal.value?.cancel() } }
    // Before Android 11 the phone's own unlock screen is used.
    val phoneScreen = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        if (it.resultCode == Activity.RESULT_OK) success()
    }
    return remember(context) {
        {
            if (!phoneHasScreenLock(context)) {
                success()
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                signal.value?.cancel()
                signal.value = CancellationSignal().also { showPrompt(context, title, it) { success() } }
            } else {
                @Suppress("DEPRECATION")
                val intent = context.getSystemService(KeyguardManager::class.java)
                    .createConfirmDeviceCredentialIntent(title, null)
                if (intent != null) phoneScreen.launch(intent)
            }
        }
    }
}

@RequiresApi(Build.VERSION_CODES.R)
private fun showPrompt(context: Context, title: String, signal: CancellationSignal, onSuccess: () -> Unit) {
    BiometricPrompt.Builder(context)
        .setTitle(title)
        .setAllowedAuthenticators(Authenticators.BIOMETRIC_WEAK or Authenticators.DEVICE_CREDENTIAL)
        .build()
        .authenticate(
            signal,
            context.mainExecutor,
            object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) = onSuccess()
            },
        )
}
