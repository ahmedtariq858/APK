package com.khatabondhu.mess.ui.screens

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
import androidx.compose.foundation.layout.Row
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
import androidx.compose.material.icons.rounded.MeetingRoom
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Phone
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.khatabondhu.mess.container
import com.khatabondhu.mess.data.Deposit
import com.khatabondhu.mess.data.Expense
import com.khatabondhu.mess.data.ExpenseKind
import com.khatabondhu.mess.data.Member
import com.khatabondhu.mess.data.Repository
import com.khatabondhu.mess.ui.components.AmountInput
import com.khatabondhu.mess.ui.components.AppCard
import com.khatabondhu.mess.ui.components.AppTextField
import com.khatabondhu.mess.ui.components.BigButton
import com.khatabondhu.mess.ui.components.ConfirmDialog
import com.khatabondhu.mess.ui.components.DateField
import com.khatabondhu.mess.ui.components.GradientHeader
import com.khatabondhu.mess.ui.components.HeaderAction
import com.khatabondhu.mess.ui.components.PillToggle
import com.khatabondhu.mess.ui.components.SelectChip
import com.khatabondhu.mess.ui.theme.Money
import com.khatabondhu.mess.util.Dates
import com.khatabondhu.mess.util.Fmt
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

fun toast(ctx: Context, msg: String) = Toast.makeText(ctx, msg, Toast.LENGTH_SHORT).show()

/** A sensible default date for a new entry: now, or (when browsing another month) that month's first day. */
private fun defaultDate(month: Long): Long {
    val now = System.currentTimeMillis()
    return if (Dates.startOfMonth(now) == month) now else Dates.withCurrentTime(month)
}

@Composable
private fun FieldLabel(text: String) =
    Text(text, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)

// ------------------------------------------------------------------------------------------
// Member
// ------------------------------------------------------------------------------------------

/** Contact picker that needs NO contacts permission (system grants access to the picked row only). */
private class PickPhoneContact : ActivityResultContract<Unit, Uri?>() {
    override fun createIntent(context: Context, input: Unit) =
        Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI)
    override fun parseResult(resultCode: Int, intent: Intent?): Uri? = intent?.data
}

@Composable
fun MemberEditScreen(memberId: Long, onBack: () -> Unit, onSaved: (id: Long, isNew: Boolean) -> Unit) {
    val ctx = LocalContext.current
    val repo = ctx.container.repo
    val scope = rememberCoroutineScope()
    var name by rememberSaveable { mutableStateOf("") }
    var phone by rememberSaveable { mutableStateOf("") }
    var room by rememberSaveable { mutableStateOf("") }
    var nameError by remember { mutableStateOf(false) }
    var existing by remember { mutableStateOf<Member?>(null) }
    var loaded by rememberSaveable { mutableStateOf(false) }

    LaunchedEffect(memberId) {
        if (memberId != 0L) {
            existing = repo.getMember(memberId)
            if (!loaded) existing?.let { name = it.name; phone = it.phone; room = it.room }
        }
        loaded = true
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
        } catch (_: Exception) {
            toast(ctx, "কন্টাক্ট পড়া যায়নি")
        }
    }

    FormScaffold(
        title = if (memberId == 0L) "নতুন সদস্য" else "সদস্যের তথ্য",
        onBack = onBack,
        onSave = {
            if (name.isBlank()) { nameError = true; return@FormScaffold }
            scope.launch {
                val m = (existing ?: Member(name = "")).copy(name = name.trim(), phone = phone.trim(), room = room.trim())
                val id = repo.saveMember(m)
                toast(ctx, "সেভ হয়েছে")
                onSaved(id, memberId == 0L)
            }
        },
    ) {
        AppTextField(
            name, { name = it; nameError = false }, "সদস্যের নাম *", leading = Icons.Rounded.Person,
            isError = nameError, supporting = if (nameError) "নাম লিখুন" else null,
        )
        AppTextField(
            phone, { v -> phone = v.filter { it.isDigit() || it == '+' || it in '০'..'৯' }.take(16) }, "মোবাইল নম্বর",
            leading = Icons.Rounded.Phone, keyboardType = KeyboardType.Phone,
            trailing = { IconButton(onClick = { picker.launch(Unit) }) { Icon(Icons.Rounded.Contacts, "কন্টাক্ট থেকে নিন", tint = MaterialTheme.colorScheme.primary) } },
            supporting = "হিসাব পাঠানো ও কল করার জন্য (ঐচ্ছিক)",
        )
        AppTextField(room, { room = it }, "রুম / সিট নম্বর (ঐচ্ছিক)", leading = Icons.Rounded.MeetingRoom)
    }
}

