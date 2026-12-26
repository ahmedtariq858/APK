package com.kerfwise.cutplanner

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun Page(
    title: String, onBack: (() -> Unit)? = null, actions: @Composable RowScope.() -> Unit = {},
    bottom: @Composable () -> Unit = {}, content: LazyListScope.() -> Unit,
) = Scaffold(
    topBar = {
        TopAppBar(
            title = { Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.SemiBold) },
            navigationIcon = { if (onBack != null) TextButton(onClick = onBack) { Text("Back") } }, actions = actions)
    },
    bottomBar = bottom,
) { pad ->
    Box(Modifier.fillMaxSize(), Alignment.TopCenter) {
        LazyColumn(
            Modifier.widthIn(max = 720.dp).fillMaxSize(),
            contentPadding = PaddingValues(16.dp, pad.calculateTopPadding() + 8.dp, 16.dp, pad.calculateBottomPadding() + 24.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp), content = content)
    }
}

@Composable
fun BottomAction(text: String, enabled: Boolean = true, onClick: () -> Unit) = Surface(tonalElevation = 0.dp, color = MaterialTheme.colorScheme.surfaceContainer) {
    Box(Modifier.fillMaxWidth().navigationBarsPadding().padding(16.dp, 10.dp), Alignment.Center) {
        Button(onClick, Modifier.widthIn(max = 688.dp).fillMaxWidth().heightIn(min = 50.dp), enabled = enabled) { Text(text) }
    }
}

