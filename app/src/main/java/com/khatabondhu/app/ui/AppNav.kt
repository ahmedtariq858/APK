package com.khatabondhu.app.ui

import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.BarChart
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.khatabondhu.app.AppContainer
import com.khatabondhu.app.ui.screens.CashEditScreen
import com.khatabondhu.app.ui.screens.CashbookScreen
import com.khatabondhu.app.ui.screens.DashboardScreen
import com.khatabondhu.app.ui.screens.EntryEditScreen
import com.khatabondhu.app.ui.screens.LockScreen
import com.khatabondhu.app.ui.screens.OnboardingScreen
import com.khatabondhu.app.ui.screens.PartiesScreen
import com.khatabondhu.app.ui.screens.PartyDetailScreen
import com.khatabondhu.app.ui.screens.PartyEditScreen
import com.khatabondhu.app.ui.screens.ReportsScreen
import com.khatabondhu.app.ui.screens.SettingsScreen
import com.khatabondhu.app.ui.theme.KhataTheme
import com.khatabondhu.app.util.Fmt

@Composable
fun KhataRoot(container: AppContainer, startRoute: String? = null) {
    val settings by container.settings.state.collectAsStateWithLifecycle()
    val locked by container.locked.collectAsStateWithLifecycle()
    SideEffect { if (Fmt.bangla != settings.banglaDigits) Fmt.bangla = settings.banglaDigits }
    KhataTheme(settings.themeMode) {
        Box(Modifier.fillMaxSize()) {
            // decided once: changing a NavHost's start destination later would reset navigation
            val start = remember { startRoute ?: if (settings.onboarded) Routes.HOME else Routes.ONBOARDING }
            AppNav(start)
            if (locked && settings.hasPin) LockScreen(onUnlocked = { container.locked.value = false })
        }
    }
}

private data class Tab(val route: String, val label: String, val icon: ImageVector)

private val tabs = listOf(
    Tab(Routes.HOME, "হোম", Icons.Rounded.Home),
    Tab(Routes.PARTIES, "বাকির খাতা", Icons.AutoMirrored.Rounded.MenuBook),
    Tab(Routes.CASHBOOK, "ক্যাশবই", Icons.Rounded.AccountBalanceWallet),
    Tab(Routes.REPORTS, "রিপোর্ট", Icons.Rounded.BarChart),
)

