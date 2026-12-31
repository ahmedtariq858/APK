package com.guesttally.app.ui

import android.app.Application
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalResources
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.createSavedStateHandle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavOptionsBuilder
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.toRoute
import com.guesttally.app.R
import com.guesttally.app.di.AppContainer
import com.guesttally.app.domain.GuestFilter
import com.guesttally.app.domain.PlanDetails
import com.guesttally.app.domain.Settings
import com.guesttally.app.pro.ProEvent
import com.guesttally.app.ui.components.rememberFormatter
import java.time.LocalDate
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.Serializable

@Serializable data object OnboardingRoute
@Serializable data class CreateRoute(val first: Boolean)
@Serializable data object HomeRoute
@Serializable data object GuestsRoute
@Serializable data object SeatingRoute
@Serializable data object BudgetRoute
@Serializable data object TasksRoute
@Serializable data class HouseholdRoute(val id: Long)
@Serializable data class HouseholdFormRoute(val planId: Long, val id: Long = 0, val functionId: Long = 0)
@Serializable data class CostRoute(val id: Long)
@Serializable data class CostFormRoute(val planId: Long, val id: Long = 0)
@Serializable data object EventRoute
@Serializable data class FunctionFormRoute(val planId: Long, val id: Long = 0)
@Serializable data object GiftsRoute
@Serializable data object ReminderRoute
@Serializable data object FilesRoute
@Serializable data object ProRoute
@Serializable data object SettingsRoute
@Serializable data object BackupRoute
@Serializable data object HelpRoute
@Serializable data object PrivacyRoute
@Serializable data object AboutRoute
@Serializable data object LicencesRoute

