package io.github.ahmedtariq858.coverdate.ui.components

import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.PressInteraction
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import io.github.ahmedtariq858.coverdate.R
import java.time.LocalDate

private const val DAY_MILLIS = 24 * 60 * 60 * 1000L

/** A date box that opens a calendar. Dates are whole days, counted from 1970. */
@Composable
fun DateField(
    day: Long?,
    label: Int,
    error: String?,
    onChange: (Long) -> Unit,
    onClear: (() -> Unit)? = null,
) {
    var picking by rememberSaveable { mutableStateOf(false) }
    val interactions = remember { MutableInteractionSource() }
    LaunchedEffect(interactions) {
        interactions.interactions.collect { if (it is PressInteraction.Release) picking = true }
    }
    OutlinedTextField(
        day?.let { formatDate(LocalDate.ofEpochDay(it)) }.orEmpty(),
        { },
        Modifier.fillMaxWidth(),
        readOnly = true,
        label = { Text(stringResource(label)) },
        placeholder = { Text(stringResource(R.string.choose_date)) },
        trailingIcon = {
            Row {
                if (onClear != null && day != null) IconAction(R.drawable.ic_close, R.string.clear_date, onClick = onClear)
                IconAction(R.drawable.ic_calendar, R.string.choose_date) { picking = true }
            }
        },
        isError = error != null,
        supportingText = error?.let { { Text(it) } },
        singleLine = true,
        interactionSource = interactions,
        shape = RoundedCornerShape(12.dp),
    )
    if (picking) CalendarDialog(day, onChange) { picking = false }
}

/** One of a pair of equal buttons with an icon. */
@Composable
fun ActionButton(icon: Int, label: Int, modifier: Modifier = Modifier, enabled: Boolean = true, onClick: () -> Unit) {
    FilledTonalButton(onClick, modifier.heightIn(min = 48.dp), enabled = enabled) {
        Icon(painterResource(icon), null)
        Text(stringResource(label), Modifier.padding(start = 8.dp))
    }
}

/** The same choice as a button, for dialogs. Screen readers announce a button instead of a text box. */
@Composable
fun DateButton(day: Long, label: Int, error: String?, onChange: (Long) -> Unit) {
    var picking by rememberSaveable { mutableStateOf(false) }
    Text(stringResource(label), Modifier.padding(bottom = 4.dp), style = MaterialTheme.typography.bodyMedium)
    OutlinedButton(
        { picking = true },
        Modifier.fillMaxWidth().heightIn(min = 52.dp),
        shape = RoundedCornerShape(12.dp),
    ) {
        Text(formatDate(LocalDate.ofEpochDay(day)), Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
        Icon(painterResource(R.drawable.ic_calendar), stringResource(R.string.choose_date))
    }
    if (error != null) {
        Text(
            error,
            Modifier.padding(top = 4.dp).semantics { liveRegion = LiveRegionMode.Polite },
            color = MaterialTheme.colorScheme.error,
            style = MaterialTheme.typography.bodyMedium,
        )
    }
    if (picking) CalendarDialog(day, onChange) { picking = false }
}

@Composable
private fun CalendarDialog(day: Long?, onChange: (Long) -> Unit, onDismiss: () -> Unit) {
    val picker = rememberDatePickerState(
        initialSelectedDateMillis = (day ?: LocalDate.now().toEpochDay()) * DAY_MILLIS,
        yearRange = 1950..2150,
    )
    DatePickerDialog(
        onDismissRequest = { onDismiss() },
        confirmButton = {
            TextButton(
                {
                    // The picker works in UTC midnights, so this is always a whole day.
                    picker.selectedDateMillis?.let { onChange(Math.floorDiv(it, DAY_MILLIS)) }
                    onDismiss()
                },
                enabled = picker.selectedDateMillis != null,
            ) { Text(stringResource(R.string.ok)) }
        },
        dismissButton = { TextButton({ onDismiss() }) { Text(stringResource(R.string.cancel)) } },
    ) { DatePicker(picker) }
}
