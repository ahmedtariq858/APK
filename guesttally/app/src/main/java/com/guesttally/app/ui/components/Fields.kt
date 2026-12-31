package com.guesttally.app.ui.components

import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.PressInteraction
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TimeInput
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.material3.rememberTimePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.guesttally.app.R
import java.time.LocalDate

private const val DAY_MILLIS = 24 * 60 * 60 * 1000L
private val fieldShape = RoundedCornerShape(12.dp)

@Composable
fun TextInput(
    value: String,
    label: String,
    onChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    error: String? = null,
    placeholder: String? = null,
    maxLength: Int = 100,
    keyboard: KeyboardType = KeyboardType.Text,
    singleLine: Boolean = true,
) {
    OutlinedTextField(
        value, { onChange(it.take(maxLength)) }, modifier.fillMaxWidth().padding(top = 8.dp),
        label = { Text(label) },
        placeholder = placeholder?.let { { Text(it) } },
        isError = error != null,
        supportingText = error?.let { { Text(it) } },
        singleLine = singleLine,
        shape = fieldShape,
        keyboardOptions = KeyboardOptions(
            capitalization = if (keyboard == KeyboardType.Text) KeyboardCapitalization.Sentences else KeyboardCapitalization.None,
            keyboardType = keyboard,
            imeAction = if (singleLine) ImeAction.Next else ImeAction.Default,
        ),
    )
}

/** For amounts. Uses the phone's normal number keys, and Bangla digits are accepted too. */
@Composable
fun MoneyInput(value: String, label: String, error: String?, onChange: (String) -> Unit) =
    TextInput(value, label, onChange, error = error, maxLength = 20, keyboard = KeyboardType.Decimal)

@Composable
private fun PickerField(value: String, label: String, onPick: () -> Unit, onClear: (() -> Unit)?) {
    val interactions = remember { MutableInteractionSource() }
    LaunchedEffect(interactions) {
        interactions.interactions.collect { if (it is PressInteraction.Release) onPick() }
    }
    OutlinedTextField(
        value, { }, Modifier.fillMaxWidth().padding(top = 8.dp),
        readOnly = true,
        label = { Text(label) },
        trailingIcon = {
            Row {
                if (onClear != null) IconAction(R.drawable.ic_close, stringResource(R.string.clear_field, label), onClick = onClear)
                IconAction(R.drawable.ic_calendar, stringResource(R.string.choose_field, label), onClick = onPick)
            }
        },
        singleLine = true,
        interactionSource = interactions,
        shape = fieldShape,
    )
}

/** Opens a calendar. The day is counted from 1970. */
@Composable
fun DateField(day: Long?, label: String, onChange: (Long?) -> Unit, required: Boolean = false) {
    var picking by rememberSaveable { mutableStateOf(false) }
    val format = rememberFormatter()
    PickerField(
        day?.let { format.fullDate(LocalDate.ofEpochDay(it)) }.orEmpty(), label, { picking = true },
        if (required || day == null) null else ({ onChange(null) }),
    )
    if (picking) {
        val picker = rememberDatePickerState((day ?: LocalDate.now().toEpochDay()) * DAY_MILLIS, yearRange = 2000..2100)
        DatePickerDialog(
            onDismissRequest = { picking = false },
            confirmButton = {
                TextButton(
                    {
                        // The picker works in UTC midnights, so this is always a whole day.
                        picker.selectedDateMillis?.let { onChange(Math.floorDiv(it, DAY_MILLIS)) }
                        picking = false
                    },
                    enabled = picker.selectedDateMillis != null,
                ) { Text(stringResource(R.string.ok)) }
            },
            dismissButton = { TextButton({ picking = false }) { Text(stringResource(R.string.cancel)) } },
        ) { DatePicker(picker) }
    }
}

@Composable
fun TimeField(minute: Int?, label: String, onChange: (Int?) -> Unit) {
    var picking by rememberSaveable { mutableStateOf(false) }
    val format = rememberFormatter()
    PickerField(minute?.let(format::time).orEmpty(), label, { picking = true }, if (minute == null) null else ({ onChange(null) }))
    if (picking) {
        val start = minute ?: (18 * 60)
        val picker = rememberTimePickerState(start / 60, start % 60)
        AlertDialog(
            onDismissRequest = { picking = false },
            title = { Text(label) },
            text = { TimeInput(picker, Modifier.verticalScroll(rememberScrollState())) },
            confirmButton = {
                TextButton({ onChange(picker.hour * 60 + picker.minute); picking = false }) { Text(stringResource(R.string.ok)) }
            },
            dismissButton = { TextButton({ picking = false }) { Text(stringResource(R.string.cancel)) } },
        )
    }
}
