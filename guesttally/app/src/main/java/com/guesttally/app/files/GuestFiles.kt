package com.guesttally.app.files

import android.content.Context
import android.content.res.Configuration
import android.os.LocaleList
import com.guesttally.app.R
import com.guesttally.app.domain.CsvWords
import com.guesttally.app.domain.EventFunction
import com.guesttally.app.domain.Group
import com.guesttally.app.domain.PlanDetails
import com.guesttally.app.domain.Reply
import com.guesttally.app.domain.Side
import com.guesttally.app.ui.components.Formatter
import com.guesttally.app.ui.components.label
import java.time.LocalDate
import java.util.Locale

enum class FileKind(val title: Int, val type: String, val ending: String) {
    GUESTS(R.string.guest_list, "application/pdf", ".pdf"),
    SEATING(R.string.seating_list, "application/pdf", ".pdf"),
    BUDGET(R.string.budget, "application/pdf", ".pdf"),
    SPREADSHEET(R.string.guest_list, "text/csv", ".csv"),
}

/** Turns the plan into the words of a report. [context] decides the language. */
class GuestFiles(private val context: Context) {
    private val format = Formatter.of(context)

    fun report(kind: FileKind, details: PlanDetails): Report = Report(
        title = context.getString(kind.title),
        subtitle = details.plan.name,
        footer = context.getString(R.string.report_footer, format.fullDate(LocalDate.now())),
        blocks = when (kind) {
            FileKind.SEATING -> seating(details)
            FileKind.BUDGET -> budget(details)
            else -> guests(details)
        },
    )

    /** Phone numbers and notes are left out, because this is the page people hand to others. */
    private fun guests(details: PlanDetails) = buildList {
        details.functions.forEach { function ->
            val count = details.headcount(function.id)
            add(Block.Heading(function.name, whenAndWhere(function)))
            val rows = details.households.mapNotNull { h -> h.invitation(function.id)?.let { h to it } }.sortedBy { it.first.name.lowercase() }
            if (rows.isEmpty()) {
                add(Block.Text(context.getString(R.string.no_guests_invited)))
                return@forEach
            }
            add(
                Block.Text(
                    context.resources.getQuantityString(R.plurals.confirmed_possible, count.confirmed, format.number(count.confirmed), format.number(count.possible)),
                ),
            )
            add(
                Block.Table(
                    listOf(
                        Column(text(R.string.name), 3.2f), Column(text(R.string.group), 1.5f), Column(text(R.string.reply), 1.9f),
                        Column(text(R.string.adults), 1f, true), Column(text(R.string.children), 1f, true),
                    ),
                    rows.map { (h, i) ->
                        val coming = i.reply == Reply.COMING
                        val declined = i.reply == Reply.DECLINED
                        listOf(
                            h.name, text(h.group.label), text(i.reply.label),
                            format.number(if (declined) 0 else if (coming) i.comingAdults else i.adults),
                            format.number(if (declined) 0 else if (coming) i.comingChildren else i.children),
                        )
                    },
                ),
            )
        }
        val left = details.households.filter { it.invitations.isEmpty() }
        if (left.isNotEmpty()) {
            add(Block.Heading(text(R.string.not_invited_anywhere)))
            add(Block.Text(left.joinToString { it.name }))
        }
    }

    private fun seating(details: PlanDetails) = buildList {
        val households = details.households.associateBy { it.id }
        val columns = listOf(Column("", 4f), Column("", 1f, true))
        details.functions.forEach { function ->
            add(Block.Heading(function.name, whenAndWhere(function)))
            val tables = details.tablesFor(function.id)
            if (tables.isEmpty()) {
                add(Block.Text(text(R.string.no_tables)))
                return@forEach
            }
            tables.forEach { table ->
                val name = context.getString(R.string.table_n, format.number(table.number))
                val taken = context.getString(R.string.seats_taken, format.number(details.peopleAt(table.id)), format.number(table.seats))
                add(Block.Heading(name, taken, small = true))
                val rows = details.seatingsAt(table.id).map { listOf(households.getValue(it.householdId).name, format.number(it.people)) }
                if (rows.isNotEmpty()) add(Block.Table(columns, rows))
            }
            val waiting = details.unseated(function.id)
            if (waiting.isNotEmpty()) {
                add(Block.Heading(text(R.string.not_seated), small = true))
                add(Block.Table(columns, waiting.map { listOf(it.household.name, format.number(it.people)) }))
            }
        }
    }

    private fun budget(details: PlanDetails) = buildList {
        fun money(minor: Long) = format.money(minor, details.plan.currency)
        val totals = listOfNotNull(
            details.plan.budgetMinor?.let { R.string.total_budget to it }, R.string.expected_cost to details.totalExpected,
            R.string.paid to details.totalPaid, R.string.still_to_pay to details.totalOwed,
        )
        add(Block.Table(listOf(Column("", 3f), Column("", 2f, true)), totals.map { (label, minor) -> listOf(text(label), money(minor)) }))
        add(Block.Heading(text(R.string.costs)))
        if (details.costs.isEmpty()) {
            add(Block.Text(text(R.string.no_costs)))
        } else {
            add(
                Block.Table(
                    listOf(
                        Column(text(R.string.name), 2.6f), Column(text(R.string.expected_cost), 1.7f, true), Column(text(R.string.paid), 1.7f, true),
                        Column(text(R.string.still_to_pay), 1.7f, true), Column(text(R.string.payment_due), 1.5f, true),
                    ),
                    details.costs.map { c ->
                        listOf(c.name, money(c.expected), money(c.paid), money(c.owed), c.dueDate?.let(format::fullDate).orEmpty())
                    },
                ),
            )
        }
    }

    private fun whenAndWhere(function: EventFunction) = listOfNotNull(
        function.date?.let(format::fullDate), function.startMinute?.let(format::time), function.venue.ifEmpty { null },
    ).joinToString(", ")

    private fun text(id: Int) = context.getString(id)

    fun words(): CsvWords = CsvWords(
        name = text(R.string.name), group = text(R.string.group), side = text(R.string.side), adults = text(R.string.adults),
        children = text(R.string.children), phone = text(R.string.phone), notes = text(R.string.notes),
        groups = Group.entries.associateWith { text(it.label) },
        sides = Side.entries.associateWith { text(it.label) },
        replies = Reply.entries.associateWith { text(it.label) },
    )

    /** Files made in either language can be read, whatever language the app is in now. */
    fun allWords(): List<CsvWords> = listOf("en", "bn").map { tag ->
        val config = Configuration().apply { setLocales(LocaleList(Locale.forLanguageTag(tag))) }
        GuestFiles(context.createConfigurationContext(config)).words()
    }

    companion object {
        fun fileName(context: Context, kind: FileKind, planName: String): String {
            // Keeps letters, numbers and Bangla vowel signs. Everything else could upset a file app.
            val safe = planName.replace(Regex("[^\\p{L}\\p{M}\\p{N}]+"), " ").trim().take(40).trim().ifEmpty { "GuestTally" }
            return safe + " - " + context.getString(kind.title) + kind.ending
        }
    }
}