@Composable
fun Section(title: String, action: String? = null, onAction: () -> Unit = {}) =
    Row(Modifier.fillMaxWidth().padding(top = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(title, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
        if (action != null) TextButton(onAction) { Text(action) }
    }

@Composable
fun Hint(text: String) = Text(text, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)

@Composable
fun Item(title: String, detail: String, end: String = "", lead: (@Composable () -> Unit)? = null, onClick: () -> Unit) =
    Card(onClick, Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(MaterialTheme.colorScheme.surfaceContainerLow)) {
        Row(Modifier.padding(14.dp, 12.dp), verticalAlignment = Alignment.CenterVertically) {
            if (lead != null) { lead(); Spacer(Modifier.width(12.dp)) }
            Column(Modifier.weight(1f)) {
                Text(title, fontWeight = FontWeight.Medium, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Hint(detail)
            }
            if (end.isNotEmpty()) Text(end, Modifier.padding(start = 8.dp), fontWeight = FontWeight.SemiBold)
        }
    }

@Composable
fun Confirm(title: String, text: String, yes: String, onDismiss: () -> Unit, onYes: () -> Unit) = AlertDialog(
    onDismiss, { TextButton({ onDismiss(); onYes() }) { Text(yes) } }, title = { Text(title) }, text = { Text(text) },
    dismissButton = { TextButton(onDismiss) { Text("Cancel") } })

@Composable
fun Field(label: String, value: String, onChange: (String) -> Unit, modifier: Modifier = Modifier, error: String? = null, kind: KeyboardType = KeyboardType.Text) =
    OutlinedTextField(value, { onChange(it.take(60)) }, modifier.fillMaxWidth(), label = { Text(label) }, singleLine = true, isError = error != null,
        supportingText = error?.let { { Text(it) } }, keyboardOptions = KeyboardOptions(KeyboardCapitalization.Sentences, keyboardType = kind))

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun <T> Choice(options: List<Pair<T, String>>, selected: T, onSelect: (T) -> Unit) = SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
    options.forEachIndexed { i, (v, label) -> SegmentedButton(v == selected, { onSelect(v) }, SegmentedButtonDefaults.itemShape(i, options.size)) { Text(label) } }
}

private fun plural(n: Int, one: String) = "$n $one" + if (n == 1) "" else "s"
/** Inch sizes need "/", so they use the full keyboard. */
private fun keys(u: LengthUnit) = if (u == LengthUnit.INCH) KeyboardType.Text else KeyboardType.Decimal

@Composable
fun HomeScreen(m: AppModel) {
    var tab by rememberSaveable { mutableIntStateOf(0) }
    var creating by rememberSaveable { mutableStateOf(false) }
    var offcut by remember { mutableStateOf<Offcut?>(null) }
    var addOffcut by rememberSaveable { mutableStateOf(false) }
    Page("KerfWise", actions = { TextButton({ m.open(Screen.About) }) { Text("About") } },
        bottom = { if (tab == 0) BottomAction("New project") { creating = true } else BottomAction("Add an offcut") { addOffcut = true } }) {
        if (m.saveFailed) item { Text("Your last change could not be saved. Free up storage space and try again.", color = MaterialTheme.colorScheme.error) }
        item { Choice(listOf(0 to "Projects", 1 to "Offcut bin"), tab) { tab = it } }
        if (tab == 0) {
            if (m.data.projects.isEmpty()) item {
                Column(Modifier.padding(vertical = 24.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text("Plan your cuts before you touch the saw", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.SemiBold)
                    Hint("Enter the material you have and the parts you need. KerfWise works out where to cut, allowing for the width of your blade.")
                    OutlinedButton({ m.addExample() }) { Text("Open an example") }
                }
            }
            items(m.data.projects, key = { it.id }) { p ->
                Item(p.name, "${if (p.material == Material.SHEET) "Sheets" else "Bars and pipes"}, ${plural(p.parts.sumOf { it.qty }, "piece")}", if (p.finished) "Done" else "") { m.open(Screen.Edit(p.id)) }
            }
        } else {
            item { Hint("Leftovers worth keeping. Add them to a project and they are used before new material.") }
            if (m.data.offcuts.isEmpty()) item { Hint("The bin is empty. When you finish a project, its leftovers are saved here.") }
            items(m.data.offcuts, key = { it.id }) { o -> Item(o.label, offcutSize(o)) { offcut = o } }
        }
    }
    if (creating) NewProject({ creating = false }) { m.put(it); m.open(Screen.Edit(it.id)) }
    if (addOffcut) OffcutDialog({ addOffcut = false }) { m.putOffcut(it) }
    offcut?.let { o -> Confirm("Remove this offcut?", "${o.label}, ${offcutSize(o)}", "Remove", { offcut = null }) { m.deleteOffcut(o.id) } }
}

private fun offcutSize(o: Offcut): String = LengthUnit.MM.let { u ->
    if (o.material == Material.BAR) "${u.format(o.length)} mm (${LengthUnit.INCH.format(o.length)} in)"
    else "${u.format(o.length)} × ${u.format(o.width)} mm (${LengthUnit.INCH.format(o.length)} × ${LengthUnit.INCH.format(o.width)} in)"
}

@Composable
private fun Form(title: String, onDismiss: () -> Unit, save: String, onSave: () -> Unit, extra: @Composable () -> Unit = {}, body: @Composable ColumnScope.() -> Unit) =
    AlertDialog(onDismiss, { TextButton(onSave) { Text(save) } }, title = { Text(title) },
        dismissButton = { extra(); TextButton(onDismiss) { Text("Cancel") } },
        text = { Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp), content = body) })

private val materials = listOf(Material.SHEET to "Sheets", Material.BAR to "Bars, pipes")
private val units = LengthUnit.entries.map { it to it.label }

@Composable
private fun NewProject(onDismiss: () -> Unit, onSave: (Project) -> Unit) {
    var name by rememberSaveable { mutableStateOf("") }
    var material by rememberSaveable { mutableStateOf(Material.SHEET) }
    var unit by rememberSaveable { mutableStateOf(LengthUnit.MM) }
    Form("New project", onDismiss, "Create", {
        onDismiss()
        onSave(Project(name = name.trim().ifEmpty { "Untitled project" }, material = material, unit = unit,
            kerf = if (unit == LengthUnit.INCH) PER_INCH / 8 else 3 * PER_MM))
    }) {
        Field("Name", name, { name = it })
        Choice(materials, material) { material = it }
        Choice(units, unit) { unit = it }
        Hint(if (material == Material.SHEET) "For plywood, MDF, glass, acrylic and metal sheet." else "For timber, pipe, tube, rebar and trim.")
    }
}

private const val TOO_BIG = 100_000 * PER_MM
private fun badLength(v: Long?) = when { v == null -> "Enter a size"; v <= 0 -> "Must be more than 0"; v > TOO_BIG -> "Too large"; else -> null }

@Composable
private fun OffcutDialog(onDismiss: () -> Unit, onSave: (Offcut) -> Unit) {
    var name by rememberSaveable { mutableStateOf("") }
    var material by rememberSaveable { mutableStateOf(Material.SHEET) }
    var unit by rememberSaveable { mutableStateOf(LengthUnit.MM) }
    var l by rememberSaveable { mutableStateOf("") }
    var w by rememberSaveable { mutableStateOf("") }
    var tried by rememberSaveable { mutableStateOf(false) }
    val lv = unit.parse(l); val wv = if (material == Material.BAR) 1L else unit.parse(w)
    Form("Add an offcut", onDismiss, "Add", {
        tried = true
        if (badLength(lv) == null && badLength(wv) == null) {
            onSave(Offcut(material = material, label = name.trim().ifEmpty { "Offcut" }, length = lv!!, width = wv!!)); onDismiss()
        }
    }) {
        Field("Material", name, { name = it })
        Choice(materials, material) { material = it }
        Choice(units, unit) { unit = it }
        Field("Length", l, { l = it }, error = if (tried) badLength(lv) else null, kind = keys(unit))
        if (material == Material.SHEET) Field("Width", w, { w = it }, error = if (tried) badLength(wv) else null, kind = keys(unit))
    }
}

@Composable
fun EditScreen(m: AppModel, p: Project) {
    var part by remember { mutableStateOf<Part?>(null) }
    var stock by remember { mutableStateOf<Stock?>(null) }
    var bin by rememberSaveable { mutableStateOf(false) }
    var delete by rememberSaveable { mutableStateOf(false) }
    var settings by rememberSaveable { mutableStateOf(false) }
    val sheet = p.material == Material.SHEET
    val pieces = p.parts.sumOf { it.qty }
    val need = when {
        p.stock.isEmpty() -> "Add the material you will cut from"
        p.parts.isEmpty() -> "Add the parts you need"
        pieces > MAX_PIECES -> "Too many pieces: the limit is $MAX_PIECES"
        else -> null
    }
    Page(p.name, { m.back() }, { TextButton({ delete = true }) { Text("Delete") } },
        { BottomAction(need ?: "Plan the cuts", need == null) { m.open(Screen.Result(p.id)) } }) {
        item {
            Item("Blade ${p.unit.format(p.kerf)} ${p.unit.label}",
                (if (p.trim > 0) "Trim ${p.unit.format(p.trim)} ${p.unit.label} off each ${if (sheet) "edge" else "end"}" else "No ${if (sheet) "edge" else "end"} trim") + ". Tap to change name, units or saw.") { settings = true }
        }
        item { Section(if (sheet) "Sheets to cut from" else "Bars to cut from", "Add") { stock = Stock(name = "", length = 0, width = 0) } }
        if (p.stock.isEmpty()) item { Hint(if (sheet) "For example 2440 × 1220 mm plywood." else "For example 6000 mm steel pipe.") }
        items(p.stock, key = { it.id }) { s ->
            Item(s.name, p.size(s.length, s.width) + (s.price?.let { ", price ${money(it)}" } ?: "") + if (s.isOffcut) ", from offcut bin" else "",
                s.qty?.let { "× $it" } ?: "Any") { stock = s }
        }
        val fits = m.data.offcuts.filter { o -> o.material == p.material && p.stock.none { it.binId == o.id } }
        if (fits.isNotEmpty()) item { OutlinedButton({ bin = true }) { Text("Use offcuts from the bin (${fits.size})") } }
        item { Section("Parts you need" + if (pieces > 0) " ($pieces)" else "", "Add") { part = Part(name = "", length = 0, width = 0, qty = 1) } }
        if (p.parts.isEmpty()) item { Hint("Enter finished sizes. Do not add anything for the blade.") }
        itemsIndexed(p.parts, key = { _, a -> a.id }) { i, a ->
            Item(a.name, p.size(a.length, a.width) + if (sheet && !a.canRotate) ", grain along length" else "", "× ${a.qty}", { CodeBadge(i) }) { part = a }
        }
        if (bin) item {
            PickOffcuts(p, fits, { bin = false }) { chosen ->
                m.put(p.copy(stock = p.stock + chosen.map { Stock(name = it.label, length = it.length, width = it.width, qty = 1, binId = it.id) }))
            }
        }
    }
    part?.let { a -> key(a.id) { PartDialog(p, a, { part = null }, { m.put(p.copy(parts = p.parts.filter { it.id != a.id })) }) { n, more ->
        m.put(p.copy(parts = if (p.parts.any { it.id == n.id }) p.parts.map { if (it.id == n.id) n else it } else p.parts + n))
        part = if (more) Part(name = "", length = 0, width = 0, qty = 1) else null
    } } }
    stock?.let { s -> StockDialog(p, s, { stock = null }, { m.put(p.copy(stock = p.stock.filter { it.id != s.id })) }) { n ->
        m.put(p.copy(stock = if (p.stock.any { it.id == n.id }) p.stock.map { if (it.id == n.id) n else it } else p.stock + n)); stock = null
    } }
    if (settings) SettingsDialog(p, { settings = false }) { m.put(it) }
    if (delete) Confirm("Delete this project?", "\"${p.name}\" will be removed from this phone. This cannot be undone.", "Delete", { delete = false }) { m.open(Screen.Home); m.deleteProject(p.id) }
}

fun money(v: Double): String = java.text.NumberFormat.getNumberInstance().apply { maximumFractionDigits = 2 }.format(v)

@Composable
private fun PickOffcuts(p: Project, list: List<Offcut>, onDismiss: () -> Unit, onPick: (List<Offcut>) -> Unit) {
    var picked by remember { mutableStateOf(setOf<String>()) }
    Form("Use offcuts", onDismiss, "Add selected", { onPick(list.filter { it.id in picked }); onDismiss() }) {
        list.forEach { o ->
            val toggle = { picked = if (o.id in picked) picked - o.id else picked + o.id }
            Row(Modifier.fillMaxWidth().clickable(onClick = toggle), verticalAlignment = Alignment.CenterVertically) {
                Checkbox(o.id in picked, { toggle() }); Column { Text(o.label); Hint(p.size(o.length, o.width)) }
            }
        }
    }
}

/** Keeps the exact stored value when the text was not edited, so rounding for display never alters it. */
private fun LengthUnit.read(text: String, old: Long) = if (old > 0 && text == format(old)) old else parse(text)
private fun LengthUnit.show(v: Long) = if (v > 0) format(v) else ""
private fun badQty(s: String, empty: Boolean) = if (s.isBlank() && empty || s.toIntOrNull() in 1..999) null else "Enter 1 to 999"

@Composable
private fun PartDialog(p: Project, a: Part, onDismiss: () -> Unit, onDelete: () -> Unit, onSave: (Part, Boolean) -> Unit) {
    val u = p.unit; val sheet = p.material == Material.SHEET; val new = a.length == 0L
    var name by rememberSaveable { mutableStateOf(a.name) }
    var l by rememberSaveable { mutableStateOf(u.show(a.length)) }
    var w by rememberSaveable { mutableStateOf(u.show(a.width)) }
    var q by rememberSaveable { mutableStateOf("${a.qty}") }
    var rot by rememberSaveable { mutableStateOf(a.canRotate) }
    var tried by rememberSaveable { mutableStateOf(false) }
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) { if (new) focus.requestFocus() }
    val lv = u.read(l, a.length); val wv = if (sheet) u.read(w, a.width) else 1L
    fun save(more: Boolean) {
        tried = true
        if (badLength(lv) == null && badLength(wv) == null && badQty(q, false) == null)
            onSave(a.copy(name = name.trim().ifEmpty { "Part" }, length = lv!!, width = wv!!, qty = q.toInt(), canRotate = rot), more)
    }
    Form(if (new) "Add a part" else "Edit part", onDismiss, "Save", { save(false) },
        { if (new) TextButton({ save(true) }) { Text("Save, add next") } else TextButton({ onDelete(); onDismiss() }) { Text("Remove") } }) {
        Field("Name (optional)", name, { name = it }, Modifier.focusRequester(focus))
        Field("Length (${u.label})", l, { l = it }, error = if (tried) badLength(lv) else null, kind = keys(u))
        if (sheet) Field("Width (${u.label})", w, { w = it }, error = if (tried) badLength(wv) else null, kind = keys(u))
        Field("How many", q, { q = it }, error = if (tried) badQty(q, false) else null, kind = KeyboardType.Number)
        if (sheet) Row(Modifier.fillMaxWidth().clickable { rot = !rot }, verticalAlignment = Alignment.CenterVertically) {
            Checkbox(rot, { rot = it }); Column { Text("May be turned sideways"); Hint("Turn off to keep the grain along the length") }
        }
    }
}

