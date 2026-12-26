package com.kerfwise.cutplanner

import android.app.Application
import android.util.AtomicFile
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

/** Keeps all data in one private JSON file. Writes outlive the screen so nothing is lost on exit. */
class App : Application() {
    private val file by lazy { AtomicFile(File(filesDir, "kerfwise.json")) }
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO.limitedParallelism(1))
    /** Read from disk once per process, so reopening the screen can never race a pending save. */
    var current: AppData? = null; private set
    var saveFailed by mutableStateOf(false)

    fun data(): AppData = current ?: load().also { current = it }

    fun load(): AppData {
        if (!file.baseFile.exists()) return AppData()
        return try {
            Json.decode(file.readFully().decodeToString())
        } catch (_: Exception) {
            // Keep the unreadable file for recovery instead of overwriting it.
            file.baseFile.copyTo(File(filesDir, "kerfwise-damaged.json"), overwrite = true)
            AppData()
        }
    }

    fun save(data: AppData) {
        current = data
        scope.launch {
            saveFailed = try {
                val out = file.startWrite()
                try { out.write(Json.encode(data).encodeToByteArray()); file.finishWrite(out) }
                catch (e: Exception) { file.failWrite(out); throw e }
                false
            } catch (_: Exception) { true }
        }
    }

    fun deleteEverything() {
        current = AppData()
        scope.launch {
            file.delete()
            File(filesDir, "kerfwise-damaged.json").delete()
            File(cacheDir, "shared").deleteRecursively()
        }
    }
}

sealed interface Screen {
    data object Home : Screen
    data object About : Screen
    data class Edit(val id: String) : Screen
    data class Result(val id: String) : Screen
}

const val MAX_PIECES = 1500

class AppModel(app: Application) : AndroidViewModel(app) {
    private val store = app as App
    var data by mutableStateOf(store.data()); private set
    var screen by mutableStateOf<Screen>(Screen.Home); private set
    var plan by mutableStateOf<Plan?>(null); private set
    val saveFailed get() = store.saveFailed
    private var job: Job? = null

    fun project(id: String) = data.projects.find { it.id == id }

    fun open(s: Screen) {
        job?.cancel(); plan = null
        screen = s
        if (s is Screen.Result) {
            val p = project(s.id) ?: return
            job = viewModelScope.launch { plan = withContext(Dispatchers.Default) { Optimizer(p).solve() } }
        }
    }

    fun back() = open(when (val s = screen) { is Screen.Result -> Screen.Edit(s.id); else -> Screen.Home })

    private fun change(d: AppData) { data = d; store.save(d) }

    fun put(p: Project) {
        val n = p.copy(updated = System.currentTimeMillis(), finished = false)
        change(data.copy(projects = listOf(n) + data.projects.filter { it.id != p.id }))
    }

    fun deleteProject(id: String) = change(data.copy(projects = data.projects.filter { it.id != id }))

    fun putOffcut(o: Offcut) = change(data.copy(offcuts = listOf(o) + data.offcuts.filter { it.id != o.id }))
    fun deleteOffcut(id: String) = change(data.copy(offcuts = data.offcuts.filter { it.id != id }))

    /** Takes used offcuts out of the bin and stores this job's new leftovers. Safe to repeat. */
    fun finish(p: Project, plan: Plan) {
        val used = plan.layouts.mapNotNull { p.stock[it.stock].binId }.toSet()
        val new = plan.layouts.flatMap { l ->
            l.leftovers.map { r -> Offcut(material = p.material, label = p.stock[l.stock].name, length = r.l, width = r.w, fromProject = p.id) }
        }
        change(data.copy(
            projects = data.projects.map { if (it.id == p.id) it.copy(finished = true) else it },
            offcuts = new + data.offcuts.filter { it.id !in used && it.fromProject != p.id },
        ))
    }

    fun deleteEverything() { data = AppData(); store.deleteEverything(); open(Screen.Home) }

    fun addExample() {
        val mm = PER_MM
        val p = Project(
            name = "Example: bookshelf", material = Material.SHEET, unit = LengthUnit.MM, kerf = 3 * mm, trim = 5 * mm,
            stock = listOf(Stock(name = "18 mm plywood", length = 2440 * mm, width = 1220 * mm)),
            parts = listOf(
                Part(name = "Side", length = 1800 * mm, width = 300 * mm, qty = 2, canRotate = false),
                Part(name = "Shelf", length = 764 * mm, width = 290 * mm, qty = 4, canRotate = false),
                Part(name = "Top", length = 800 * mm, width = 300 * mm, qty = 1, canRotate = false),
                Part(name = "Kick board", length = 764 * mm, width = 80 * mm, qty = 2),
                Part(name = "Drawer front", length = 376 * mm, width = 180 * mm, qty = 2),
            ),
        )
        put(p); open(Screen.Edit(p.id))
    }
}
