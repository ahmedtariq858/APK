package io.github.ahmedtariq858.coverdate.ui.home

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.github.ahmedtariq858.coverdate.R
import io.github.ahmedtariq858.coverdate.domain.Category
import io.github.ahmedtariq858.coverdate.domain.Item
import io.github.ahmedtariq858.coverdate.domain.ItemStatus
import io.github.ahmedtariq858.coverdate.domain.SortOrder
import io.github.ahmedtariq858.coverdate.ui.components.ChoiceDialog
import io.github.ahmedtariq858.coverdate.ui.components.DateLeaf
import io.github.ahmedtariq858.coverdate.ui.components.IconAction
import io.github.ahmedtariq858.coverdate.ui.components.SectionTitle
import io.github.ahmedtariq858.coverdate.ui.components.label
import io.github.ahmedtariq858.coverdate.ui.components.readableWidth
import io.github.ahmedtariq858.coverdate.ui.components.timeLeftText
import io.github.ahmedtariq858.coverdate.ui.theme.statusColors
import java.time.LocalDate

data class HomeActions(
    val onQuery: (String) -> Unit = {},
    val onStatus: (ItemStatus) -> Unit = {},
    val onCategory: (Category?) -> Unit = {},
    val onSort: (SortOrder) -> Unit = {},
    val onClear: () -> Unit = {},
    val onOpen: (Long) -> Unit = {},
    val onAdd: () -> Unit = {},
    val onSettings: () -> Unit = {},
)

@Composable
fun HomeScreen(state: HomeState, actions: HomeActions, snackbar: @Composable () -> Unit = {}) {
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.app_name)) },
                actions = { IconAction(R.drawable.ic_gear, R.string.settings, onClick = actions.onSettings) },
            )
        },
        floatingActionButton = {
            if (state.hasItems) {
                ExtendedFloatingActionButton(
                    text = { Text(stringResource(R.string.add_item)) },
                    // Material hides this button's text from screen readers, so the icon carries the name.
                    icon = { Icon(painterResource(R.drawable.ic_add), stringResource(R.string.add_item)) },
                    onClick = actions.onAdd,
                    containerColor = MaterialTheme.colorScheme.primary,
                    contentColor = MaterialTheme.colorScheme.onPrimary,
                )
            }
        },
        snackbarHost = snackbar,
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.TopCenter) {
            when {
                state.loading -> LoadingList()
                !state.hasItems -> EmptyHome(actions.onAdd)
                else -> ItemList(state, actions)
            }
        }
    }
}

