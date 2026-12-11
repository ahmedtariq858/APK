package com.khatabondhu.app.ui.screens

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.ContactsContract
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContract
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Notes
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Contacts
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Phone
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.khatabondhu.app.container
import com.khatabondhu.app.data.CashEntry
import com.khatabondhu.app.data.CashKind
import com.khatabondhu.app.data.EntryKind
import com.khatabondhu.app.data.LedgerEntry
import com.khatabondhu.app.data.Party
import com.khatabondhu.app.data.PartyType
import com.khatabondhu.app.data.Repository
import com.khatabondhu.app.ui.components.AmountInput
import com.khatabondhu.app.ui.components.AppTextField
import com.khatabondhu.app.ui.components.BigButton
import com.khatabondhu.app.ui.components.ConfirmDialog
import com.khatabondhu.app.ui.components.DateField
import com.khatabondhu.app.ui.components.GradientHeader
import com.khatabondhu.app.ui.components.HeaderAction
import com.khatabondhu.app.ui.components.PillToggle
import com.khatabondhu.app.ui.components.SelectChip
import com.khatabondhu.app.ui.theme.Money
import com.khatabondhu.app.util.Fmt
import kotlinx.coroutines.launch

/** Common layout for all add/edit forms: header, scrolling body, sticky save button. */
@Composable
fun FormScaffold(
    title: String,
    subtitle: String? = null,
    onBack: () -> Unit,
    saveText: String = "সেভ করুন",
    saveColor: Color = MaterialTheme.colorScheme.primary,
    onSave: () -> Unit,
    onDelete: (() -> Unit)? = null,
    headerContent: @Composable ColumnScope.() -> Unit = {},
    body: @Composable ColumnScope.() -> Unit,
) {
    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            GradientHeader(
                title = title, subtitle = subtitle, onBack = onBack,
                actions = { if (onDelete != null) HeaderAction(Icons.Rounded.Delete, "মুছুন", onDelete) },
                content = headerContent,
            )
        },
        bottomBar = {
            Surface(color = MaterialTheme.colorScheme.surfaceContainerLowest, shadowElevation = 10.dp) {
                BigButton(
                    saveText, onSave,
                    Modifier.fillMaxWidth().navigationBarsPadding().imePadding().padding(horizontal = 16.dp, vertical = 12.dp),
                    color = saveColor, icon = Icons.Rounded.Check,
                )
            }
        },
    ) { pad ->
        Column(
            Modifier.fillMaxSize().padding(pad).verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
            content = body,
        )
    }
}

private fun toast(ctx: Context, msg: String) = Toast.makeText(ctx, msg, Toast.LENGTH_SHORT).show()

// ------------------------------------------------------------------------------------------
// Add / edit customer or supplier
// ------------------------------------------------------------------------------------------

/** Contact picker that needs NO contacts permission (system grants access to the picked row only). */
private class PickPhoneContact : ActivityResultContract<Unit, Uri?>() {
    override fun createIntent(context: Context, input: Unit) =
        Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI)
    override fun parseResult(resultCode: Int, intent: Intent?): Uri? = intent?.data
}

