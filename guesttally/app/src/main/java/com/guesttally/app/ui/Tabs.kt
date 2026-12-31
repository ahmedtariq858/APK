package com.guesttally.app.ui

import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.selectable
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.guesttally.app.R
import com.guesttally.app.ui.components.IconAction
import com.guesttally.app.ui.components.Muted

enum class Tab(val route: Any, @param:StringRes val label: Int, @param:DrawableRes val icon: Int) {
    HOME(HomeRoute, R.string.home, R.drawable.ic_home),
    GUESTS(GuestsRoute, R.string.guests, R.drawable.ic_guests),
    SEATING(SeatingRoute, R.string.seating, R.drawable.ic_seat),
    BUDGET(BudgetRoute, R.string.budget, R.drawable.ic_money),
    TASKS(TasksRoute, R.string.tasks, R.drawable.ic_tasks),
}

/** What the five main screens have in common: the top bar, the tabs and the message area. */
class TabFrame(private val current: Tab, private val snackbar: @Composable () -> Unit, private val onTab: (Tab) -> Unit) {
    @Composable
    fun Show(
        title: @Composable () -> Unit = { Text(stringResource(current.label)) },
        onSettings: () -> Unit,
        @StringRes add: Int? = null,
        onAdd: () -> Unit = {},
        content: @Composable (PaddingValues) -> Unit,
    ) {
        Scaffold(
            topBar = {
                TopAppBar(title, actions = { IconAction(R.drawable.ic_settings, stringResource(R.string.settings), onClick = onSettings) })
            },
            bottomBar = {
                // Five names have to fit side by side, so they stop growing before they would be cut off.
                val density = LocalDensity.current
                CompositionLocalProvider(LocalDensity provides Density(density.density, density.fontScale.coerceAtMost(1.15f))) {
                    NavigationBar {
                        Tab.entries.forEach { tab ->
                            NavigationBarItem(
                                selected = tab == current,
                                onClick = { onTab(tab) },
                                icon = { Icon(painterResource(tab.icon), null) },
                                label = { Text(stringResource(tab.label), maxLines = 1, overflow = TextOverflow.Ellipsis) },
                                colors = NavigationBarItemDefaults.colors(indicatorColor = MaterialTheme.colorScheme.primaryContainer),
                            )
                        }
                    }
                }
            },
            floatingActionButton = {
                if (add != null) {
                    ExtendedFloatingActionButton(
                        onAdd, containerColor = MaterialTheme.colorScheme.primary, contentColor = MaterialTheme.colorScheme.onPrimary,
                    ) {
                        Icon(painterResource(R.drawable.ic_add), null, Modifier.padding(end = 10.dp))
                        Text(stringResource(add))
                    }
                }
            },
            snackbarHost = snackbar,
            content = content,
        )
    }
}

/** One choice in a sheet. */
@Composable
fun OptionRow(text: String, selected: Boolean, subtitle: String? = null, onClick: () -> Unit) {
    Column(Modifier.fillMaxWidth().selectable(selected, role = Role.RadioButton, onClick = onClick)) {
        Row(Modifier.heightIn(min = 56.dp), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f).padding(vertical = 8.dp)) {
                Text(text, style = MaterialTheme.typography.titleMedium)
                if (subtitle != null) Muted(subtitle)
            }
            if (selected) Icon(painterResource(R.drawable.ic_check), null, tint = MaterialTheme.colorScheme.primary)
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
    }
}
