package io.github.ahmedtariq858.coverdate.ui

import android.Manifest
import android.content.Intent
import android.os.Build
import android.provider.Settings as AndroidSettings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.createSavedStateHandle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavHostController
import androidx.navigation.NavOptionsBuilder
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.toRoute
import io.github.ahmedtariq858.coverdate.CoverDateApp
import io.github.ahmedtariq858.coverdate.R
import io.github.ahmedtariq858.coverdate.ui.claim.ClaimScreen
import io.github.ahmedtariq858.coverdate.ui.claim.ClaimViewModel
import io.github.ahmedtariq858.coverdate.ui.components.formatDate
import io.github.ahmedtariq858.coverdate.ui.lock.phoneHasScreenLock
import io.github.ahmedtariq858.coverdate.ui.lock.rememberAuthenticator
import io.github.ahmedtariq858.coverdate.ui.detail.DetailScreen
import io.github.ahmedtariq858.coverdate.ui.detail.DetailState
import io.github.ahmedtariq858.coverdate.ui.detail.DetailViewModel
import io.github.ahmedtariq858.coverdate.ui.detail.PhotoViewerScreen
import io.github.ahmedtariq858.coverdate.ui.edit.EditScreen
import io.github.ahmedtariq858.coverdate.ui.edit.EditViewModel
import io.github.ahmedtariq858.coverdate.ui.home.HomeActions
import io.github.ahmedtariq858.coverdate.ui.home.HomeScreen
import io.github.ahmedtariq858.coverdate.ui.home.HomeViewModel
import io.github.ahmedtariq858.coverdate.ui.info.AboutScreen
import io.github.ahmedtariq858.coverdate.ui.info.HelpScreen
import io.github.ahmedtariq858.coverdate.ui.info.LicencesScreen
import io.github.ahmedtariq858.coverdate.ui.info.PrivacyScreen
import io.github.ahmedtariq858.coverdate.ui.onboarding.OnboardingScreen
import io.github.ahmedtariq858.coverdate.ui.settings.BackupScreen
import io.github.ahmedtariq858.coverdate.ui.settings.SettingsLinks
import io.github.ahmedtariq858.coverdate.ui.settings.SettingsScreen
import io.github.ahmedtariq858.coverdate.ui.settings.SettingsViewModel
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import java.time.LocalDate

@Serializable data object Onboarding
@Serializable data object Home
@Serializable data class Detail(val id: Long)
@Serializable data class Edit(val id: Long = 0)
@Serializable data class Photos(val id: Long, val index: Int)
@Serializable data class Claim(val id: Long)
@Serializable data object SettingsHome
@Serializable data object Backup
@Serializable data object Help
@Serializable data object Privacy
@Serializable data object About
@Serializable data object Licences