@Composable
fun PartyEditScreen(initialType: Int, partyId: Long, onBack: () -> Unit, onSaved: (id: Long, isNew: Boolean) -> Unit) {
    val ctx = LocalContext.current
    val repo = ctx.container.repo
    val scope = rememberCoroutineScope()
    var type by rememberSaveable { mutableIntStateOf(initialType) }
    var name by rememberSaveable { mutableStateOf("") }
    var phone by rememberSaveable { mutableStateOf("") }
    var address by rememberSaveable { mutableStateOf("") }
    var nameError by remember { mutableStateOf(false) }
    var existing by remember { mutableStateOf<Party?>(null) }
    var loaded by rememberSaveable { mutableStateOf(false) }

    LaunchedEffect(partyId) {
        if (partyId != 0L && !loaded) {
            repo.getParty(partyId)?.let { p ->
                existing = p; type = p.type; name = p.name; phone = p.phone; address = p.address
            }
            loaded = true
        } else if (partyId != 0L) existing = repo.getParty(partyId)
    }

    val picker = rememberLauncherForActivityResult(PickPhoneContact()) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        try {
            ctx.contentResolver.query(
                uri,
                arrayOf(ContactsContract.CommonDataKinds.Phone.NUMBER, ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME),
                null, null, null,
            )?.use { c ->
                if (c.moveToFirst()) {
                    phone = c.getString(0).orEmpty().filter { it.isDigit() || it == '+' }
                    if (name.isBlank()) name = c.getString(1).orEmpty()
                }
            }
        } catch (e: Exception) {
            toast(ctx, "কন্টাক্ট পড়া যায়নি")
        }
    }

    val isCustomer = type == PartyType.CUSTOMER
    val who = if (isCustomer) "কাস্টমার" else "সাপ্লায়ার"
    FormScaffold(
        title = if (partyId == 0L) "নতুন $who" else "$who এডিট",
        onBack = onBack,
        onSave = {
            if (name.isBlank()) { nameError = true; return@FormScaffold }
            scope.launch {
                val p = (existing ?: Party(name = "", type = type)).copy(
                    name = name.trim(), phone = phone.trim(), address = address.trim(), type = type,
                )
                val id = repo.saveParty(p)
                toast(ctx, "সেভ হয়েছে")
                onSaved(id, partyId == 0L)
            }
        },
        headerContent = {
            if (partyId == 0L) {
                Spacer(Modifier.height(6.dp))
                PillToggle(listOf("কাস্টমার", "সাপ্লায়ার"), type, { type = it }, onDark = true, modifier = Modifier.fillMaxWidth())
            }
        },
    ) {
        AppTextField(
            name, { name = it; nameError = false }, "$who-এর নাম *", leading = Icons.Rounded.Person,
            isError = nameError, supporting = if (nameError) "নাম লিখুন" else null,
        )
        AppTextField(
            phone, { v -> phone = v.filter { it.isDigit() || it == '+' || it in '০'..'৯' }.take(16) }, "মোবাইল নম্বর",
            leading = Icons.Rounded.Phone, keyboardType = KeyboardType.Phone,
            trailing = { IconButton(onClick = { picker.launch(Unit) }) { Icon(Icons.Rounded.Contacts, "কন্টাক্ট থেকে নিন", tint = MaterialTheme.colorScheme.primary) } },
            supporting = "তাগাদা মেসেজ ও কল করার জন্য",
        )
        AppTextField(address, { address = it }, "ঠিকানা (ঐচ্ছিক)", leading = Icons.Rounded.Home, singleLine = false)
    }
}

// ------------------------------------------------------------------------------------------
// Add / edit a ledger entry (বাকি / জমা)
// ------------------------------------------------------------------------------------------

