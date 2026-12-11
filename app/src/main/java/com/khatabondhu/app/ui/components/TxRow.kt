package com.khatabondhu.app.ui.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.CallMade
import androidx.compose.material.icons.automirrored.rounded.CallReceived
import androidx.compose.material.icons.automirrored.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Inventory2
import androidx.compose.material.icons.rounded.Payments
import androidx.compose.material.icons.rounded.ShoppingCart
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.khatabondhu.app.ui.ActivityItem
import com.khatabondhu.app.ui.TxType
import com.khatabondhu.app.ui.label
import com.khatabondhu.app.ui.theme.Money
import com.khatabondhu.app.util.Fmt

data class TxStyle(val icon: ImageVector, val fg: Color, val bg: Color)

@Composable
fun TxType.style(): TxStyle {
    val m = Money.colors
    return when (this) {
        TxType.SALE -> TxStyle(Icons.Rounded.ShoppingCart, m.paid, m.paidBg)
        TxType.EXPENSE -> TxStyle(Icons.AutoMirrored.Rounded.ReceiptLong, m.due, m.dueBg)
        TxType.DUE_GIVEN -> TxStyle(Icons.AutoMirrored.Rounded.CallMade, m.due, m.dueBg)
        TxType.COLLECTED -> TxStyle(Icons.AutoMirrored.Rounded.CallReceived, m.paid, m.paidBg)
        TxType.BOUGHT_ON_DUE -> TxStyle(Icons.Rounded.Inventory2, m.warn, m.warnBg)
        TxType.PAID_SUPPLIER -> TxStyle(Icons.Rounded.Payments, m.info, m.infoBg)
    }
}

@Composable
fun TxRow(item: ActivityItem, onClick: (() -> Unit)? = null, showDate: Boolean = true) {
    val st = item.type.style()
    Row(
        Modifier.fillMaxWidth()
            .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
            .padding(horizontal = 16.dp, vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        IconBadge(st.icon, st.fg, st.bg)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(item.title, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
            val sub = buildList {
                add(item.type.label())
                if (item.note.isNotBlank()) add(item.note)
            }.joinToString(" · ")
            Text(
                sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1, overflow = TextOverflow.Ellipsis,
            )
        }
        Spacer(Modifier.width(8.dp))
        Column(horizontalAlignment = Alignment.End) {
            Text(Fmt.money(item.amount), color = st.fg, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
            Text(
                if (showDate) Fmt.dateTime(item.date) else Fmt.time(item.date),
                style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}