@Composable
fun AppNavigation(
    app: CoverDateApp,
    showOnboarding: Boolean,
    openItem: Long?,
    onItemOpened: () -> Unit,
    nav: NavHostController = rememberNavController(),
) {
    val container = app.container
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val host: @Composable () -> Unit = { SnackbarHost(snackbar) }
    val resources = LocalResources.current
    val savedText = stringResource(R.string.item_saved)
    val deletedText = stringResource(R.string.item_deleted)
    // Fixed for this launch: changing the start screen later would reset navigation.
    val start: Any = remember { if (showOnboarding) Onboarding else Home }

    var today by remember { mutableStateOf(LocalDate.now()) }
    var canNotify by remember { mutableStateOf(container.notifier.canNotify()) }
    LifecycleResumeEffect(Unit) {
        today = LocalDate.now()
        canNotify = container.notifier.canNotify()
        onPauseOrDispose { }
    }
    val openNotificationSettings = rememberNotificationSwitch(app) { canNotify = container.notifier.canNotify() }

    LaunchedEffect(openItem) {
        if (openItem != null) {
            nav.navigate(Detail(openItem)) {
                popUpTo<Home>()
                launchSingleTop = true
            }
            onItemOpened()
        }
    }

    // Stops a quick double tap from opening the same screen twice or going back too far.
    fun back() {
        if (nav.previousBackStackEntry != null) nav.popBackStack()
    }
    fun showFailed() {
        scope.launch { snackbar.showSnackbar(resources.getString(R.string.change_failed)) }
    }
    fun go(route: Any, options: NavOptionsBuilder.() -> Unit = {}) = nav.navigate(route) {
        launchSingleTop = true
        options()
    }

    NavHost(
        nav,
        start,
        enterTransition = { slideInHorizontally(tween(220)) { it / 12 } + fadeIn(tween(220)) },
        exitTransition = { fadeOut(tween(120)) },
        popEnterTransition = { fadeIn(tween(220)) },
        popExitTransition = { slideOutHorizontally(tween(180)) { it / 12 } + fadeOut(tween(180)) },
    ) {
        composable<Onboarding> {
            OnboardingScreen {
                scope.launch { container.settings.update { it.copy(onboarded = true) } }
                go(Home) { popUpTo<Onboarding> { inclusive = true } }
            }
        }
        composable<Home> {
            val vm = viewModel { HomeViewModel(container.items, createSavedStateHandle()) }
            val state by vm.state.collectAsStateWithLifecycle()
            LaunchedEffect(today) { vm.refreshToday() }
            val actions = remember(vm) {
                HomeActions(
                    onQuery = vm::setQuery,
                    onStatus = vm::toggleStatus,
                    onCategory = vm::setCategory,
                    onSort = vm::setSort,
                    onClear = vm::clearFilters,
                    onOpen = { go(Detail(it)) },
                    onAdd = { go(Edit()) },
                    onSettings = { go(SettingsHome) },
                )
            }
            HomeScreen(state, vm.searchText, actions, host)
        }
        composable<Detail> { entry ->
            val id = entry.toRoute<Detail>().id
            val vm = viewModel { DetailViewModel(id, container.items) }
            val state by vm.state.collectAsStateWithLifecycle()
            DetailScreen(
                state = state,
                today = today,
                photoStore = container.photos,
                notificationsOff = !canNotify,
                onBack = ::back,
                onEdit = { go(Edit(id)) },
                onRenew = { date ->
                    vm.renew(date, ::showFailed) {
                        container.notifier.cancel(id)
                        scope.launch { snackbar.showSnackbar(resources.getString(R.string.renewed_until, formatDate(date))) }
                    }
                },
                onClaim = { go(Claim(id)) },
                onDelete = {
                    vm.delete(::showFailed) {
                        container.notifier.cancel(id)
                        nav.popBackStack<Home>(inclusive = false)
                        scope.launch { snackbar.showSnackbar(deletedText) }
                    }
                },
                onPhoto = { go(Photos(id, it)) },
                onTurnOnNotifications = openNotificationSettings,
                snackbar = host,
            )
        }
        composable<Claim> { entry ->
            val id = entry.toRoute<Claim>().id
            val detail = viewModel { DetailViewModel(id, container.items) }
            val vm = viewModel { ClaimViewModel(container.claimPack) }
            val state by detail.state.collectAsStateWithLifecycle()
            ClaimScreen((state as? DetailState.Ready)?.item, vm, container.photos, ::back)
        }
        composable<Photos> { entry ->
            val route = entry.toRoute<Photos>()
            val vm = viewModel { DetailViewModel(route.id, container.items) }
            val state by vm.state.collectAsStateWithLifecycle()
            val photos = (state as? DetailState.Ready)?.item?.photos.orEmpty()
            PhotoViewerScreen(photos, route.index, container.photos, ::back)
        }
        composable<Edit> { entry ->
            val id = entry.toRoute<Edit>().id
            val vm = viewModel {
                EditViewModel(id, container.items, container.settings, container.photos, createSavedStateHandle(), app.scope)
            }
            val state by vm.state.collectAsStateWithLifecycle()
            val finish = { savedId: Long ->
                go(Detail(savedId)) { popUpTo<Home>() }
                scope.launch { snackbar.showSnackbar(savedText) }
                Unit
            }
            val askPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {
                canNotify = container.notifier.canNotify()
                vm.state.value.savedId?.let(finish)
            }
            LaunchedEffect(state.savedId) {
                val savedId = state.savedId ?: return@LaunchedEffect
                val wantsReminder = state.draft?.let { it.reminders.isNotEmpty() && it.end?.isBefore(today) == false } == true
                val asked = container.settings.settings.first().askedForNotifications
                if (wantsReminder && !asked && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                    !container.notifier.hasPermission()
                ) {
                    container.settings.update { it.copy(askedForNotifications = true) }
                    askPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
                } else {
                    finish(savedId)
                }
            }
            EditScreen(state, vm, container.photos, today, ::back)
        }
        composable<SettingsHome> {
            val vm = settingsViewModel(app)
            val settings by vm.settings.collectAsStateWithLifecycle()
            var needsPhoneLock by rememberSaveable { mutableStateOf(false) }
            // Asked both to turn it on and off, so someone holding the phone cannot switch it off.
            val switchLock = rememberAuthenticator {
                container.lock.unlock()
                vm.update { it.copy(appLock = !it.appLock) }
            }
            if (needsPhoneLock) {
                AlertDialog(
                    onDismissRequest = { needsPhoneLock = false },
                    title = { Text(stringResource(R.string.app_lock_needs_title)) },
                    text = { Text(stringResource(R.string.app_lock_needs_text)) },
                    confirmButton = { TextButton({ needsPhoneLock = false }) { Text(stringResource(R.string.ok)) } },
                )
            }
            settings?.let {
                SettingsScreen(
                    settings = it,
                    notificationsOn = canNotify,
                    update = vm::update,
                    onHour = vm::setReminderHour,
                    links = SettingsLinks(
                        onNotifications = openNotificationSettings,
                        onAppLock = {
                            if (!it.appLock && !phoneHasScreenLock(app)) needsPhoneLock = true else switchLock()
                        },
                        onBackup = { go(Backup) },
                        onHelp = { go(Help) },
                        onPrivacy = { go(Privacy) },
                        onAbout = { go(About) },
                    ),
                    onBack = ::back,
                )
            }
        }
        composable<Backup> {
            val vm = settingsViewModel(app)
            val settings by vm.settings.collectAsStateWithLifecycle()
            val state by vm.backupState.collectAsStateWithLifecycle()
            val count by vm.itemCount.collectAsStateWithLifecycle()
            BackupScreen(state, settings?.lastBackup, count, vm::export, vm::restore, vm::messageShown, ::back)
        }
        composable<Help> { HelpScreen(::back) }
        composable<Privacy> { PrivacyScreen(::back) }
        composable<About> { AboutScreen({ go(Licences) }, ::back) }
        composable<Licences> { LicencesScreen(::back) }
    }
}

@Composable
private fun settingsViewModel(app: CoverDateApp): SettingsViewModel = viewModel {
    with(app.container) { SettingsViewModel(settings, backup, items, app.contentResolver, scheduler, app.scope) }
}

/**
 * Asks for the notification permission the first time. After that Android no longer shows the
 * question reliably, so it opens the app's page in the phone settings instead.
 */
@Composable
private fun rememberNotificationSwitch(app: CoverDateApp, onChange: () -> Unit): () -> Unit {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { onChange() }
    return {
        scope.launch {
            val asked = app.container.settings.settings.first().askedForNotifications
            if (!asked && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !app.container.notifier.hasPermission()) {
                app.container.settings.update { it.copy(askedForNotifications = true) }
                ask.launch(Manifest.permission.POST_NOTIFICATIONS)
            } else {
                context.startActivity(
                    Intent(AndroidSettings.ACTION_APP_NOTIFICATION_SETTINGS)
                        .putExtra(AndroidSettings.EXTRA_APP_PACKAGE, context.packageName),
                )
            }
        }
    }
}
