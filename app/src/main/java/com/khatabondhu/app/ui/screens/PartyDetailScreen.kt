package com.khatabondhu.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Chat
import androidx.compose.material.icons.automirrored.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Call
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Sms
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.khatabondhu.app.container
import com.khatabondhu.app.data.EntryKind
import com.khatabondhu.app.data.PartyType
import com.khatabondhu.app.ui.LedgerRow
import com.khatabondhu.app.ui.PartyDetailViewModel
import com.khatabondhu.app.ui.appViewModel
import com.khatabondhu.app.ui.components.AppCard
import com.khatabondhu.app.ui.components.BigButton
import com.khatabondhu.app.ui.components.ConfirmDialog
import com.khatabondhu.app.ui.components.EmptyState
import com.khatabondhu.app.ui.components.GradientHeader
import com.khatabondhu.app.ui.components.HeaderAction
import com.khatabondhu.app.ui.theme.Money
import com.khatabondhu.app.util.Fmt
import com.khatabondhu.app.util.Intents
import kotlinx.coroutines.launch

@Composable
fun PartyDetailScreen(
    partyId: Long,
    onBack: () -> Unit,
    onEditParty: () -> Unit,
    onAddEntry: (kind: Int) -> Unit,
    onEditEntry: (entryId: Long, kind: Int) -> Unit,
) {
    val vm = appViewModel("party$partyId") { PartyDetailViewModel(it.repo, partyId) }
    val s by vm.state.collectAsStateWithLifecycle()
    val ctx = LocalContext.current
    val container = ctx.container
    val settings by container.settings.state.collectAsStateWithLifecycle()
    val scope = rememberCoroutineScope()
    val m = Money.colors
    var menu by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }

    val pw = s.party
    // Party was deleted (or doesn't exist) → leave the screen.
    LaunchedEffect(s.loaded, pw) { if (s.loaded && pw == null) onBack() }
    if (pw == null) { Box(Modifier.fillMaxSize()); return }
    val party = pw.party
    val isCustomer = party.type == PartyType.CUSTOMER
    val lbl = balanceLabel(party.type, pw.balance)
    val dueLabel = if (isCustomer) "বাকি দিলাম" else "বাকিতে কিনলাম"
    val payLabel = if (isCustomer) "জমা পেলাম" else "টাকা দিলাম"
    val dueColor = if (isCustomer) m.due else m.warn
    val payColor = if (isCustomer) m.paid else m.info

    fun reminder() = Intents.reminderText(party.name, Fmt.money(pw.balance), settings.shopName, settings.shopPhone)
    fun statement(): String = buildString {
        append("হিসাব বিবরণী – ${party.name}\n")
        if (settings.shopName.isNotBlank()) append("${settings.shopName}\n")
        append("তারিখ: ${Fmt.date(System.currentTimeMillis())}\n\n")
        s.rows.take(15).forEach { r ->
            val e = r.entry
            append("${Fmt.dateShort(e.date)} | ${if (e.kind == EntryKind.DUE) dueLabel else payLabel} ${Fmt.money(e.amount)}")
            if (e.note.isNotBlank()) append(" (${e.note})")
            append("\n")
        }
        if (s.rows.size > 15) append("… আরও ${Fmt.num(s.rows.size - 15)}টি লেনদেন\n")
        append("\nবর্তমান অবস্থা: ${lbl.text} ${Fmt.money(pw.balance)}")
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            Surface(color = MaterialTheme.colorScheme.surfaceContainerLowest, shadowElevation = 10.dp) {
                Row(
                    Modifier.navigationBarsPadding().padding(horizontal = 16.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    BigButton(dueLabel, { onAddEntry(EntryKind.DUE) }, Modifier.weight(1f), color = dueColor, icon = Icons.Rounded.Remove)
                    BigButton(payLabel, { onAddEntry(EntryKind.PAYMENT) }, Modifier.weight(1f), color = payColor, icon = Icons.Rounded.Add)
                }
            }
        },
    ) { pad ->
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = pad.calculateBottomPadding() + 16.dp)) {
            item {
                GradientHeader(
                    title = party.name,
                    subtitle = (if (isCustomer) "কাস্টমার" else "সাপ্লায়ার") + (if (party.phone.isNotBlank()) " · " + Fmt.digits(party.phone) else ""),
                    onBack = onBack,
                    actions = {
                        HeaderAction(Icons.Rounded.Edit, "এডিট", onEditParty)
                        Box {
                            HeaderAction(Icons.Rounded.MoreVert, "আরও") { menu = true }
                            DropdownMenu(menu, { menu = false }) {
                                DropdownMenuItem(
                                    text = { Text("হিসাব শেয়ার করুন") }, leadingIcon = { Icon(Icons.Rounded.Share, null) },
                                    onClick = { menu = false; Intents.share(ctx, statement()) },
                                )
                                DropdownMenuItem(
                                    text = { Text("মুছে ফেলুন", color = m.due) }, leadingIcon = { Icon(Icons.Rounded.Delete, null, tint = m.due) },
                                    onClick = { menu = false; confirmDelete = true },
                                )
                            }
                        }
                    },
                ) {
                    Spacer(Modifier.height(8.dp))
                    Surface(shape = RoundedCornerShape(20.dp), color = MaterialTheme.colorScheme.surfaceContainerLowest) {
                        Column(Modifier.fillMaxWidth().padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                            Text(lbl.text, color = lbl.color, style = MaterialTheme.typography.labelLarge)
                            Text(Fmt.money(pw.balance), color = lbl.color, style = MaterialTheme.typography.headlineLarge)
                            Spacer(Modifier.height(10.dp))
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                                val canContact = party.phone.isNotBlank()
                                ContactAction(Icons.Rounded.Call, "কল", m.info, enabled = canContact) { Intents.call(ctx, party.phone) }
                                ContactAction(Icons.Rounded.Sms, "তাগাদা", m.paid, enabled = canContact && pw.balance > 0) { Intents.sms(ctx, party.phone, reminder()) }
                                ContactAction(Icons.AutoMirrored.Rounded.Chat, "হোয়াটসঅ্যাপ", Color(0xFF16A34A), enabled = canContact) {
                                    Intents.whatsapp(ctx, party.phone, if (pw.balance > 0) reminder() else "")
                                }
                                ContactAction(Icons.Rounded.Share, "শেয়ার", m.warn) { Intents.share(ctx, statement()) }
                            }
                        }
                    }
                }
            }

            item {
                Row(Modifier.padding(16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    MiniTotal(if (isCustomer) "মোট বাকি দিয়েছি" else "মোট বাকিতে কিনেছি", s.totalDue, dueColor, Modifier.weight(1f))
                    MiniTotal(if (isCustomer) "মোট জমা পেয়েছি" else "মোট টাকা দিয়েছি", s.totalPaid, payColor, Modifier.weight(1f))
                }
            }

            if (s.rows.isEmpty()) {
                item {
                    EmptyState(
                        Icons.AutoMirrored.Rounded.ReceiptLong, "এখনো কোনো লেনদেন নেই",
                        "নিচের \"$dueLabel\" বা \"$payLabel\" বাটনে চাপ দিয়ে প্রথম হিসাব লিখুন।",
                    )
                }
            } else {
                item {
                    Row(Modifier.padding(horizontal = 20.dp, vertical = 4.dp)) {
                        Text("তারিখ ও বিবরণ", Modifier.weight(1.3f), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(if (isCustomer) "দিলাম" else "কিনলাম", Modifier.weight(1f), textAlign = TextAlign.End, style = MaterialTheme.typography.labelMedium, color = dueColor)
                        Text(if (isCustomer) "পেলাম" else "দিলাম", Modifier.weight(1f), textAlign = TextAlign.End, style = MaterialTheme.typography.labelMedium, color = payColor)
                    }
                }
                item {
                    AppCard(Modifier.padding(horizontal = 16.dp), padding = PaddingValues(0.dp)) {
                        s.rows.forEachIndexed { i, r ->
                            if (i > 0) HorizontalDivider(color = m.cardBorder)
                            LedgerLine(r, party.type, dueColor, payColor) { onEditEntry(r.entry.id, r.entry.kind) }
                        }
                    }
                }
            }
        }
    }

    if (confirmDelete) ConfirmDialog(
        title = "${party.name} মুছবেন?",
        text = "এই ${if (isCustomer) "কাস্টমারের" else "সাপ্লায়ারের"} সব লেনদেনও মুছে যাবে। এটি আর ফেরত আনা যাবে না।",
        confirm = "মুছে ফেলুন",
        onConfirm = { scope.launch { container.repo.deleteParty(party) } },
        onDismiss = { confirmDelete = false },
    )
}