// ------------------------------------------------------------------------------------------
// Expense (বাজার / অন্যান্য খরচ)
// ------------------------------------------------------------------------------------------

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ExpenseEditScreen(initialKind: Int, expenseId: Long, presetMember: Long, onBack: () -> Unit) {
    val ctx = LocalContext.current
    val c = ctx.container
    val repo = c.repo
    val scope = rememberCoroutineScope()
    val m = Money.colors
    val members by repo.members.collectAsStateWithLifecycle(emptyList())
    var existing by remember { mutableStateOf<Expense?>(null) }
    var kind by rememberSaveable { mutableIntStateOf(initialKind) }
    var amount by rememberSaveable { mutableStateOf("") }
    var category by rememberSaveable { mutableStateOf(Repository.sharedCategories.first()) }
    var note by rememberSaveable { mutableStateOf("") }
    var date by rememberSaveable { mutableLongStateOf(defaultDate(c.month.value)) }
    var payer by rememberSaveable { mutableLongStateOf(presetMember) }
    var selfPaid by rememberSaveable { mutableStateOf(presetMember != 0L) }
    var amountError by remember { mutableStateOf(false) }
    var loaded by rememberSaveable { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }

    LaunchedEffect(expenseId) {
        if (expenseId != 0L) {
            existing = repo.getExpense(expenseId)
            if (!loaded) existing?.let { e ->
                kind = e.kind; amount = Fmt.amountForEdit(e.amount); note = e.note; date = e.date
                payer = e.memberId ?: 0L; selfPaid = e.selfPaid
                if (e.category.isNotBlank()) category = e.category
            }
        }
        loaded = true
    }

    val isBazar = kind == ExpenseKind.BAZAR
    val accent = if (isBazar) m.paid else m.due
    val choices = members.filter { it.active || it.id == payer }

    FormScaffold(
        title = if (expenseId == 0L) (if (isBazar) "বাজার যোগ করুন" else "খরচ যোগ করুন") else "খরচ এডিট",
        onBack = onBack,
        saveColor = accent,
        onDelete = if (existing != null) ({ confirmDelete = true }) else null,
        onSave = {
            val a = Fmt.parseAmount(amount)
            if (a == null || a <= 0) { amountError = true; return@FormScaffold }
            scope.launch {
                val e = (existing ?: Expense(kind = kind, amount = 0, date = date)).copy(
                    kind = kind, amount = a, note = note.trim(), date = date,
                    category = if (isBazar) "" else category,
                    memberId = payer.takeIf { it != 0L },
                    selfPaid = payer != 0L && selfPaid,
                )
                repo.saveExpense(e)
                toast(ctx, "সেভ হয়েছে")
                onBack()
            }
        },
        headerContent = {
            Spacer(Modifier.height(6.dp))
            PillToggle(listOf("বাজার (মিলের খরচ)", "অন্যান্য খরচ"), kind, { kind = it }, onDark = true, modifier = Modifier.fillMaxWidth())
        },
    ) {
        Text(
            if (isBazar) "বাজারের টাকা মোট মিল দিয়ে ভাগ হয়ে মিল রেট তৈরি হবে।"
            else "এই খরচ মাসের সব সদস্যের মধ্যে সমান ভাগ হবে।",
            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        AmountInput(amount, { amount = it; amountError = false }, accent, isError = amountError)
        if (!isBazar) {
            FieldLabel("খরচের ধরন")
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                (Repository.sharedCategories + listOfNotNull(category.takeIf { it !in Repository.sharedCategories })).forEach {
                    SelectChip(it, category == it, { category = it }, accent)
                }
            }
        }
        FieldLabel(if (isBazar) "কে বাজার করেছেন?" else "কে টাকা দিয়েছেন?")
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            SelectChip("ম্যানেজার / মেসের ফান্ড", payer == 0L, { payer = 0L }, accent)
            choices.forEach { mem -> SelectChip(mem.name, payer == mem.id, { payer = mem.id; selfPaid = true }, accent) }
        }
        if (payer != 0L) {
            AppCard(Modifier.fillMaxWidth()) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("নিজের পকেটের টাকায়", style = MaterialTheme.typography.titleSmall)
                        Text(
                            if (selfPaid) "এই টাকা সদস্যের জমা হিসেবে ধরা হবে" else "মেসের ফান্ড (জমা টাকা) থেকে খরচ হয়েছে",
                            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Switch(selfPaid, { selfPaid = it })
                }
            }
        }
        DateField(date, { date = it }, Modifier.fillMaxWidth())
        AppTextField(note, { note = it }, if (isBazar) "কী কী কেনা হলো (ঐচ্ছিক)" else "নোট (ঐচ্ছিক)", leading = Icons.AutoMirrored.Rounded.Notes, singleLine = false)
    }

    if (confirmDelete) ConfirmDialog("খরচটি মুছবেন?", "এই খরচ মুছে গেলে মিল রেট ও সবার হিসাব আবার হিসাব হবে।", "মুছে ফেলুন",
        { scope.launch { existing?.let { repo.deleteExpense(it) }; onBack() } }, { confirmDelete = false })
}