@Composable
fun AppNav(start: String) {
    val nav = rememberNavController()
    val entry by nav.currentBackStackEntryAsState()
    val route = entry?.destination?.route

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        bottomBar = { if (route in Routes.topLevel) BottomBar(nav, route) },
    ) { pad ->
        NavHost(
            nav, startDestination = start, modifier = Modifier.padding(pad),
            enterTransition = { fadeIn() + slideInHorizontally { it / 10 } },
            exitTransition = { fadeOut() },
            popEnterTransition = { fadeIn() },
            popExitTransition = { fadeOut() + slideOutHorizontally { it / 10 } },
        ) {
            composable(Routes.ONBOARDING) {
                OnboardingScreen(onDone = {
                    nav.navigate(Routes.HOME) { popUpTo(Routes.ONBOARDING) { inclusive = true } }
                })
            }
            composable(Routes.HOME) {
                DashboardScreen(
                    onSettings = { nav.navigate(Routes.SETTINGS) },
                    onAddCash = { nav.navigate(Routes.cash(it)) },
                    onAddParty = { nav.navigate(Routes.partyEdit(it)) },
                    onOpenParty = { nav.navigate(Routes.party(it)) },
                    onOpenParties = { nav.switchTab(Routes.PARTIES) },
                    onOpenActivity = { nav.openActivity(it) },
                    onOpenCashbook = { nav.switchTab(Routes.CASHBOOK) },
                )
            }
            composable(Routes.PARTIES) {
                PartiesScreen(
                    onOpenParty = { nav.navigate(Routes.party(it)) },
                    onAddParty = { nav.navigate(Routes.partyEdit(it)) },
                )
            }
            composable(Routes.CASHBOOK) {
                CashbookScreen(onAddCash = { nav.navigate(Routes.cash(it)) }, onOpenActivity = { nav.openActivity(it) })
            }
            composable(Routes.REPORTS) {
                ReportsScreen(onOpenParty = { nav.navigate(Routes.party(it)) })
            }
            composable(Routes.SETTINGS) { SettingsScreen(onBack = { nav.popBackStack() }) }
            composable(Routes.PARTY, arguments = listOf(navArgument("id") { type = NavType.LongType })) {
                val id = it.arguments?.getLong("id") ?: 0L
                PartyDetailScreen(
                    partyId = id,
                    onBack = { nav.popBackStack() },
                    onEditParty = { nav.navigate(Routes.partyEdit(0, id)) },
                    onAddEntry = { kind -> nav.navigate(Routes.entry(id, kind)) },
                    onEditEntry = { eid, kind -> nav.navigate(Routes.entry(id, kind, eid)) },
                )
            }
            composable(
                Routes.PARTY_EDIT,
                arguments = listOf(
                    navArgument("type") { type = NavType.IntType; defaultValue = 0 },
                    navArgument("id") { type = NavType.LongType; defaultValue = 0L },
                ),
            ) {
                val id = it.arguments?.getLong("id") ?: 0L
                PartyEditScreen(
                    initialType = it.arguments?.getInt("type") ?: 0,
                    partyId = id,
                    onBack = { nav.popBackStack() },
                    onSaved = { newId, isNew ->
                        if (isNew) nav.navigate(Routes.party(newId)) { popUpTo(Routes.PARTY_EDIT) { inclusive = true } }
                        else nav.popBackStack()
                    },
                )
            }
            composable(
                Routes.ENTRY,
                arguments = listOf(
                    navArgument("partyId") { type = NavType.LongType },
                    navArgument("kind") { type = NavType.IntType; defaultValue = 0 },
                    navArgument("id") { type = NavType.LongType; defaultValue = 0L },
                ),
            ) {
                EntryEditScreen(
                    partyId = it.arguments?.getLong("partyId") ?: 0L,
                    initialKind = it.arguments?.getInt("kind") ?: 0,
                    entryId = it.arguments?.getLong("id") ?: 0L,
                    onBack = { nav.popBackStack() },
                )
            }
            composable(
                Routes.CASH,
                arguments = listOf(
                    navArgument("kind") { type = NavType.IntType; defaultValue = 0 },
                    navArgument("id") { type = NavType.LongType; defaultValue = 0L },
                ),
            ) {
                CashEditScreen(
                    initialKind = it.arguments?.getInt("kind") ?: 0,
                    entryId = it.arguments?.getLong("id") ?: 0L,
                    onBack = { nav.popBackStack() },
                )
            }
        }
    }
}

private fun NavHostController.switchTab(route: String) = navigate(route) {
    popUpTo(graph.findStartDestination().id) { saveState = true }
    launchSingleTop = true
    restoreState = true
}

private fun NavHostController.openActivity(a: ActivityItem) {
    when {
        a.partyId != null -> navigate(Routes.party(a.partyId))
        a.cashId != null -> navigate(Routes.cash(if (a.type == TxType.SALE) 0 else 1, a.cashId))
    }
}

@Composable
private fun BottomBar(nav: NavHostController, current: String?) {
    NavigationBar(containerColor = MaterialTheme.colorScheme.surfaceContainerLowest, tonalElevation = 0.dp) {
        tabs.forEach { t ->
            NavigationBarItem(
                selected = current == t.route,
                onClick = { if (current != t.route) nav.switchTab(t.route) },
                icon = { Icon(t.icon, t.label) },
                label = { Text(t.label, style = MaterialTheme.typography.labelMedium) },
                colors = NavigationBarItemDefaults.colors(
                    selectedIconColor = MaterialTheme.colorScheme.primary,
                    selectedTextColor = MaterialTheme.colorScheme.primary,
                    indicatorColor = MaterialTheme.colorScheme.primaryContainer,
                ),
            )
        }
    }
}