@Composable
private fun ContactAction(icon: ImageVector, label: String, color: Color, enabled: Boolean = true, onClick: () -> Unit) {
    val c = if (enabled) color else Color(0xFFB0B8B5)
    Column(
        Modifier.clip(RoundedCornerShape(14.dp)).clickable(enabled = enabled, onClick = onClick).padding(horizontal = 6.dp, vertical = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(Modifier.size(44.dp).clip(RoundedCornerShape(14.dp)).background(c.copy(alpha = 0.12f)), contentAlignment = Alignment.Center) {
            Icon(icon, label, tint = c, modifier = Modifier.size(22.dp))
        }
        Spacer(Modifier.height(4.dp))
        Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun MiniTotal(label: String, amount: Long, color: Color, modifier: Modifier) {
    AppCard(modifier, padding = PaddingValues(horizontal = 14.dp, vertical = 12.dp)) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(Fmt.money(amount), style = MaterialTheme.typography.titleMedium, color = color)
    }
}

@Composable
private fun LedgerLine(r: LedgerRow, partyType: Int, dueColor: Color, payColor: Color, onClick: () -> Unit) {
    val e = r.entry
    val isDue = e.kind == EntryKind.DUE
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick)
            .background(if (isDue) dueColor.copy(alpha = 0.035f) else Color.Transparent)
            .padding(horizontal = 16.dp, vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1.3f)) {
            Text(Fmt.relativeDay(e.date), style = MaterialTheme.typography.titleSmall)
            Text(
                e.note.ifBlank { Fmt.time(e.date) }, style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis,
            )
            val bl = balanceLabel(partyType, r.runningBalance)
            Text(
                "ব্যালেন্স: " + Fmt.money(r.runningBalance) + if (r.runningBalance != 0L) " ${bl.text}" else "",
                style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        Text(if (isDue) Fmt.money(e.amount) else "", Modifier.weight(1f), textAlign = TextAlign.End, color = dueColor, style = MaterialTheme.typography.titleSmall)
        Text(if (!isDue) Fmt.money(e.amount) else "", Modifier.weight(1f), textAlign = TextAlign.End, color = payColor, style = MaterialTheme.typography.titleSmall)
    }
}
