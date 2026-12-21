package com.khatabondhu.mess

import androidx.activity.ComponentActivity
import androidx.compose.ui.test.SemanticsNodeInteractionsProvider
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.test.core.app.ApplicationProvider
import com.github.takahirom.roborazzi.captureRoboImage
import com.khatabondhu.mess.data.AppDatabase
import com.khatabondhu.mess.ui.MessRoot
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/**
 * Renders the real app UI with demo data and saves PNGs (1080x1920) to play-store/screenshots/raw.
 * Run:  ./gradlew :app:recordRoborazziDebug --tests '*ScreenshotTest*'
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w360dp-h640dp-xxhdpi")
class ScreenshotTest {
    @get:Rule val rule = createAndroidComposeRule<ComponentActivity>()

    private val app = ApplicationProvider.getApplicationContext<MessApp>()
    private val out = File(System.getProperty("user.dir"), "../play-store/screenshots/raw").apply { mkdirs() }

    @Before fun setUp() {
        app.container = AppContainer(app, AppDatabase.inMemory(app))
    }

    private fun seed(dark: Boolean = false) {
        DemoData.seed(app.container.repo)
        app.container.settings.update {
            it.copy(onboarded = true, messName = "আল-আমিন ছাত্রাবাস", managerName = "তানভীর আহমেদ", managerPhone = "01800000301", themeMode = if (dark) 2 else 1)
        }
    }

    private fun SemanticsNodeInteractionsProvider.waitText(t: String) =
        rule.waitUntil(10_000) { rule.onAllNodesWithText(t, substring = true).fetchSemanticsNodes().isNotEmpty() }

    private fun click(t: String) { rule.waitText(t); rule.onAllNodesWithText(t).onFirst().performClick(); rule.waitForIdle() }

    private fun shot(name: String) {
        rule.waitForIdle()
        rule.mainClock.advanceTimeBy(1_000)
        rule.onRoot().captureRoboImage(File(out, "$name.png").path)
    }

    /** Home has real data once the meal-rate hero shows a non-zero rate. */
    private fun waitHome() {
        rule.waitText("প্রতি মিল")
        val zero = com.khatabondhu.mess.util.Fmt.rate(0.0)
        rule.waitUntil(10_000) { rule.onAllNodesWithText(zero).fetchSemanticsNodes().isEmpty() }
    }

    private fun tab(label: String) {
        rule.onAllNodesWithContentDescription(label, useUnmergedTree = true).onFirst().performClick(); rule.waitForIdle()
    }

    private fun back() { rule.activity.onBackPressedDispatcher.onBackPressed(); rule.waitForIdle() }

    @Test fun tour() {
        seed()
        rule.setContent { MessRoot(app.container) }
        waitHome()
        shot("01_home")

        tab("মিল")
        rule.waitText("তানভীর আহমেদ")
        shot("02_meals")

        tab("খরচ ও জমা")
        rule.waitText("মোট বাজার")
        shot("03_bazar")

        tab("সদস্য")
        rule.waitText("মোট পাবে")
        rule.waitText("ইমরান হোসেন")
        shot("04_members")

        click("ইমরান হোসেন")
        rule.waitText("এই মাসের হিসাব")
        shot("05_member_detail")

        rule.onAllNodesWithText("বাজার").onLast().performClick(); rule.waitForIdle()
        rule.waitText("কে বাজার করেছেন?")
        rule.onAllNodes(hasSetTextAction()).onFirst().performTextInput("১৪৫০")
        shot("06_add_bazar")
    }

    @Test fun report() {
        seed()
        rule.setContent { MessRoot(app.container) }
        waitHome()
        click("রিপোর্ট")
        rule.waitText("সদস্যদের হিসাব")
        shot("07_report")
    }

    @Test fun darkHome() {
        seed(dark = true)
        rule.setContent { MessRoot(app.container) }
        waitHome()
        shot("08_home_dark")
    }

    @Test fun onboarding() {
        app.container.settings.update { it.copy(themeMode = 1) }
        rule.setContent { MessRoot(app.container) }
        rule.waitText("শুরু করুন")
        shot("09_onboarding")
    }
}
