package com.kerfwise.cutplanner

import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private val ink = Color(0xFF1B2328)

@Composable
fun CodeBadge(i: Int) = Box(Modifier.defaultMinSize(32.dp, 32.dp).background(Color(partColor(i)), RoundedCornerShape(4.dp)).padding(6.dp, 4.dp), Alignment.Center) {
    Text(partCode(i), color = ink, fontWeight = FontWeight.Bold)
}

@Composable
fun ResultScreen(m: AppModel, p: Project) {
    val plan = m.plan
    val bar = p.material == Material.BAR
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var finish by rememberSaveable { mutableStateOf(false) }
    fun failed() = Toast.makeText(context, "The PDF could not be created. Check your free storage.", Toast.LENGTH_LONG).show()
    val saver = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")) { uri ->
        if (uri != null && plan != null) scope.launch {
            val ok = withContext(Dispatchers.IO) {
                runCatching { context.contentResolver.openOutputStream(uri)!!.use { PlanPdf(p, plan).writeTo(it) } }.isSuccess
            }
            if (ok) Toast.makeText(context, "PDF saved", Toast.LENGTH_SHORT).show() else failed()
        }
    }
    Page("Cutting plan", { m.back() }, bottom = {
        if (plan != null && plan.layouts.isNotEmpty())
            BottomAction(if (p.finished) "Finished, leftovers are in the bin" else "Finish and save leftovers", !p.finished) { finish = true }
    }) {
        if (plan == null) {
            item { Column(Modifier.fillMaxWidth().padding(top = 80.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) { CircularProgressIndicator(); Text("Comparing layouts…") } }
            return@Page
        }
        item {
            Column {
                Text("${plan.layouts.size} ${if (bar) "bar" else "sheet"}${if (plan.layouts.size == 1) "" else "s"}", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
                val cost = plan.layouts.map { p.stock[it.stock] }.filter { !it.isOffcut }.map { it.price }
                Hint("${"%.1f".format(100 - plan.wastePercent)}% of the material becomes parts" + if (cost.isNotEmpty() && cost.all { it != null }) ", cost ${money(cost.sumOf { it!! })}" else "")
            }
        }
        if (plan.unplaced.isNotEmpty()) item {
            Card(colors = CardDefaults.cardColors(MaterialTheme.colorScheme.errorContainer, MaterialTheme.colorScheme.onErrorContainer)) {
                Column(Modifier.fillMaxWidth().padding(14.dp)) {
                    Text("These parts did not fit", fontWeight = FontWeight.SemiBold)
                    plan.unplaced.forEach { (i, n) -> Text("${partCode(i)}  ${p.parts[i].name}, ${p.size(p.parts[i].length, p.parts[i].width)} × $n") }
                    Text("Add more or larger material, or allow the part to be turned.", Modifier.padding(top = 6.dp))
                }
            }
        }
        if (plan.layouts.isNotEmpty()) item {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton({ scope.launch { runCatching { withContext(Dispatchers.IO) { sharePdf(context, p, plan) } }.onFailure { failed() } } }) { Text("Share PDF") }
                OutlinedButton({ runCatching { saver.launch(p.pdfName()) }.onFailure { failed() } }) { Text("Save PDF") }
            }
        }
        itemsIndexed(plan.grouped) { i, (l, n) -> LayoutCard(p, i, l, n) }
        item { Section("Parts") }
        itemsIndexed(p.parts) { i, a ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                CodeBadge(i); Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) { Text(a.name); Hint(p.size(a.length, a.width)) }
                Text("× ${a.qty}", fontWeight = FontWeight.SemiBold)
            }
        }
        item { Hint("Check every measurement on your real material before cutting.") }
    }
    if (finish && plan != null) Confirm("Finish this project?",
        "${plan.layouts.sumOf { it.leftovers.size }} leftover pieces will go into your offcut bin, and any offcuts used here will be taken out.", "Finish", { finish = false }) { m.finish(p, plan) }
}

@Composable
private fun LayoutCard(p: Project, i: Int, l: Layout, n: Int) {
    val s = p.stock[l.stock]
    val bar = p.material == Material.BAR
    var steps by rememberSaveable { mutableStateOf(false) }
    Card(colors = CardDefaults.cardColors(MaterialTheme.colorScheme.surfaceContainerLow)) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row {
                Column(Modifier.weight(1f)) {
                    Text("Layout ${i + 1}: ${s.name}", fontWeight = FontWeight.SemiBold); Hint(p.size(s.length, s.width))
                }
                if (n > 1) Text("Make $n", color = MaterialTheme.colorScheme.secondary, fontWeight = FontWeight.Bold)
            }
            LayoutDrawing(p, l)
            if (l.leftovers.isNotEmpty()) Hint("Leftovers: " + l.leftovers.joinToString("; ") { p.size(it.l, it.w) })
            TextButton({ steps = !steps }, contentPadding = PaddingValues(0.dp)) { Text(if (steps) "Hide cutting steps" else "Show ${l.cuts.size} cutting steps") }
            if (steps) {
                if (l.trim > 0) Text("First trim ${p.unit.format(l.trim)} ${p.unit.label} off ${if (bar) "both ends" else "all four edges"}.")
                l.cuts.forEachIndexed { k, c -> Row { Text("${k + 1}.", Modifier.width(32.dp), fontWeight = FontWeight.SemiBold); Text(p.describe(c), Modifier.weight(1f)) } }
            }
        }
    }
}

@Composable
private fun LayoutDrawing(p: Project, l: Layout) {
    val s = p.stock[l.stock]
    val bar = p.material == Material.BAR
    val measurer = rememberTextMeasurer()
    val spoken = l.placements.groupingBy { it.part }.eachCount().entries.joinToString { "${it.value} of ${partCode(it.key)}" }
    val shape = if (bar) Modifier.height(56.dp) else Modifier.aspectRatio((s.length.toFloat() / s.width).coerceIn(.5f, 12f))
    Canvas(Modifier.fillMaxWidth().then(shape).semantics { contentDescription = "Cutting diagram with $spoken" }) {
        val k = if (bar) size.width / s.length else minOf(size.width / s.length, size.height / s.width)
        val h = if (bar) size.height else s.width * k
        // The dark backing shows through as the saw cuts and trimmed edges.
        drawRect(Color(0xFF5B666D), size = Size(s.length * k, h))
        fun box(r: Rect, c: Color, labels: List<String>) {
            val o = Offset((r.x + l.trim) * k, if (bar) 0f else (r.y + l.trim) * k)
            val z = Size(r.l * k, if (bar) h else r.w * k)
            drawRect(c, o, z)
            drawRect(ink, o, z, style = Stroke(1.dp.toPx()))
            for (t in labels) {
                val m = measurer.measure(t, TextStyle(ink, 12.sp, FontWeight.Bold), maxLines = 1, softWrap = false)
                val pad = 2.dp.toPx()
                if (m.size.width + pad < z.width && m.size.height < z.height) {
                    drawText(m, topLeft = Offset(o.x + (z.width - m.size.width) / 2, o.y + (z.height - m.size.height) / 2)); break
                }
            }
        }
        l.leftovers.forEach { box(it, Color.White, listOf("Leftover")) }
        l.placements.forEach {
            val a = partCode(it.part)
            val size = if (bar) p.unit.format(it.rect.l) else "${p.unit.format(it.rect.l)} × ${p.unit.format(it.rect.w)}"
            box(it.rect, Color(partColor(it.part)), listOf("$a  $size", a))
        }
    }
}
