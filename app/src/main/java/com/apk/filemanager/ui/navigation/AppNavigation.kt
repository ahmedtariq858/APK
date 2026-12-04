package com.apk.filemanager.ui.navigation

import android.net.Uri
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.runtime.Composable
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.apk.filemanager.data.Category
import com.apk.filemanager.ui.browser.BrowserScreen
import com.apk.filemanager.ui.category.CategoryScreen
import com.apk.filemanager.ui.home.HomeScreen
import com.apk.filemanager.ui.search.SearchScreen
import com.apk.filemanager.ui.settings.SettingsScreen

private object Routes {
    const val HOME = "home"
    const val BROWSER = "browser?path={path}"
    const val CATEGORY = "category/{name}"
    const val SEARCH = "search?root={root}"
    const val SETTINGS = "settings"

    fun browser(path: String) = "browser?path=${Uri.encode(path)}"
    fun category(c: Category) = "category/${c.name}"
    fun search(root: String?) = if (root == null) "search" else "search?root=${Uri.encode(root)}"
}

private const val DURATION = 300

private fun NavHostController.navigateSingle(route: String) = navigate(route) { launchSingleTop = true }

@Composable
fun AppNavigation() {
    val nav = rememberNavController()
    NavHost(
        navController = nav,
        startDestination = Routes.HOME,
        enterTransition = { slideInHorizontally(tween(DURATION)) { it / 4 } + fadeIn(tween(DURATION)) },
        exitTransition = { slideOutHorizontally(tween(DURATION)) { -it / 8 } + fadeOut(tween(DURATION / 2)) },
        popEnterTransition = { slideInHorizontally(tween(DURATION)) { -it / 8 } + fadeIn(tween(DURATION)) },
        popExitTransition = { slideOutHorizontally(tween(DURATION)) { it / 4 } + fadeOut(tween(DURATION / 2)) + scaleOut(targetScale = 0.98f) },
    ) {
        composable(Routes.HOME) {
            HomeScreen(
                onOpenFolder = { nav.navigateSingle(Routes.browser(it)) },
                onOpenCategory = { c ->
                    if (c == Category.DOWNLOADS) {
                        nav.navigateSingle(
                            Routes.browser(
                                android.os.Environment.getExternalStoragePublicDirectory(
                                    android.os.Environment.DIRECTORY_DOWNLOADS
                                ).absolutePath
                            )
                        )
                    } else {
                        nav.navigateSingle(Routes.category(c))
                    }
                },
                onSearch = { nav.navigateSingle(Routes.search(null)) },
                onSettings = { nav.navigateSingle(Routes.SETTINGS) },
            )
        }
        composable(
            Routes.BROWSER,
            arguments = listOf(navArgument("path") { type = NavType.StringType; nullable = true; defaultValue = null }),
        ) { entry ->
            BrowserScreen(
                startPath = entry.arguments?.getString("path"),
                onBack = { nav.popBackStack() },
                onSearch = { nav.navigateSingle(Routes.search(it)) },
            )
        }
        composable(Routes.CATEGORY, arguments = listOf(navArgument("name") { type = NavType.StringType })) { entry ->
            val category = runCatching { Category.valueOf(entry.arguments?.getString("name").orEmpty()) }
                .getOrDefault(Category.IMAGES)
            CategoryScreen(
                category = category,
                onBack = { nav.popBackStack() },
                onOpenFolder = { nav.navigateSingle(Routes.browser(it)) },
            )
        }
        composable(
            Routes.SEARCH,
            arguments = listOf(navArgument("root") { type = NavType.StringType; nullable = true; defaultValue = null }),
        ) { entry ->
            SearchScreen(
                root = entry.arguments?.getString("root"),
                onBack = { nav.popBackStack() },
                onOpenFolder = { nav.navigateSingle(Routes.browser(it)) },
            )
        }
        composable(Routes.SETTINGS) { SettingsScreen(onBack = { nav.popBackStack() }) }
    }
}