@Composable
private fun StockDialog(p: Project, s: Stock, onDismiss: () -> Unit, onDelete: () -> Unit, onSave: (Stock) -> Unit) {
    val u = p.unit; val sheet = p.material == Material.SHEET; val new = s.length == 0L
    var name by rememberSaveable { mutableStateOf(s.name) }
    var l by rememberSaveable { mutableStateOf(u.show(s.length)) }
    var w by rememberSaveable { mutableStateOf(u.show(s.width)) }
    var q by rememberSaveable { mutableStateOf(s.qty?.toString() ?: "") }
    var price by rememberSaveable { mutableStateOf(s.price?.let { java.math.BigDecimal(it.toString()).stripTrailingZeros().toPlainString() } ?: "") }
    var tried by rememberSaveable { mutableStateOf(false) }
    val lv = u.read(l, s.length); val wv = if (sheet) u.read(w, s.width) else 1L
    val pv = price.replace(',', '.').toDoubleOrNull()
    val badPrice = if (price.isBlank() || pv != null && pv > 0 && pv < 1e9) null else "Enter a price or leave empty"
    Form(if (new) "Add material" else "Edit material", onDismiss, "Save", {
        tried = true
        if (badLength(lv) == null && badLength(wv) == null && badQty(q, true) == null && badPrice == null)
            onSave(s.copy(name = name.trim().ifEmpty { if (sheet) "Sheet" else "Bar" }, length = lv!!, width = wv!!, qty = q.toIntOrNull(), price = pv))
    }, { if (!new) TextButton({ onDelete(); onDismiss() }) { Text("Remove") } }) {
        if (s.isOffcut) Hint("This is one offcut from your bin. Remove it if you do not want to use it.")
        else {
            Field("Name (optional)", name, { name = it })
            Field("Length (${u.label})", l, { l = it }, error = if (tried) badLength(lv) else null, kind = keys(u))
            if (sheet) Field("Width (${u.label})", w, { w = it }, error = if (tried) badLength(wv) else null, kind = keys(u))
            Field("How many you have", q, { q = it }, error = if (tried) badQty(q, true) else null, kind = KeyboardType.Number)
            Hint("Leave empty if you can buy as many as needed.")
            Field("Price each (optional)", price, { price = it }, error = if (tried) badPrice else null, kind = KeyboardType.Decimal)
        }
    }
}