// ------------------------------------------------------------------------------------------
// Deposit (জমা)
// ------------------------------------------------------------------------------------------

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun DepositEditScreen(depositId: Long, presetMember: Long, onBack: () -> Unit) {
    val ctx = LocalContext.current
    val c = ctx.container
    val repo = c.repo
    val scope = rememberCoroutineScope()
    val m = Money.colors
    val members by repo.members.collectAsStateWithLifecycle(emptyList())
    var existing by remember { mutableStateOf<Deposit?>(null) }
    var amount by rememberSaveable { mutableStateOf("") }
    var note by rememberSaveable { mutableStateOf("") }
    var date by rememberSaveable { mutableLongStateOf(defaultDate(c.month.value)) }
    var who by rememberSaveable { mutableLongStateOf(presetMember) }
    var amountError by remember { mutableStateOf(false) }
    var whoError by remember { mutableStateOf(false) }
    var loaded by rememberSaveable { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf(false) }

    LaunchedEffect(depositId) {
        if (depositId != 0L) {
            existing = repo.getDeposit(depositId)
            if (!loaded) existing?.let { d -> amount = Fmt.amountForEdit(d.amount); note = d.note; date = d.date; who = d.memberId }
        }
        loaded = true
    }
    val choices = members.filter { it.active || it.id == who }

    FormScaffold(
        title = if (depositId == 0L) "জমা নিন" else "জমা এডিট",
        subtitle = "সদস্য ম্যানেজারকে যে টাকা দিলেন",
        onBack = onBack,
        saveColor = m.warn,
        onDelete = if (existing != null) ({ confirmDelete = true }) else null,
        onSave = {
            val a = Fmt.parseAmount(amount)
            if (a == null || a <= 0) { amountError = true; return@FormScaffold }
            if (who == 0L) { whoError = true; return@FormScaffold }
            scope.launch {
                repo.saveDeposit((existing ?: Deposit(memberId = who, amount = 0, date = date)).copy(memberId = who, amount = a, note = note.trim(), date = date))
                toast(ctx, "সেভ হয়েছে")
                onBack()
            }
        },
    ) {
        AmountInput(amount, { amount = it; amountError = false }, m.warn, isError = amountError)
        FieldLabel("কে জমা দিলেন? *")
        if (choices.isEmpty()) Text("আগে সদস্য যোগ করুন", color = m.due)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            choices.forEach { mem -> SelectChip(mem.name, who == mem.id, { who = mem.id; whoError = false }, m.warn) }
        }
        if (whoError) Text("সদস্য বেছে নিন", color = m.due, style = MaterialTheme.typography.bodySmall)
        DateField(date, { date = it }, Modifier.fillMaxWidth())
        AppTextField(note, { note = it }, "নোট (ঐচ্ছিক)", leading = Icons.AutoMirrored.Rounded.Notes)
    }

    if (confirmDelete) ConfirmDialog("জমা মুছবেন?", "এই জমার টাকা সদস্যের হিসাব থেকে বাদ যাবে।", "মুছে ফেলুন",
        { scope.launch { existing?.let { repo.deleteDeposit(it) }; onBack() } }, { confirmDelete = false })
}
