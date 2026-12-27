package io.github.ahmedtariq858.coverdate.ui

import android.Manifest
import android.content.Intent
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createEmptyComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextReplacement
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.work.testing.WorkManagerTestInitHelper
import io.github.ahmedtariq858.coverdate.MainActivity
import io.github.ahmedtariq858.coverdate.TestApp
import io.github.ahmedtariq858.coverdate.domain.Category
import io.github.ahmedtariq858.coverdate.domain.Item
import io.github.ahmedtariq858.coverdate.ui.components.formatHour
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import java.time.LocalDate

@RunWith(RobolectricTestRunner::class)
@Config(application = TestApp::class)
class AppFlowTest {
    @get:Rule val compose = createEmptyComposeRule()
    private val app: TestApp = ApplicationProvider.getApplicationContext()
    private var scenario: ActivityScenario<MainActivity>? = null

    @Before fun setUp() {
        WorkManagerTestInitHelper.initializeTestWorkManager(app)
        shadowOf(app).grantPermissions(Manifest.permission.POST_NOTIFICATIONS)
    }
    @After fun tearDown() { scenario?.close() }

    private fun start(onboarded: Boolean = true, items: List<Item> = emptyList(), openId: Long? = null) {
        runBlocking {
            app.container.settings.update { it.copy(onboarded = onboarded) }
            items.forEach { app.container.items.save(it) }
        }
        val intent = Intent(app, MainActivity::class.java)
        if (openId != null) intent.putExtra(MainActivity.EXTRA_ITEM_ID, openId)
        scenario = ActivityScenario.launch(intent)
    }

    private fun item(name: String, days: Long, category: Category = Category.OTHER) =
        Item(name = name, category = category, expiryDate = LocalDate.now().plusDays(days), reminders = setOf(7))

    private fun waitFor(text: String) = compose.waitUntil(10_000) {
        compose.onAllNodesWithText(text).fetchSemanticsNodes().isNotEmpty()
    }
    private fun tap(text: String) = compose.onNodeWithText(text).performClick()
    private fun tapIcon(label: String) = compose.onNodeWithContentDescription(label).performClick()
    private fun field(label: String) = compose.onNode(hasText(label) and hasSetTextAction())

    @Test fun onboardingThenAddFirstItem() {
        start(onboarded = false)
        waitFor("Never miss an expiry date")
        tap("Next")
        waitFor("Get started")
        tap("Get started")
        waitFor("Add your first item")
        tap("Add your first item")
        waitFor("Save")
        tap("Save")
        waitFor("Enter a name.")
        field("Name").performTextInput("Washing machine")
        compose.onNodeWithText("Enter a name.").assertDoesNotExist()
        field("Length").performTextReplacement("0")
        tap("Save")
        waitFor("Enter 1 to 100.")
        field("Length").performTextReplacement("24")
        tap("Save")
        waitFor("Details")
        compose.onNodeWithText("Washing machine").assertIsDisplayed()
        val saved = runBlocking { app.container.items.getAll() }.single()
        assertEquals(LocalDate.now().plusMonths(24).minusDays(1), saved.expiryDate)
        assertEquals(true, runBlocking { app.container.settings.settings.first() }.onboarded)
        tapIcon("Back")
        waitFor("Next to expire")
    }

    @Test fun editDiscardAndDelete() {
        start(items = listOf(item("Laptop", 200)))
        waitFor("Next to expire")
        compose.onAllNodesWithText("Laptop").onFirst().performClick()
        waitFor("Details")
        tapIcon("Edit")
        waitFor("Edit item")
        field("Name").performTextReplacement("Notebook")
        tapIcon("Close")
        waitFor("Discard changes?")
        tap("Keep editing")
        scenario!!.recreate()
        waitFor("Notebook")
        tap("Save")
        waitFor("Details")
        compose.onNodeWithText("Notebook").assertIsDisplayed()
        tapIcon("Delete")
        waitFor("Delete this item?")
        compose.onNode(hasText("Delete") and hasClickAction()).performClick()
        waitFor("Nothing here yet")
        assertEquals(0, runBlocking { app.container.items.getAll() }.size)
    }

    @Test fun searchFilterAndClear() {
        start(items = listOf(item("Passport", 5, Category.ID_TRAVEL), item("Old phone", -4), item("Laptop", 200)))
        waitFor("Next to expire")
        compose.onNode(hasSetTextAction()).performTextInput("lap")
        waitFor("5 days left")
        compose.waitUntil(5_000) { compose.onAllNodesWithText("Old phone").fetchSemanticsNodes().isEmpty() }
        compose.onNode(hasSetTextAction()).performTextReplacement("zzz")
        waitFor("No matching items")
        tap("Clear filters")
        waitFor("Old phone")
        compose.onNode(hasText("Expired") and hasClickAction()).performClick()
        compose.waitUntil(5_000) { compose.onAllNodesWithText("Passport").fetchSemanticsNodes().size == 1 }
        compose.onNode(hasText("Expired") and hasClickAction()).assertIsSelected()
    }

    @Test fun reminderOpensItemAndBackGoesHome() {
        val id = runBlocking { app.container.items.save(item("Car insurance", 7)) }
        start(openId = id)
        waitFor("Details")
        compose.onNodeWithText("Car insurance").assertIsDisplayed()
        tapIcon("Back")
        waitFor("Next to expire")
    }

    @Test fun deletedItemFromOldReminderDoesNotCrash() {
        start(openId = 999)
        waitFor("This item no longer exists")
    }

    @Test fun everySettingsScreenOpens() {
        start()
        waitFor("Nothing here yet")
        tapIcon("Settings")
        waitFor("Appearance")
        tap("Dark")
        compose.onNodeWithText("Time of day").performClick()
        compose.onNodeWithText(formatHour(8)).performClick()
        waitFor("Around ${formatHour(8)}")
        for ((row, content) in listOf(
            "Back up and restore" to "Save a backup file",
            "Help and support" to "Still stuck?",
            "Privacy policy" to "What we collect",
            "About" to "Open source licences",
        )) {
            compose.onNodeWithText(row).performScrollTo().performClick()
            waitFor(content)
            tapIcon("Back")
            waitFor("Appearance")
        }
        assertEquals("DARK", runBlocking { app.container.settings.settings.first() }.theme.name)
    }

    @Test @Config(qualifiers = "w360dp-h640dp-xhdpi", fontScale = 2f) fun hugeTextStillWorks() {
        start(items = listOf(item("A very long item name that goes on and on for quite a while", 5)))
        waitFor("Next to expire")
        compose.onNode(hasScrollAction() and SemanticsMatcher.keyIsDefined(SemanticsProperties.VerticalScrollAxisRange))
            .performScrollToNode(hasText("5 days left, Other"))
        tapIcon("Add item")
        waitFor("Save")
        compose.onNodeWithText("Save").assertIsDisplayed()
    }
}