@Composable
private fun SettingsDialog(p: Project, onDismiss: () -> Unit, onSave: (Project) -> Unit) {
    var name by rememberSaveable { mutableStateOf(p.name) }
    var unit by rememberSaveable { mutableStateOf(p.unit) }
    var k by rememberSaveable { mutableStateOf(p.unit.format(p.kerf)) }
    var t by rememberSaveable { mutableStateOf(p.unit.format(p.trim)) }
    fun read(text: String, old: Long) = if (text == unit.format(old)) old else unit.parse(text)
    val kv = read(k, p.kerf); val tv = read(t, p.trim)
    val badK = if (kv != null && kv <= 20 * PER_MM) null else "Enter 0 to 20 mm (3/4 in)"
    val badT = if (tv != null && tv <= 100 * PER_MM) null else "Enter 0 to 100 mm (3 7/8 in)"
    Form("Project settings", onDismiss, "Save", {
        if (badK == null && badT == null) { onSave(p.copy(name = name.trim().ifEmpty { p.name }, unit = unit, kerf = kv!!, trim = tv!!)); onDismiss() }
    }) {
        Field("Name", name, { name = it })
        Choice(units, unit) { n -> kv?.let { k = n.format(it) }; tv?.let { t = n.format(it) }; unit = n }
        Field("Blade width, or kerf (${unit.label})", k, { k = it }, error = badK, kind = keys(unit))
        Field("Trim off each ${if (p.material == Material.SHEET) "edge" else "end"} (${unit.label})", t, { t = it }, error = badT, kind = keys(unit))
        Hint("Trim removes damaged factory edges. Include the blade width in it. Offcuts are not trimmed.")
    }
}

