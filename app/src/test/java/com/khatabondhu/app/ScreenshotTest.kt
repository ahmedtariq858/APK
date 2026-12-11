package com.khatabondhu.app

import androidx.activity.ComponentActivity
import androidx.compose.ui.test.SemanticsNodeInteractionsProvider
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.test.core.app.ApplicationProvider
import com.github.takahirom.roborazzi.captureRoboImage
import com.khatabondhu.app.data.AppDatabase
import com.khatabondhu.app.ui.KhataRoot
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

    private val app = ApplicationProvider.getApplicationContext<KhataApp>()
    private val out = File(System.getProperty("user.dir"), "../play-store/screenshots/raw").apply { mkdirs() }

    @Before fun setUp() {
        app.container = AppContainer(app, AppDatabase.inMemory(app))
    }

    private fun seed(dark: Boolean = false) {
        DemoData.seed(app.container.repo)
        app.container.settings.update {
            it.copy(onboarded = true, shopName = "মায়ের দোয়া স্টোর", ownerName = "আব্দুর রহমান", shopPhone = "01800000001", themeMode = if (dark) 2 else 1)
        }
    }

    private fun SemanticsNodeInteractionsProvider.waitText(t: String) =
        rule.waitUntil(10_000) { rule.onAllNodesWithText(t, substring = true).fetchSemanticsNodes().isNotEmpty() }

    /** Dashboard has loaded real data when the "N জনের কাছে বাকি" line shows a non-zero N. */
    private fun waitDashboard() = rule.waitUntil(10_000) {
        rule.onAllNodesWithText("জনের কাছে বাকি", substring = true).fetchSemanticsNodes().any { n ->
            n.config.getOrElseNullable(androidx.compose.ui.semantics.SemanticsProperties.Text) { null }?.joinToString()?.startsWith("০") == false
        }
    }

    private fun click(t: String) { rule.waitText(t); rule.onAllNodesWithText(t).onFirst().performClick(); rule.waitForIdle() }

    private fun shot(name: String) {
        rule.waitForIdle()
        rule.mainClock.advanceTimeBy(1_000)
        rule.onRoot().captureRoboImage(File(out, "$name.png").path)
    }

    @Test fun tour() {
        seed()
        rule.setContent { KhataRoot(app.container) }
        waitDashboard()
        shot("01_dashboard")

        click("বাকির খাতা")
        rule.waitText("সালমা বেগম")
        shot("02_parties")

        click("করিম উদ্দিন")
        rule.waitText("মাসিক বাজার")
        shot("03_party_ledger")

        click("বাকি দিলাম")
        rule.waitText("বিবরণ")
        rule.onAllNodes(hasSetTextAction()).onFirst().performTextInput("৭৫০")
        rule.onAllNodes(hasSetTextAction())[1].performTextInput("ডিম ২ ডজন, পাউরুটি")
        shot("04_add_due")
        rule.activity.onBackPressedDispatcher.onBackPressed()
        rule.waitForIdle()
        rule.activity.onBackPressedDispatcher.onBackPressed()
        rule.waitForIdle()

        click("ক্যাশবই")
        rule.waitText("হাতে নগদ")
        shot("05_cashbook")
    }

    @Test fun reports() {
        seed()
        rule.setContent { KhataRoot(app.container) }
        waitDashboard()
        click("রিপোর্ট")
        rule.waitText("দৈনিক বিক্রি ও খরচ")
        shot("06_reports")
    }

    @Test fun darkDashboard() {
        seed(dark = true)
        rule.setContent { KhataRoot(app.container) }
        waitDashboard()
        shot("07_dashboard_dark")
    }

    @Test fun onboarding() {
        app.container.settings.update { it.copy(themeMode = 1) }
        rule.setContent { KhataRoot(app.container) }
        rule.waitText("শুরু করুন")
        shot("08_onboarding")
    }

    @Test fun lock() {
        seed()
        app.container.settings.setPin("1234")
        app.container.locked.value = true
        rule.setContent { KhataRoot(app.container) }
        rule.waitText("পিন দিয়ে খুলুন")
        shot("09_lock")
    }
}