@Composable
fun EntryEditScreen(partyId: Long, initialKind: Int, entryId: Long, onBack: () -> Unit) {
    val ctx = LocalContext.current
    val repo = ctx.container.repo
    val scope = rememberCoroutineScope()
    val m = Money.colors
    var party by remember { mutableStateOf<Party?>(null) }
    var existing by remember { mutableStateOf<LedgerEntry?>(null) }
    var kind by rememberSaveable { mutableIntStateOf(initialKind) }
    var amount by rememberSaveable { mutableStateOf("") }
    var note by rememberSaveable { mutableStateOf("") }
    var date by rememberSaveable { mutableLongStateOf(System.currentTimeMillis()) }
    var amountError by remember { mutableStateOf(false) }
    var loaded by rememberSaveable { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }

    LaunchedEffect(partyId, entryId) {
        party = repo.getParty(partyId)
        if (entryId != 0L) {
            existing = repo.getEntry(entryId)
            if (!loaded) existing?.let { e ->
                kind = e.kind; amount = Fmt.amountForEdit(e.amount); note = e.note; date = e.date
            }
        }
        loaded = true
    }

    val isCustomer = (party?.type ?: PartyType.CUSTOMER) == PartyType.CUSTOMER
    val labels = if (isCustomer) listOf("বাকি দিলাম", "জমা পেলাম") else listOf("বাকিতে কিনলাম", "টাকা দিলাম")
    val accent = when {
        isCustomer && kind == EntryKind.DUE -> m.due
        isCustomer -> m.paid
        kind == EntryKind.DUE -> m.warn
        else -> m.info
    }
    val hint = when {
        isCustomer && kind == EntryKind.DUE -> "কাস্টমার মাল নিয়েছে কিন্তু টাকা দেয়নি"
        isCustomer -> "কাস্টমার বাকির টাকা পরিশোধ করেছে"
        kind == EntryKind.DUE -> "সাপ্লায়ারের কাছ থেকে বাকিতে মাল কিনেছি"
        else -> "সাপ্লায়ারকে টাকা পরিশোধ করেছি"
    }

    FormScaffold(
        title = if (entryId == 0L) labels[kind] else "লেনদেন এডিট",
        subtitle = party?.name,
        onBack = onBack,
        saveColor = accent,
        onDelete = if (existing != null) ({ confirmDelete = true }) else null,
        onSave = {
            val p = Fmt.parseAmount(amount)
            if (p == null) { amountError = true; return@FormScaffold }
            scope.launch {
                val e = (existing ?: LedgerEntry(partyId = partyId, kind = kind, amount = 0, date = date))
                    .copy(kind = kind, amount = p, note = note.trim(), date = date)
                repo.saveEntry(e)
                toast(ctx, "সেভ হয়েছে")
                onBack()
            }
        },
        headerContent = {
            Spacer(Modifier.height(6.dp))
            PillToggle(labels, kind, { kind = it }, onDark = true, modifier = Modifier.fillMaxWidth())
        },
    ) {
        Text(hint, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        AmountInput(amount, { amount = it; amountError = false }, accent, isError = amountError)
        AppTextField(note, { note = it }, "বিবরণ (যেমন: চাল ৫ কেজি)", leading = Icons.AutoMirrored.Rounded.Notes, singleLine = false)
        DateField(date, { date = it }, Modifier.fillMaxWidth())
    }

    if (confirmDelete) ConfirmDialog(
        "লেনদেন মুছবেন?", "এই লেনদেনটি মুছে গেলে ব্যালেন্স আবার হিসাব হবে।", "মুছে ফেলুন",
        onConfirm = { scope.launch { existing?.let { repo.deleteEntry(it) }; onBack() } },
        onDismiss = { confirmDelete = false },
    )
}

// ------------------------------------------------------------------------------------------
// Add / edit cash entry (বিক্রি / খরচ)
// ------------------------------------------------------------------------------------------

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun CashEditScreen(initialKind: Int, entryId: Long, onBack: () -> Unit) {
    val ctx = LocalContext.current
    val repo = ctx.container.repo
    val scope = rememberCoroutineScope()
    val m = Money.colors
    var existing by remember { mutableStateOf<CashEntry?>(null) }
    var kind by rememberSaveable { mutableIntStateOf(initialKind) }
    var amount by rememberSaveable { mutableStateOf("") }
    var category by rememberSaveable { mutableStateOf("") }
    var note by rememberSaveable { mutableStateOf("") }
    var date by rememberSaveable { mutableLongStateOf(System.currentTimeMillis()) }
    var amountError by remember { mutableStateOf(false) }
    var loaded by rememberSaveable { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }

    LaunchedEffect(entryId) {
        if (entryId != 0L) {
            existing = repo.getCash(entryId)
            if (!loaded) existing?.let { e ->
                kind = e.kind; amount = Fmt.amountForEdit(e.amount); category = e.category; note = e.note; date = e.date
            }
        }
        loaded = true
    }

    val isSale = kind == CashKind.SALE
    val accent = if (isSale) m.paid else m.due
    val cats = if (isSale) Repository.saleCategories else Repository.expenseCategories

    FormScaffold(
        title = if (entryId == 0L) (if (isSale) "নতুন বিক্রি" else "নতুন খরচ") else (if (isSale) "বিক্রি এডিট" else "খরচ এডিট"),
        onBack = onBack,
        saveColor = accent,
        onDelete = if (existing != null) ({ confirmDelete = true }) else null,
        onSave = {
            val p = Fmt.parseAmount(amount)
            if (p == null) { amountError = true; return@FormScaffold }
            scope.launch {
                val finalCat = category.ifBlank { cats.first() }
                val e = (existing ?: CashEntry(kind = kind, amount = 0, date = date))
                    .copy(kind = kind, amount = p, category = finalCat, note = note.trim(), date = date)
                repo.saveCash(e)
                toast(ctx, "সেভ হয়েছে")
                onBack()
            }
        },
        headerContent = {
            Spacer(Modifier.height(6.dp))
            PillToggle(listOf("বিক্রি", "খরচ"), kind, { kind = it; category = "" }, onDark = true, modifier = Modifier.fillMaxWidth())
        },
    ) {
        AmountInput(amount, { amount = it; amountError = false }, accent, isError = amountError)
        Text("ধরন", style = MaterialTheme.typography.titleSmall)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            val selected = category.ifBlank { cats.first() }
            cats.forEach { c -> SelectChip(c, c == selected, { category = c }, accent) }
        }
        AppTextField(note, { note = it }, "বিবরণ (ঐচ্ছিক)", leading = Icons.AutoMirrored.Rounded.Notes, singleLine = false)
        DateField(date, { date = it }, Modifier.fillMaxWidth())
    }

    if (confirmDelete) ConfirmDialog(
        "এন্ট্রি মুছবেন?", "এই ${if (isSale) "বিক্রির" else "খরচের"} হিসাব মুছে যাবে।", "মুছে ফেলুন",
        onConfirm = { scope.launch { existing?.let { repo.deleteCash(it) }; onBack() } },
        onDismiss = { confirmDelete = false },
    )
}