@Composable
private fun ItemList(state: HomeState, actions: HomeActions) {
    var sorting by rememberSaveable { mutableStateOf(false) }
    val groups = if (state.filter.sort == SortOrder.EXPIRY) state.items.groupBy { it.status(state.today) } else emptyMap()

    LazyColumn(Modifier.readableWidth(), contentPadding = PaddingValues(16.dp, 4.dp, 16.dp, 104.dp)) {
        state.next?.let { next -> item(key = "next") { NextCard(next, state.today) { actions.onOpen(next.id) } } }
        item(key = "counts") {
            Row(Modifier.padding(bottom = 12.dp), Arrangement.spacedBy(8.dp)) {
                CountTile(R.string.status_expired, ItemStatus.EXPIRED, state, actions, Modifier.weight(1f))
                CountTile(R.string.status_soon, ItemStatus.SOON, state, actions, Modifier.weight(1f))
                CountTile(R.string.status_active, ItemStatus.ACTIVE, state, actions, Modifier.weight(1f))
            }
        }
        item(key = "search") { SearchRow(state.filter.query, actions.onQuery) { sorting = true } }
        item(key = "categories") {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                item {
                    FilterChip(
                        state.filter.category == null,
                        { actions.onCategory(null) },
                        { Text(stringResource(R.string.all)) },
                    )
                }
                items(Category.entries) { category ->
                    FilterChip(
                        state.filter.category == category,
                        { actions.onCategory(category) },
                        { Text(stringResource(category.label)) },
                    )
                }
            }
        }
        when {
            state.items.isEmpty() -> item(key = "none") { NoMatches(actions.onClear) }
            state.filter.sort == SortOrder.EXPIRY -> ItemStatus.entries.forEach { status ->
                val group = groups[status].orEmpty()
                if (group.isNotEmpty()) {
                    item(key = "title-$status") { SectionTitle(stringResource(groupTitle(status))) }
                    items(group, key = { it.id }) { ItemRow(it, state.today, actions.onOpen) }
                }
            }
            else -> {
                item(key = "sorted") {
                    val byName = state.filter.sort == SortOrder.NAME
                    SectionTitle(stringResource(if (byName) R.string.sorted_by_name else R.string.sorted_by_newest))
                }
                items(state.items, key = { it.id }) { ItemRow(it, state.today, actions.onOpen) }
            }
        }
    }

    if (sorting) {
        ChoiceDialog(
            title = stringResource(R.string.sort_by),
            options = SortOrder.entries,
            selected = state.filter.sort,
            label = {
                stringResource(
                    when (it) {
                        SortOrder.EXPIRY -> R.string.sort_expiry
                        SortOrder.NAME -> R.string.sort_name
                        SortOrder.NEWEST -> R.string.sort_newest
                    },
                )
            },
            onSelect = {
                actions.onSort(it)
                sorting = false
            },
            onDismiss = { sorting = false },
        )
    }
}

private fun groupTitle(status: ItemStatus) = when (status) {
    ItemStatus.EXPIRED -> R.string.status_expired
    ItemStatus.SOON -> R.string.group_soon
    ItemStatus.ACTIVE -> R.string.status_active
}

