package com.guesttally.app.ui

import androidx.activity.compose.LocalActivity
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.guesttally.app.R
import com.guesttally.app.pro.ProStatus
import com.guesttally.app.pro.ProStore
import com.guesttally.app.ui.components.Muted
import com.guesttally.app.ui.components.PlainScreen
import com.guesttally.app.ui.components.WideButton
import com.guesttally.app.ui.components.alponaCorner
import com.guesttally.app.ui.theme.extraColors

@Composable
fun ProScreen(pro: Boolean, store: ProStore, onBack: () -> Unit, snackbar: @Composable () -> Unit) {
    val state by store.state.collectAsStateWithLifecycle()
    val activity = LocalActivity.current
    LaunchedEffect(store) { store.open() }
    PlainScreen(
        stringResource(R.string.pro), onBack, snackbar = snackbar,
        bottom = if (pro) null else ({
            val status = when (state.status) {
                ProStatus.PENDING -> R.string.pro_pending
                ProStatus.UNAVAILABLE -> R.string.pro_unavailable
                else -> null
            }
            if (status != null) Muted(stringResource(status), Modifier.fillMaxWidth().padding(bottom = 10.dp))
            when (state.status) {
                ProStatus.UNAVAILABLE -> WideButton(stringResource(R.string.try_again)) { store.open() }
                ProStatus.PENDING -> Unit
                else -> WideButton(
                    state.price?.let { stringResource(R.string.pro_buy_price, it) } ?: stringResource(R.string.pro_buy), state.status == ProStatus.READY,
                ) { activity?.let(store::buy) }
            }
            TextButton({ store.restore() }, Modifier.heightIn(min = 48.dp)) { Text(stringResource(R.string.pro_restore)) }
        }),
    ) {
        Surface(Modifier.fillMaxWidth(), RoundedCornerShape(26.dp), extraColors.hero, Color.White) {
            Box(Modifier.heightIn(min = 150.dp), contentAlignment = Alignment.BottomStart) {
                Box(Modifier.matchParentSize().clip(RoundedCornerShape(26.dp)).alponaCorner(Color.White.copy(alpha = .62f)))
                Text(
                    stringResource(if (pro) R.string.pro_yours else R.string.pro_title),
                    Modifier.padding(20.dp, 18.dp).widthIn(max = 170.dp * LocalDensity.current.fontScale.coerceAtLeast(1f)),
                    style = MaterialTheme.typography.headlineMedium,
                )
            }
        }
        Benefit(stringResource(R.string.pro_events), stringResource(R.string.pro_events_free))
        Benefit(stringResource(R.string.pro_pdf), null)
        Benefit(stringResource(R.string.pro_csv), null)
        Muted(stringResource(R.string.pro_free_stays), Modifier.padding(top = 14.dp))
    }
}

@Composable
private fun Benefit(text: String, note: String?) {
    Row(Modifier.fillMaxWidth().heightIn(min = 60.dp).padding(vertical = 10.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
        Icon(painterResource(R.drawable.ic_check), null, tint = MaterialTheme.colorScheme.primary)
        Column {
            Text(text, style = MaterialTheme.typography.titleMedium)
            if (note != null) Muted(note)
        }
    }
    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
}
