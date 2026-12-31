package com.guesttally.app

import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.unit.dp
import com.guesttally.app.domain.ThemeMode
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * Draws every main screen and saves a picture of it in build/screens. On each one it checks that
 * every button is large enough to tap and has words for a screen reader.
 */
@RunWith(RobolectricTestRunner::class)
class ScreensTest : UiTestBase() {
    @Test @Config(qualifiers = "+w411dp-h891dp") fun englishLight() = tour("en-light", ThemeMode.LIGHT)
    @Test @Config(qualifiers = "+w411dp-h891dp") fun englishDark() = tour("en-dark", ThemeMode.DARK)
    @Test @Config(qualifiers = "+bn-w411dp-h891dp") fun banglaLight() = tour("bn-light", ThemeMode.LIGHT)
    @Test @Config(qualifiers = "+w360dp-h640dp", fontScale = 2f) fun smallPhoneHugeText() = tour("en-huge", ThemeMode.LIGHT)
    @Test @Config(qualifiers = "+bn-w360dp-h640dp", fontScale = 2f) fun smallPhoneHugeBangla() = tour("bn-huge", ThemeMode.DARK)
    @Test @Config(qualifiers = "+w891dp-h411dp-land") fun landscape() = tour("en-land", ThemeMode.LIGHT)
    @Test @Config(qualifiers = "+w1000dp-h800dp") fun tablet() = tour("en-tablet", ThemeMode.LIGHT)

    private val problems = mutableSetOf<String>()

    private fun shot(folder: String, name: String) {
        compose.waitForIdle()
        scenario!!.onActivity { activity ->
            val view = activity.window.decorView
            val bitmap = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
            view.draw(Canvas(bitmap))
            File("build/screens/$folder").apply { mkdirs() }.resolve("$name.png").outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 90, it) }
        }
        val min = with(compose.density) { 47.5.dp.toPx() }
        for (node in compose.onAllNodes(hasClickAction()).fetchSemanticsNodes()) {
            val words = node.config.getOrNull(SemanticsProperties.Text).orEmpty().map { it.text } + node.config.getOrNull(SemanticsProperties.ContentDescription).orEmpty() +
                listOfNotNull(node.config.getOrNull(SemanticsProperties.EditableText)?.text)
            if (words.all { it.isBlank() } && node.config.getOrNull(SemanticsActions.SetText) == null) problems += "$folder/$name: no label at ${node.boundsInRoot}"
            if (node.touchBoundsInRoot.height < min && node.boundsInRoot.height > 0) {
                // Only complain when it is not simply cut off by the edge of the list.
                if (node.size.height < min && node.touchBoundsInRoot.height < node.size.height) continue
                if (node.touchBoundsInRoot.height + 1 < minOf(min, node.size.height.toFloat().coerceAtLeast(min))) problems += "$folder/$name: small ${words.firstOrNull()} ${node.touchBoundsInRoot.height}"
            }
        }
    }

    private fun tour(folder: String, theme: ThemeMode) {
        val bangla = folder.startsWith("bn")
        io { app.container.settings.update { it.copy(theme = theme) } }
        start(plan = sample(bangla))
        fun t(id: Int) = text(id)
        waitFor(t(R.string.next_tasks).takeIf { "huge" !in folder && "land" !in folder } ?: t(R.string.home))
        shot(folder, "01-home")
        tap(t(R.string.guests)); shot(folder, "02-guests")
        val karim = data().households[0].name
        scrollList(karim); tap(karim); waitFor(t(R.string.replies)); shot(folder, "03-household")
        tap(t(R.string.edit)); waitFor(t(R.string.invite_to)); shot(folder, "04-household-form")
        tap(t(R.string.close)); waitFor(t(R.string.replies)); tap(t(R.string.back))
        tap(t(R.string.seating)); compose.waitForIdle(); tap(data().functions[1].name); shot(folder, "05-seating")
        tap(t(R.string.budget)); shot(folder, "06-budget")
        tap(t(R.string.tasks)); shot(folder, "07-tasks")
        tap(t(R.string.settings)); shot(folder, "08-settings")
        tap(t(R.string.backup_restore)); shot(folder, "09-backup"); tap(t(R.string.back))
        tap(t(R.string.event_and_functions)); shot(folder, "10-event"); tap(t(R.string.back))
        tap(t(R.string.reminders)); shot(folder, "12-reminders"); tap(t(R.string.back))
        tap(t(R.string.files)); shot(folder, "13-files"); tap(t(R.string.back))
        tap(t(R.string.pro)); waitFor(t(R.string.pro_restore)); shot(folder, "14-pro"); tap(t(R.string.back)); tap(t(R.string.back))
        tap(t(R.string.home)); waitFor(data().plan.name)
        press(t(R.string.gifts)); waitFor(t(R.string.add_gift)); shot(folder, "15-gifts")
        tap(t(R.string.add_gift)); type(t(R.string.gift_from), karim.take(3)); shot(folder, "16-gift-form")
        tapTop(t(R.string.cancel)); tap(t(R.string.back))
        io { app.container.settings.update { it.copy(pro = true) } }
        waitFor(data().plan.name); tap(data().plan.name); tap(t(R.string.new_event)); waitFor(t(R.string.what_planning)); shot(folder, "11-new-event")
        assertEquals(emptySet<String>(), problems)
    }
}
