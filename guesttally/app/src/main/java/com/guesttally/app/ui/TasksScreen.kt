package com.guesttally.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import com.guesttally.app.R
import com.guesttally.app.domain.PlanDetails
import com.guesttally.app.domain.Task
import com.guesttally.app.domain.TaskGroup
import com.guesttally.app.ui.components.CancelAndConfirm
import com.guesttally.app.ui.components.ConfirmDialog
import com.guesttally.app.ui.components.DateField
import com.guesttally.app.ui.components.Empty
import com.guesttally.app.ui.components.IconAction
import com.guesttally.app.ui.components.Muted
import com.guesttally.app.ui.components.SectionTitle
import com.guesttally.app.ui.components.Sheet
import com.guesttally.app.ui.components.TextInput
import com.guesttally.app.ui.components.readableWidth
import com.guesttally.app.ui.components.rememberFormatter
import java.time.LocalDate

/** Tapping the row ticks the task. [onEdit] adds a pencil beside it. */
@Composable
fun TaskRow(task: Task, today: LocalDate, onTick: () -> Unit, modifier: Modifier = Modifier, onEdit: (() -> Unit)? = null) {
    val format = rememberFormatter()
    val late = !task.done && task.dueDate != null && task.dueDate < today
    Column(modifier) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Row(
                Modifier.weight(1f).heightIn(min = 60.dp).toggleable(task.done, role = Role.Checkbox) { onTick() }.padding(vertical = 8.dp),
                Arrangement.spacedBy(14.dp), Alignment.CenterVertically,
            ) {
                Checkbox(task.done, null)
                Column {
                    Text(
                        task.title, style = MaterialTheme.typography.titleMedium,
                        textDecoration = if (task.done) TextDecoration.LineThrough else null,
                    )
                    val date = task.dueDate?.let(format::shortDate) ?: stringResource(R.string.no_date)
                    Text(
                        if (late) stringResource(R.string.overdue_date, date) else date,
                        color = if (late) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant,
                        style = MaterialTheme.typography.bodyMedium,
                    )
                }
            }
            if (onEdit != null) IconAction(R.drawable.ic_edit, stringResource(R.string.edit_task_named, task.title), onClick = onEdit)
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
    }
}

@Composable
fun TasksScreen(
    details: PlanDetails, today: LocalDate, onTick: (Task) -> Unit, onSave: (Task) -> Unit, onDelete: (Long) -> Unit, onSettings: () -> Unit, tabs: TabFrame,
) {
    val format = rememberFormatter()
    // 0 adds a task, any other number edits that task, and null shows no sheet.
    var editing by rememberSaveable { mutableStateOf<Long?>(null) }
    var deleting by rememberSaveable { mutableLongStateOf(0L) }
    val any = details.tasks.isNotEmpty()
    tabs.Show(onSettings = onSettings, add = if (any) R.string.add_task else null, onAdd = { editing = 0 }) { padding ->
        if (!any) {
            Empty(R.string.no_tasks, R.string.no_tasks_text, Modifier.padding(padding)) {
                Button({ editing = 0 }, Modifier.heightIn(min = 48.dp)) { Text(stringResource(R.string.add_first_task)) }
            }
            return@Show
        }
        val groups = remember(details.tasks, today) { details.openTasks().groupBy { TaskGroup.of(it, today) } }
        val done = remember(details.tasks) { details.tasks.filter { it.done } }
        LazyColumn(
            Modifier.fillMaxSize().padding(padding), contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 96.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            item("count") {
                Muted(stringResource(R.string.tasks_done, format.number(done.size), format.number(details.tasks.size)), Modifier.readableWidth())
            }
            fun section(title: Int, tasks: List<Task>) {
                if (tasks.isEmpty()) return
                item(title) { SectionTitle(stringResource(title), Modifier.readableWidth()) }
                items(tasks, { "t" + it.id }) { TaskRow(it, today, { onTick(it) }, Modifier.readableWidth()) { editing = it.id } }
            }
            section(R.string.overdue, groups[TaskGroup.OVERDUE].orEmpty())
            section(R.string.this_week, groups[TaskGroup.THIS_WEEK].orEmpty())
            section(R.string.later, groups[TaskGroup.LATER].orEmpty())
            section(R.string.finished, done)
        }
    }
    editing?.let { id ->
        val task = details.tasks.find { it.id == id }
        if (id == 0L || task != null) {
            TaskSheet(task, { editing = null }, { deleting = id; editing = null }) { onSave(it); editing = null }
        }
    }
    if (deleting != 0L) {
        ConfirmDialog(
            stringResource(R.string.delete_task_title), stringResource(R.string.delete_task_text), stringResource(R.string.delete),
            { onDelete(deleting); deleting = 0 }, { deleting = 0 },
        )
    }
}

@Composable
private fun TaskSheet(task: Task?, onClose: () -> Unit, onDelete: () -> Unit, onSave: (Task) -> Unit) {
    var title by rememberSaveable { mutableStateOf(task?.title.orEmpty()) }
    var day by rememberSaveable { mutableStateOf(task?.dueDate?.toEpochDay()) }
    var checked by rememberSaveable { mutableStateOf(false) }
    Sheet(
        stringResource(if (task == null) R.string.add_task else R.string.edit_task), onClose,
        actions = {
            if (task != null) {
                TextButton(onDelete, Modifier.heightIn(min = 48.dp)) { Text(stringResource(R.string.delete), color = MaterialTheme.colorScheme.error) }
            }
            CancelAndConfirm(stringResource(R.string.save), onClose) {
                if (title.isBlank()) checked = true
                else onSave(Task(task?.id ?: 0, title.trim(), day?.let(LocalDate::ofEpochDay), task?.done ?: false))
            }
        },
    ) {
        TextInput(
            title, stringResource(R.string.what_needs_doing), { title = it },
            error = if (checked && title.isBlank()) stringResource(R.string.enter_name) else null,
        )
        DateField(day, stringResource(R.string.due_date_optional), { day = it })
    }
}
