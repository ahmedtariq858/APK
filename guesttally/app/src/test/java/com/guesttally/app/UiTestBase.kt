package com.guesttally.app

import android.content.Intent
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.junit4.v2.createEmptyComposeRule
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextReplacement
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import com.guesttally.app.domain.*
import java.time.LocalDate
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Rule

/** Opens the real app with the real database, and taps it the way a person would. */
abstract class UiTestBase {
    @get:Rule val compose = createEmptyComposeRule()
    protected val app: GuestTallyApp = ApplicationProvider.getApplicationContext()
    protected val repo get() = app.container.plans
    protected var scenario: ActivityScenario<MainActivity>? = null

    @After fun close() { scenario?.close() }

    protected fun start(onboarded: Boolean = true, plan: PlanDetails? = null) {
        runBlocking {
            app.container.settings.update { it.copy(onboarded = onboarded, currency = "BDT") }
            if (plan != null) repo.replaceAll(listOf(plan))
        }
        scenario = ActivityScenario.launch(Intent(app, MainActivity::class.java))
    }

    protected fun data() = runBlocking { repo.getAll().single() }
    protected fun <T> io(block: suspend () -> T) = runBlocking { block() }

    private fun shown(m: SemanticsMatcher) = compose.onAllNodes(m).fetchSemanticsNodes().isNotEmpty()
    protected fun has(text: String) = hasText(text) or hasContentDescription(text)
    protected fun waitFor(text: String) = try {
        compose.waitUntil(15_000) { shown(has(text)) }
    } catch (e: Throwable) {
        val seen = compose.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.Text)).fetchSemanticsNodes()
            .joinToString(" | ") { it.config[SemanticsProperties.Text].joinToString() }
        throw AssertionError("Never saw \"$text\". On screen: $seen", e)
    }
    protected fun gone(text: String) = compose.waitUntil(15_000) { !shown(has(text)) }
    protected fun until(what: String, check: () -> Boolean) = try {
        compose.waitUntil(15_000, check)
    } catch (e: Throwable) {
        throw AssertionError("Never happened: $what", e)
    }

    /** Taps the button with this text or label, scrolling to it if it is in a scrolling screen. */
    protected fun tap(text: String) {
        val m = has(text) and hasClickAction()
        compose.waitUntil(15_000) { shown(m) }
        val node = compose.onAllNodes(m).onFirst()
        if (shown(m and hasAnyAncestor(SemanticsMatcher.keyIsDefined(SemanticsActions.ScrollBy)))) scroll(node)
        compose.waitForIdle()
        node.performClick()
        compose.waitForIdle()
    }
    /** For rows near the end of a list, where the tabs at the bottom may cover the row a test scrolls to. */
    protected fun press(text: String) {
        scrollList(text)
        compose.onAllNodes(has(text) and hasClickAction()).onFirst().performSemanticsAction(SemanticsActions.OnClick)
        compose.waitForIdle()
    }
    private fun scroll(node: SemanticsNodeInteraction) {
        try {
            node.performScrollTo()
        } catch (_: AssertionError) {
            // It is on a part of the screen that does not scroll.
        }
    }
    protected fun confirm(text: String) = compose.onNode(hasText(text) and hasClickAction() and hasAnyAncestor(isDialog())).performClick()

    /** Taps in the sheet or dialog on top, when the screen behind it has the same words. */
    protected fun tapTop(text: String) {
        val m = has(text) and hasClickAction()
        compose.waitUntil(15_000) { compose.onAllNodes(m and hasAnyAncestor(isDialog())).fetchSemanticsNodes().isNotEmpty() }
        val node = compose.onNode(m and hasAnyAncestor(isDialog()))
        scroll(node)
        compose.waitForIdle()
        node.performClick()
        compose.waitForIdle()
    }
    protected fun type(label: String, value: String) {
        val m = hasText(label) and hasSetTextAction()
        compose.waitUntil(15_000) { shown(m) }
        val node = compose.onNode(m)
        scroll(node)
        node.performTextReplacement(value)
    }
    protected fun scrollList(text: String) = compose.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.ScrollToIndex)).onFirst().performScrollToNode(hasText(text))
    protected fun text(id: Int, vararg args: Any): String { var t = ""; scenario!!.onActivity { t = it.getString(id, *args) }; return t }

    companion object {
        /** The same example event as in the approved prototype. */
        fun sample(bangla: Boolean = false, today: LocalDate = LocalDate.now()): PlanDetails {
            fun t(en: String, bn: String) = if (bangla) bn else en
            val c = Reply.COMING; val i = Reply.INVITED; val n = Reply.NOT_SENT; val x = Reply.DECLINED
            fun h(id: Long, name: String, a: Int, k: Int, g: Group, s: Side, vararg r: Triple<Reply, Int, Int>?) = Household(
                id, name, g, s, a, k, if (id == 1L) "01555-010101" else "", "",
                r.withIndex().mapNotNull { (f, v) -> v?.let { Invitation(f + 1L, a, k, it.first, it.second, it.third) } },
            )
            fun r(reply: Reply, a: Int = 0, k: Int = 0) = Triple(reply, a, k)
            return PlanDetails(
                Plan(0, t("Rahim & Sara", "রহিম ও সারা"), PlanType.WEDDING, "BDT", 800_000_00, 1),
                listOf(
                    EventFunction(1, t("Gaye holud", "গায়ে হলুদ"), today.plusDays(40), 1080, t("Family home", "নিজ বাড়ি"), 0),
                    EventFunction(2, t("Wedding", "বিয়ে"), today.plusDays(42), 1140, t("City Hall", "সিটি হল"), 1),
                    EventFunction(3, t("Bou bhat", "বৌভাত"), today.plusDays(44), 780, t("Lake Garden", "লেক গার্ডেন"), 2),
                ),
                listOf(
                    h(1, t("Karim family", "করিম পরিবার"), 4, 2, Group.FAMILY, Side.GROOM, r(c, 4, 1), r(c, 4, 2), r(i)),
                    h(2, t("Nadia Islam", "নাদিয়া ইসলাম"), 1, 0, Group.FRIENDS, Side.BRIDE, r(c, 1), r(c, 1), null),
                    h(3, t("Hasan family", "হাসান পরিবার"), 5, 1, Group.FAMILY, Side.BRIDE, r(i), r(c, 5, 1), r(i)),
                    h(4, t("Chowdhury family", "চৌধুরী পরিবার"), 6, 3, Group.FAMILY, Side.GROOM, r(c, 6, 3), r(c, 7, 3), r(c, 6, 3)),
                    h(5, t("Farhana & Imran", "ফারহানা ও ইমরান"), 2, 0, Group.FRIENDS, Side.BRIDE, null, r(x), r(i)),
                    h(6, t("Uncle Salam", "সালাম চাচা"), 3, 2, Group.FAMILY, Side.GROOM, r(c, 3, 2), r(c, 3, 2), r(n)),
                    h(7, t("Office team", "অফিসের সহকর্মীরা"), 8, 0, Group.WORK, Side.GROOM, null, r(i), r(i)),
                    h(8, t("Begum family", "বেগম পরিবার"), 4, 1, Group.NEIGHBOURS, Side.BRIDE, r(c, 2, 1), r(i), null),
                    h(9, t("Tanvir Ahmed", "তানভীর আহমেদ"), 1, 0, Group.FRIENDS, Side.GROOM, r(c, 1), r(n), r(n)),
                    h(10, t("Aunt Rokeya", "রোকেয়া খালা"), 2, 3, Group.FAMILY, Side.BRIDE, r(i), r(c, 2, 3), r(c, 2, 2)),
                ),
                listOf(SeatingTable(1, 2, 1, 10), SeatingTable(2, 2, 2, 10), SeatingTable(3, 2, 3, 8), SeatingTable(4, 1, 1, 10)),
                listOf(Seating(1, 4, 2, 10), Seating(2, 1, 2, 6), Seating(2, 10, 2, 5), Seating(3, 3, 2, 4), Seating(4, 4, 1, 9)),
                listOf(
                    Cost(1, t("Caterer", "কেটারার"), CostCategory.FOOD, 300_000_00, 310_000_00, today.plusDays(33), listOf(Payment(0, 200_000_00, today.minusDays(9)))),
                    Cost(2, t("City Hall", "সিটি হল"), CostCategory.VENUE, 150_000_00, 150_000_00, today.minusDays(2), listOf(Payment(0, 150_000_00, today.minusDays(20)))),
                    Cost(3, t("Wedding clothes", "বিয়ের পোশাক"), CostCategory.CLOTHING, 180_000_00, null, today.plusDays(20), listOf(Payment(0, 90_000_00, today.minusDays(5)))),
                    Cost(4, t("Stage and flowers", "মঞ্চ ও ফুল"), CostCategory.DECORATION, 70_000_00, null, today.plusDays(35), listOf(Payment(0, 15_000_00, today.minusDays(3)))),
                    Cost(5, t("Photographer", "ফটোগ্রাফার"), CostCategory.PHOTOGRAPHY, 45_000_00, null, today.plusDays(38)),
                ),
                listOf(
                    Task(1, t("Confirm the photographer", "ফটোগ্রাফার নিশ্চিত করুন"), today.minusDays(2)),
                    Task(2, t("Print invitation cards", "দাওয়াতের কার্ড ছাপান"), today.plusDays(4)),
                    Task(3, t("Order holud flowers", "হলুদের ফুল অর্ডার করুন"), today.plusDays(12)),
                    Task(4, t("Give the caterer the final count", "কেটারারকে চূড়ান্ত সংখ্যা দিন"), today.plusDays(33)),
                    Task(5, t("Book the hall", "হল বুক করুন"), today.minusDays(25), true),
                ),
                listOf(
                    Gift(1, 6, t("Uncle Salam", "সালাম চাচা"), t("Gold ring", "সোনার আংটি"), null, true),
                    Gift(2, 7, t("Office team", "অফিসের সহকর্মীরা"), t("Dinner set", "ডিনার সেট")),
                    Gift(3, null, t("Neighbour upstairs", "ওপরতলার প্রতিবেশী"), "", 5_000_00),
                ),
            )
        }
    }
}
