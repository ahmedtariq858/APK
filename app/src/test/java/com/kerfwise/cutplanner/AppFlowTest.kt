package com.kerfwise.cutplanner

import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.rules.ExternalResource
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/** Drives the real screens. Pictures go to app/build/screens and are used for the store listing. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [36], qualifiers = "w360dp-h640dp-xxhdpi")
class AppFlowTest {
    @get:Rule(order = 0) val cleanStart = object : ExternalResource() {
        override fun before() { RuntimeEnvironment.getApplication().filesDir.listFiles()?.forEach { it.delete() } }
    }
    @get:Rule(order = 1) val c = createAndroidComposeRule<MainActivity>()

    private fun shot(name: String) {
        c.waitForIdle()
        val f = File("build/screens/$name.png").apply { parentFile!!.mkdirs() }
        val view = (c.onAllNodes(isRoot()).onLast().fetchSemanticsNode().root as ViewRootForTest).view.rootView
        c.runOnUiThread {
            val bitmap = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
            view.draw(Canvas(bitmap))
            f.outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
        }
    }
    private fun tap(t: String) = c.onNodeWithText(t).performClick()
    private fun scrollTo(t: String) = c.onNode(hasScrollToNodeAction()).performScrollToNode(hasText(t, substring = true))
    private fun waitFor(t: String) = c.waitUntil(20_000) { c.onAllNodesWithText(t, substring = true).fetchSemanticsNodes().isNotEmpty() }

    private fun exampleFlow(prefix: String) {
        shot("$prefix-empty")
        tap("Open an example"); shot("$prefix-edit")
        tap("Plan the cuts"); waitFor("becomes parts"); shot("$prefix-plan")
        c.onAllNodesWithText("cutting steps", substring = true).onFirst().performScrollTo().performClick()
        shot("$prefix-steps")
        tap("Finish and save leftovers"); shot("$prefix-dialog"); tap("Finish")
        c.onNodeWithText("Finished, leftovers are in the bin").assertIsNotEnabled()
        tap("Back"); tap("Back"); c.onNodeWithText("Done").assertExists()
        tap("Offcut bin"); c.onAllNodesWithText("18 mm plywood").onFirst().assertExists(); shot("$prefix-bin")
        tap("About"); shot("$prefix-about")
        scrollTo("Delete all my data"); tap("Delete all my data"); tap("Delete all")
        c.onNodeWithText("Open an example").assertExists()
    }

    @Test fun exampleOnPhone() = exampleFlow("phone")
    @Test @Config(qualifiers = "w360dp-h640dp-night-xxhdpi") fun exampleInDark() = exampleFlow("dark")
    @Test @Config(qualifiers = "w800dp-h1280dp-hdpi") fun exampleOnTablet() = exampleFlow("tablet")

    @Test @Config(qualifiers = "w320dp-h480dp-xhdpi") fun typingAPipeJobInInches() {
        RuntimeEnvironment.setFontScale(1.5f)
        tap("New project")
        c.onNodeWithText("Name").performTextInput("Gate")
        c.onNodeWithText("Bars, pipes").performScrollTo().performClick()
        c.onNodeWithText("in").performScrollTo().performClick()
        tap("Create")
        c.onAllNodesWithText("Add")[0].performScrollTo().performClick()
        tap("Save"); c.onNodeWithText("Enter a size").assertExists()
        c.onNodeWithText("Length (in)").performScrollTo().performTextInput("8'")
        tap("Save")
        scrollTo("Enter finished sizes"); c.onAllNodesWithText("Add").onLast().performClick()
        c.onNodeWithText("Length (in)").performScrollTo().performTextInput("47 15/16")
        c.onNodeWithText("How many").performScrollTo().performTextReplacement("3")
        shot("small-form"); tap("Save")
        shot("small-edit")
        tap("Plan the cuts"); waitFor("2 bars"); shot("small-plan")
        // The same data must be there after the app is closed and reopened.
        val app = RuntimeEnvironment.getApplication() as App
        val file = File(app.filesDir, "kerfwise.json")
        // Compose's waitUntil uses a virtual clock; the file is written in real time.
        fun saved() = file.exists() && Json.decode(file.readText()).projects.singleOrNull()?.parts?.size == 1
        for (i in 1..100) if (!saved()) Thread.sleep(100)
        assertTrue("${app.filesDir} ${app.filesDir.list()?.toList()} current=${app.current} failed=${app.saveFailed}", saved())
        assertEquals("Gate", app.load().projects.single().name)
    }

    @Test fun buttonStaysAboveTheNavigationBar() {
        val bar = 144 // 48 dp at xxhdpi
        c.runOnUiThread {
            val insets = WindowInsetsCompat.Builder()
                .setInsets(WindowInsetsCompat.Type.navigationBars(), Insets.of(0, 0, 0, bar)).build()
            ViewCompat.dispatchApplyWindowInsets(c.activity.window.decorView, insets)
        }
        val button = c.onNodeWithText("New project").fetchSemanticsNode().boundsInRoot
        val screen = c.onRoot().fetchSemanticsNode().boundsInRoot
        assertTrue("$button in $screen", button.height > 100 && button.bottom <= screen.bottom - bar)
    }

    @Test fun damagedFileDoesNotCrash() {
        val app = RuntimeEnvironment.getApplication() as App
        File(app.filesDir, "kerfwise.json").writeText("{broken")
        assertEquals(AppData(), app.load())
        assertTrue(File(app.filesDir, "kerfwise-damaged.json").exists())
    }
}