@Composable
fun AppNavigation(container: AppContainer, settings: Settings) {
    val context = LocalContext.current
    val vm = viewModel { PlanViewModel(container.plans, container.settings, createSavedStateHandle()) }
    val settingsVm = viewModel {
        SettingsViewModel(
            container.settings, container.plans, container.backup, context.applicationContext.contentResolver, container.scope, container.scheduler,
        )
    }
    val state by vm.state.collectAsStateWithLifecycle()
    val nav = rememberNavController()
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val host: @Composable () -> Unit = { SnackbarHost(snackbar) }
    val resources = LocalResources.current
    val format = rememberFormatter()

    var today by remember { mutableStateOf(LocalDate.now()) }
    LifecycleResumeEffect(Unit) {
        today = LocalDate.now()
        onPauseOrDispose { }
    }

    fun say(text: String) {
        // A new message replaces the old one instead of waiting in line behind it.
        snackbar.currentSnackbarData?.dismiss()
        scope.launch { snackbar.showSnackbar(text) }
    }
    fun say(text: Int) = say(resources.getString(text))
    // Stops a quick double tap from opening the same screen twice or going back too far.
    fun back() {
        if (nav.previousBackStackEntry != null) nav.popBackStack()
    }
    fun go(route: Any, options: NavOptionsBuilder.() -> Unit = {}) = nav.navigate(route) {
        launchSingleTop = true
        options()
    }
    fun startOver(route: Any) = go(route) { popUpTo(nav.graph.id) { inclusive = true } }
    fun openTab(tab: Tab) = go(tab.route) { popUpTo<HomeRoute> { inclusive = tab == Tab.HOME } }

    LaunchedEffect(vm) { vm.failed.collect { say(R.string.change_failed) } }
    LaunchedEffect(container.pro) {
        container.pro.events.collect { event ->
            say(
                when (event) {
                    ProEvent.BOUGHT -> R.string.pro_thanks
                    ProEvent.PENDING -> R.string.pro_pending
                    ProEvent.FAILED -> R.string.pro_failed
                    ProEvent.RESTORED -> R.string.pro_yours
                    ProEvent.NOTHING_TO_RESTORE -> R.string.pro_nothing
                    ProEvent.NOT_CHECKED -> R.string.pro_unavailable
                },
            )
        }
    }

    if (state == PlanState.Loading && nav.currentBackStackEntry == null) return LoadingScreen()
    // Fixed for this launch: changing the first screen later would reset navigation.
    val start: Any = remember {
        if (!settings.onboarded) OnboardingRoute else if (state == PlanState.NoPlans) CreateRoute(true) else HomeRoute
    }

    /** Shows a screen that needs the open plan, or a short wait while it is being read. */
    @Composable
    fun WithPlan(content: @Composable (PlanDetails) -> Unit) {
        val ready = state as? PlanState.Ready
        if (ready == null) LoadingScreen() else content(ready.details)
        // The last event was just deleted.
        LaunchedEffect(state) { if (vm.state.value == PlanState.NoPlans) startOver(CreateRoute(true)) }
    }
    /** Goes Home once a new or restored event has arrived. Going sooner would look like "no events" for a moment. */
    fun homeWhenReady(then: () -> Unit = {}) {
        scope.launch {
            vm.changeFilter(GuestFilter())
            withTimeoutOrNull(5_000) { vm.state.first { it is PlanState.Ready } }
            startOver(HomeRoute)
            then()
        }
    }

    NavHost(
        nav, start,
        enterTransition = { slideInHorizontally(tween(220)) { it / 12 } + fadeIn(tween(220)) },
        exitTransition = { fadeOut(tween(120)) },
        popEnterTransition = { fadeIn(tween(220)) },
        popExitTransition = { slideOutHorizontally(tween(180)) { it / 12 } + fadeOut(tween(180)) },
    ) {
        val openSettings = { go(SettingsRoute) }
        fun tabs(tab: Tab) = TabFrame(tab, host, ::openTab)

        composable<OnboardingRoute> {
            OnboardingScreen {
                settingsVm.update { it.copy(onboarded = true) }
                startOver(if (state is PlanState.Ready) HomeRoute else CreateRoute(true))
            }
        }
        composable<CreateRoute> { entry ->
            val form = viewModel { CreatePlanViewModel(container.plans, container.settings, createSavedStateHandle()) }
            CreatePlanScreen(form, entry.toRoute<CreateRoute>().first, ::back, { go(BackupRoute) }) { homeWhenReady() }
        }
        composable<HomeRoute> {
            val plans by vm.plans.collectAsStateWithLifecycle()
            WithPlan { details ->
                HomeScreen(
                    details, plans, today,
                    HomeActions(
                        onPlan = { vm.selectPlan(it) },
                        onEvent = { go(EventRoute) },
                        // Events that already exist always stay open. Only adding another one needs Pro.
                        onNewPlan = { go(if (settings.pro) CreateRoute(false) else ProRoute) },
                        onSettings = openSettings,
                        onFunction = {
                            vm.changeFilter(GuestFilter(functionId = it))
                            openTab(Tab.GUESTS)
                        },
                        onTask = { vm.setTaskDone(it.id, !it.done) },
                        onBudget = { openTab(Tab.BUDGET) },
                        onGifts = { go(GiftsRoute) },
                    ),
                    tabs(Tab.HOME),
                )
            }
        }
        composable<GuestsRoute> {
            WithPlan { details ->
                GuestsScreen(
                    details, vm.filter, vm::changeFilter,
                    onAdd = { go(HouseholdFormRoute(details.plan.id, functionId = vm.filter.functionId ?: 0)) },
                    onOpen = { go(HouseholdRoute(it)) },
                    onSettings = openSettings, tabs = tabs(Tab.GUESTS),
                )
            }
        }
        composable<HouseholdRoute> { entry ->
            val id = entry.toRoute<HouseholdRoute>().id
            WithPlan { details ->
                val household = details.households.find { it.id == id } ?: return@WithPlan LaunchedEffect(Unit) { back() }
                HouseholdScreen(
                    details, household,
                    HouseholdActions(
                        onBack = ::back,
                        onEdit = { go(HouseholdFormRoute(details.plan.id, id)) },
                        onDelete = { vm.deleteHousehold(id) { say(R.string.guests_deleted) } },
                        onReply = { function, reply -> vm.setReply(id, function, reply) },
                        onComing = { function, adults, children -> vm.changeComing(id, function, adults, children) { say(R.string.use_not_coming) } },
                        onNoApp = { say(R.string.no_app) },
                    ),
                    host,
                )
            }
        }
        composable<HouseholdFormRoute> { entry ->
            val route = entry.toRoute<HouseholdFormRoute>()
            val form = viewModel {
                HouseholdFormViewModel(route.planId, route.id, route.functionId.takeIf { it != 0L }, container.plans, createSavedStateHandle())
            }
            WithPlan { details ->
                HouseholdFormScreen(form, details, ::back, { another -> if (another) say(R.string.saved_next) else { back(); say(R.string.saved) } }, host)
            }
        }
        composable<SeatingRoute> {
            WithPlan { details ->
                SeatingScreen(
                    details, vm.seatingFunction,
                    SeatingActions(
                        onFunction = vm::showSeatingFor,
                        onGuests = { openTab(Tab.GUESTS) },
                        onSettings = openSettings,
                        onAddTables = { function, count, seats -> vm.addTables(function, count, seats) },
                        onSeats = { table, change -> vm.changeSeats(table, change) },
                        onDeleteTable = { vm.deleteTable(it) { say(R.string.table_deleted) } },
                        onUnseat = { table, household -> vm.unseat(table, household) },
                        onPlace = { table, household, people, over ->
                            vm.place(table.id, household, people) {
                                say(if (over > 0) resources.getString(R.string.placed_over, format.number(over)) else resources.getString(R.string.placed))
                            }
                        },
                    ),
                    tabs(Tab.SEATING),
                )
            }
        }
        composable<BudgetRoute> {
            WithPlan { details ->
                BudgetScreen(
                    details, today,
                    onBudget = { vm.setBudget(details.plan.id, it) },
                    onAdd = { go(CostFormRoute(details.plan.id)) },
                    onOpen = { go(CostRoute(it)) },
                    onSettings = openSettings, tabs = tabs(Tab.BUDGET),
                )
            }
        }
        composable<CostRoute> { entry ->
            val id = entry.toRoute<CostRoute>().id
            WithPlan { details ->
                val cost = details.costs.find { it.id == id } ?: return@WithPlan LaunchedEffect(Unit) { back() }
                CostScreen(
                    cost, details.plan.currency,
                    CostActions(
                        onBack = ::back,
                        onEdit = { go(CostFormRoute(details.plan.id, id)) },
                        onDelete = { vm.deleteCost(cost) { } },
                        onPay = { amount, day -> vm.addPayment(id, amount, day) { say(R.string.payment_added) } },
                        onDeletePayment = { vm.deletePayment(it) },
                    ),
                    host,
                )
            }
        }
        composable<CostFormRoute> { entry ->
            val route = entry.toRoute<CostFormRoute>()
            val form = viewModel { CostFormViewModel(route.planId, route.id, format.bangla, container.plans, createSavedStateHandle()) }
            WithPlan { details -> CostFormScreen(form, details.plan.currency, ::back) { back(); say(R.string.saved) } }
        }
        composable<TasksRoute> {
            WithPlan { details ->
                TasksScreen(
                    details, today,
                    onTick = { vm.setTaskDone(it.id, !it.done) },
                    onSave = { vm.saveTask(details.plan.id, it) { say(R.string.saved) } },
                    onDelete = { vm.deleteTask(it) { } },
                    onSettings = openSettings, tabs = tabs(Tab.TASKS),
                )
            }
        }
        composable<EventRoute> {
            WithPlan { details ->
                EventScreen(
                    details, ::back, { vm.renamePlan(details.plan, it) }, { go(FunctionFormRoute(details.plan.id, it)) },
                    onDelete = {
                        vm.deletePlan(details.plan.id)
                        nav.popBackStack<HomeRoute>(inclusive = false)
                    },
                    snackbar = host,
                )
            }
        }
        composable<FunctionFormRoute> { entry ->
            val route = entry.toRoute<FunctionFormRoute>()
            val form = viewModel { FunctionFormViewModel(route.planId, route.id, container.plans, createSavedStateHandle()) }
            WithPlan { details ->
                FunctionFormScreen(
                    form, canDelete = details.functions.size > 1, onClose = ::back, onDelete = { vm.deleteFunction(route.id) { back() } },
                ) { back(); say(R.string.saved) }
            }
        }
        composable<SettingsRoute> {
            val plan = (state as? PlanState.Ready)?.details?.plan
            SettingsScreen(
                settings, plan,
                onTheme = { theme -> settingsVm.update { it.copy(theme = theme) } },
                onCurrency = { settingsVm.setCurrency(plan?.id, it) },
                links = SettingsLinks(
                    onBack = ::back,
                    onEvent = { go(EventRoute) },
                    onReminders = { go(ReminderRoute) },
                    onFiles = { go(FilesRoute) },
                    onPro = { go(ProRoute) },
                    onBackup = { go(BackupRoute) },
                    onHelp = { go(HelpRoute) },
                    onPrivacy = { go(PrivacyRoute) },
                    onAbout = { go(AboutRoute) },
                ),
            )
        }
        composable<BackupRoute> {
            val backup by settingsVm.backupState.collectAsStateWithLifecycle()
            BackupScreen(backup, settings.lastBackup, state is PlanState.Ready, settingsVm, snackbar, host, ::back) { homeWhenReady { say(R.string.restore_done) } }
        }
        composable<GiftsRoute> {
            WithPlan { details ->
                GiftsScreen(
                    details, ::back,
                    onThank = { vm.setThanked(it.id, !it.thanked) },
                    onSave = { vm.saveGift(details.plan.id, it) { say(R.string.saved) } },
                    onDelete = { vm.deleteGift(it) },
                    snackbar = host,
                )
            }
        }
        composable<ReminderRoute> {
            ReminderScreen(settings.reminderHour, container.notifier, settingsVm::setReminder, { say(R.string.no_app) }, ::back, host)
        }
        composable<FilesRoute> {
            val files = viewModel { FilesViewModel(context.applicationContext as Application, container.plans, container.scope) }
            WithPlan { details -> FilesScreen(details, settings.pro, files, { go(ProRoute) }, { say(it) }, ::back, host) }
        }
        composable<ProRoute> { ProScreen(settings.pro, container.pro, ::back, host) }
        composable<HelpRoute> { HelpScreen({ say(R.string.no_app) }, ::back, host) }
        composable<PrivacyRoute> { PrivacyScreen(::back) }
        composable<AboutRoute> { AboutScreen({ go(LicencesRoute) }, ::back) }
        composable<LicencesRoute> { LicencesScreen(::back) }
    }
}