@Composable
fun AboutScreen(m: AppModel) {
    var wipe by rememberSaveable { mutableStateOf(false) }
    val c = androidx.compose.ui.platform.LocalContext.current
    val version = remember { c.packageManager.getPackageInfo(c.packageName, 0).versionName }
    Page("About", { m.back() }) {
        item { Text("KerfWise $version", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.SemiBold) }
        item { Section("How it works") }
        item { Hint("KerfWise tries many arrangements and keeps the one that needs the least material, or costs the least if every bought item has a price. It finds very good plans quickly, but cannot promise that no better plan exists.") }
        item { Hint("Every sheet cut runs from edge to edge, so plans suit a table saw, panel saw or track saw.") }
        item { Section("Before you cut") }
        item { Hint("Measure your real material and check the plan first. You are responsible for safe use of your tools and for checking all sizes.") }
        item { Section("Privacy policy") }
        item { Hint("KerfWise does not collect, send or sell any data. It has no internet access, ads, accounts or tracking.") }
        item { Hint("Your projects and offcuts are stored only on this phone, in the app's private storage. They are not included in cloud backup. If you move to a new phone by direct device transfer, Android may copy them across.") }
        item { Hint("A PDF leaves the app only when you choose to save or share it. The app or person you send it to then controls that copy.") }
        item { Hint("Delete one project or offcut at any time, delete everything below, or uninstall the app. For questions, use the developer email on our Google Play page, where the full policy is also linked.") }
        item { OutlinedButton({ wipe = true }) { Text("Delete all my data") } }
    }
    if (wipe) Confirm("Delete all data?", "All projects and offcuts will be removed from this phone. This cannot be undone.", "Delete all", { wipe = false }) { m.deleteEverything() }
}
