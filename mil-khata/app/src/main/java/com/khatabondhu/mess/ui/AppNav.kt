package com.khatabondhu.mess.ui

import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Restaurant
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
import com.khatabondhu.mess.AppContainer
import com.khatabondhu.mess.data.ExpenseKind
import com.khatabondhu.mess.ui.screens.DepositEditScreen
import com.khatabondhu.mess.ui.screens.ExpenseEditScreen
import com.khatabondhu.mess.ui.screens.ExpensesScreen
import com.khatabondhu.mess.ui.screens.HomeScreen
import com.khatabondhu.mess.ui.screens.MealsScreen
import com.khatabondhu.mess.ui.screens.MemberDetailScreen
import com.khatabondhu.mess.ui.screens.MemberEditScreen
import com.khatabondhu.mess.ui.screens.MembersScreen
import com.khatabondhu.mess.ui.screens.OnboardingScreen
import com.khatabondhu.mess.ui.screens.ReportScreen
import com.khatabondhu.mess.ui.screens.SettingsScreen
import com.khatabondhu.mess.ui.theme.KhataTheme
import com.khatabondhu.mess.util.Fmt

@Composable
fun MessRoot(container: AppContainer, startRoute: String? = null) {
    val settings by container.settings.state.collectAsStateWithLifecycle()
    SideEffect { if (Fmt.bangla != settings.banglaDigits) Fmt.bangla = settings.banglaDigits }
    KhataTheme(settings.themeMode) {
        // decided once: changing a NavHost's start destination later would reset navigation
        val start = remember { startRoute ?: if (settings.onboarded) Routes.HOME else Routes.ONBOARDING }
        AppNav(start)
    }
}

private data class Tab(val route: String, val label: String, val icon: ImageVector)

private val tabs = listOf(
    Tab(Routes.HOME, "হোম", Icons.Rounded.Home),
    Tab(Routes.MEALS, "মিল", Icons.Rounded.Restaurant),
    Tab(Routes.EXPENSES, "খরচ ও জমা", Icons.AutoMirrored.Rounded.ReceiptLong),
    Tab(Routes.MEMBERS, "সদস্য", Icons.Rounded.Groups),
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
                HomeScreen(
                    onSettings = { nav.navigate(Routes.SETTINGS) },
                    onMeals = { nav.switchTab(Routes.MEALS) },
                    onAddExpense = { nav.navigate(Routes.expense(it)) },
                    onAddDeposit = { nav.navigate(Routes.deposit()) },
                    onReport = { nav.navigate(Routes.REPORT) },
                    onOpenMember = { nav.navigate(Routes.member(it)) },
                    onAddMember = { nav.navigate(Routes.memberEdit()) },
                )
            }
            composable(Routes.MEALS) { MealsScreen(onAddMember = { nav.navigate(Routes.memberEdit()) }) }
            composable(Routes.EXPENSES) {
                ExpensesScreen(
                    onAddExpense = { nav.navigate(Routes.expense(it)) },
                    onEditExpense = { kind, id -> nav.navigate(Routes.expense(kind, id)) },
                    onAddDeposit = { nav.navigate(Routes.deposit()) },
                    onEditDeposit = { nav.navigate(Routes.deposit(it)) },
                )
            }
            composable(Routes.MEMBERS) {
                MembersScreen(onOpenMember = { nav.navigate(Routes.member(it)) }, onAddMember = { nav.navigate(Routes.memberEdit()) })
            }
            composable(Routes.REPORT) {
                ReportScreen(onBack = { nav.popBackStack() }, onOpenMember = { nav.navigate(Routes.member(it)) })
            }
            composable(Routes.SETTINGS) { SettingsScreen(onBack = { nav.popBackStack() }) }
            composable(Routes.MEMBER, arguments = listOf(navArgument("id") { type = NavType.LongType })) {
                val id = it.arguments?.getLong("id") ?: 0L
                MemberDetailScreen(
                    id = id,
                    onBack = { nav.popBackStack() },
                    onEdit = { nav.navigate(Routes.memberEdit(id)) },
                    onAddDeposit = { nav.navigate(Routes.deposit(member = id)) },
                    onAddBazar = { nav.navigate(Routes.expense(ExpenseKind.BAZAR, member = id)) },
                    onEditExpense = { kind, eid -> nav.navigate(Routes.expense(kind, eid)) },
                    onEditDeposit = { nav.navigate(Routes.deposit(it)) },
                )
            }
            composable(Routes.MEMBER_EDIT, arguments = listOf(navArgument("id") { type = NavType.LongType; defaultValue = 0L })) {
                MemberEditScreen(
                    memberId = it.arguments?.getLong("id") ?: 0L,
                    onBack = { nav.popBackStack() },
                    onSaved = { _, _ -> nav.popBackStack() },
                )
            }
            composable(
                Routes.EXPENSE,
                arguments = listOf(
                    navArgument("kind") { type = NavType.IntType; defaultValue = 0 },
                    navArgument("id") { type = NavType.LongType; defaultValue = 0L },
                    navArgument("member") { type = NavType.LongType; defaultValue = 0L },
                ),
            ) {
                ExpenseEditScreen(
                    initialKind = it.arguments?.getInt("kind") ?: 0,
                    expenseId = it.arguments?.getLong("id") ?: 0L,
                    presetMember = it.arguments?.getLong("member") ?: 0L,
                    onBack = { nav.popBackStack() },
                )
            }
            composable(
                Routes.DEPOSIT,
                arguments = listOf(
                    navArgument("id") { type = NavType.LongType; defaultValue = 0L },
                    navArgument("member") { type = NavType.LongType; defaultValue = 0L },
                ),
            ) {
                DepositEditScreen(
                    depositId = it.arguments?.getLong("id") ?: 0L,
                    presetMember = it.arguments?.getLong("member") ?: 0L,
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