@Composable
private fun NextCard(item: Item, today: LocalDate, onClick: () -> Unit) {
    Surface(
        onClick,
        Modifier.fillMaxWidth().padding(bottom = 12.dp),
        shape = RoundedCornerShape(24.dp),
        color = MaterialTheme.colorScheme.primary,
    ) {
        Row(Modifier.padding(18.dp), Arrangement.spacedBy(16.dp), Alignment.CenterVertically) {
            DateLeaf(item.expiryDate, ItemStatus.SOON, large = true)
            Column(Modifier.weight(1f)) {
                Text(stringResource(R.string.next_to_expire), style = MaterialTheme.typography.bodyMedium)
                Text(
                    item.name,
                    style = MaterialTheme.typography.titleLarge,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(timeLeftText(item.expiryDate, today), style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}

@Composable
private fun CountTile(label: Int, status: ItemStatus, state: HomeState, actions: HomeActions, modifier: Modifier) {
    val colors = statusColors(status)
    val quiet = status == ItemStatus.ACTIVE
    val content = if (quiet) MaterialTheme.colorScheme.onSurface else colors.onSoft
    val selected = state.filter.status == status
    Surface(
        selected = selected,
        onClick = { actions.onStatus(status) },
        modifier = modifier.heightIn(min = 60.dp),
        shape = RoundedCornerShape(16.dp),
        color = if (quiet) MaterialTheme.colorScheme.surfaceVariant else colors.soft,
        contentColor = content,
        border = BorderStroke(1.5.dp, if (selected) content else Color.Transparent),
    ) {
        Column(Modifier.padding(10.dp, 8.dp)) {
            Text(
                (state.counts[status] ?: 0).toString(),
                style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.ExtraBold),
            )
            Text(stringResource(label), style = MaterialTheme.typography.bodySmall)
        }
    }
}

@Composable
private fun SearchRow(query: String, onQuery: (String) -> Unit, onSort: () -> Unit) {
    // The field keeps its own text so typing never waits for the list to be filtered.
    var text by rememberSaveable { mutableStateOf(query) }
    LaunchedEffect(query) { if (query != text) text = query }
    val focus = LocalFocusManager.current
    Row(Modifier.padding(bottom = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        TextField(
            value = text,
            onValueChange = {
                text = it
                onQuery(it)
            },
            modifier = Modifier.weight(1f),
            placeholder = { Text(stringResource(R.string.search_items)) },
            leadingIcon = { Icon(painterResource(R.drawable.ic_search), null) },
            trailingIcon = if (text.isEmpty()) {
                null
            } else {
                {
                    IconAction(R.drawable.ic_close, R.string.clear_search) {
                        text = ""
                        onQuery("")
                    }
                }
            },
            singleLine = true,
            shape = CircleShape,
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
            keyboardActions = KeyboardActions(onSearch = { focus.clearFocus() }),
            colors = TextFieldDefaults.colors(
                focusedIndicatorColor = Color.Transparent,
                unfocusedIndicatorColor = Color.Transparent,
                focusedContainerColor = MaterialTheme.colorScheme.surfaceVariant,
                unfocusedContainerColor = MaterialTheme.colorScheme.surfaceVariant,
            ),
        )
        IconAction(R.drawable.ic_sort, R.string.sort, onClick = onSort)
    }
}

@Composable
private fun ItemRow(item: Item, today: LocalDate, onOpen: (Long) -> Unit) {
    Column(Modifier.clickable(role = Role.Button) { onOpen(item.id) }) {
        Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
            DateLeaf(item.expiryDate, item.status(today))
            Column(Modifier.weight(1f)) {
                Text(
                    item.name,
                    style = MaterialTheme.typography.titleMedium,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    stringResource(
                        R.string.row_subtitle,
                        timeLeftText(item.expiryDate, today),
                        stringResource(item.category.label),
                    ),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    style = MaterialTheme.typography.bodyMedium,
                )
            }
        }
        HorizontalDivider()
    }
}

@Composable
private fun NoMatches(onClear: () -> Unit) {
    Column(
        Modifier.fillMaxWidth().padding(top = 32.dp),
        Arrangement.spacedBy(8.dp),
        Alignment.CenterHorizontally,
    ) {
        Text(stringResource(R.string.no_matches), style = MaterialTheme.typography.titleLarge)
        Text(stringResource(R.string.no_matches_text), color = MaterialTheme.colorScheme.onSurfaceVariant)
        FilledTonalButton(onClear) { Text(stringResource(R.string.clear_filters)) }
    }
}

@Composable
private fun EmptyHome(onAdd: () -> Unit) {
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp),
        Arrangement.Center,
        Alignment.CenterHorizontally,
    ) {
        Image(painterResource(R.drawable.art_receipt), null, Modifier.size(230.dp, 210.dp))
        Spacer(Modifier.height(20.dp))
        Text(stringResource(R.string.empty_title), style = MaterialTheme.typography.headlineMedium)
        Text(
            stringResource(R.string.empty_text),
            Modifier.padding(top = 8.dp, bottom = 24.dp),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center,
        )
        Button(onAdd, Modifier.heightIn(min = 48.dp)) {
            Icon(painterResource(R.drawable.ic_add), null)
            Text(stringResource(R.string.add_first_item), Modifier.padding(start = 8.dp))
        }
    }
}

@Composable
private fun LoadingList() {
    val loading = stringResource(R.string.loading)
    val alpha by rememberInfiniteTransition(label = "loading")
        .animateFloat(1f, 0.45f, infiniteRepeatable(tween(900), RepeatMode.Reverse), label = "alpha")
    Column(
        Modifier.readableWidth().padding(16.dp).alpha(alpha).semantics { contentDescription = loading },
        Arrangement.spacedBy(12.dp),
    ) {
        repeat(6) {
            Box(
                Modifier.fillMaxWidth().height(64.dp)
                    .background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(14.dp)),
            )
        }
    }
}
