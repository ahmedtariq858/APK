package com.guesttally.app.domain

/** The words used in a guest spreadsheet, in one language. */
class CsvWords(
    val name: String,
    val group: String,
    val side: String,
    val adults: String,
    val children: String,
    val phone: String,
    val notes: String,
    val groups: Map<Group, String>,
    val sides: Map<Side, String>,
    val replies: Map<Reply, String>,
)

/** [badRows] are the spreadsheet's own row numbers. */
data class GuestImport(val households: List<Household>, val alreadyThere: Int, val badRows: List<Int>, val matchedFunctions: Boolean) {
    val people get() = households.sumOf { it.size }
}

class GuestCsvException(val reason: Reason) : Exception(reason.name) {
    enum class Reason { NO_NAME_COLUMN, NOT_TEXT, TOO_LARGE }
}

/** Writes and reads the guest list as a CSV file, which any spreadsheet app can open. */
object GuestCsv {
    const val MAX_ROWS = 5_000
    private val NOT_INVITED = setOf("", "no", "n", "0", "-", "না")
    private val LINE_BREAK = Regex("[\\r\\n]+")
    private val PHONE = Regex("\\+[0-9 ]+")

    fun write(details: PlanDetails, words: CsvWords): String = buildString {
        fun line(cells: List<String>) = cells.joinTo(this, ",", postfix = "\r\n") { cell(it) }
        // Tells Excel the file is UTF-8, so Bangla names are readable.
        append('\uFEFF')
        line(listOf(words.name, words.group, words.side, words.adults, words.children, words.phone, words.notes) + details.functions.map { it.name })
        details.households.forEach { h ->
            line(
                listOf(
                    h.name, words.groups.getValue(h.group), words.sides.getValue(h.side), h.adults.toString(), h.children.toString(), h.phone, h.notes,
                ) + details.functions.map { f ->
                    val invitation = h.invitation(f.id)
                    when (invitation?.reply) {
                        null -> ""
                        Reply.COMING -> words.replies.getValue(Reply.COMING) + " (" + invitation.expected + ")"
                        else -> words.replies.getValue(invitation.reply)
                    }
                },
            )
        }
    }

    /**
     * Reads new households. Families already in [details] are left alone. A filled function column means
     * "invite them"; replies are not copied. With no function columns, everyone is invited to everything.
     */
    fun read(text: String, details: PlanDetails, languages: List<CsvWords>): GuestImport {
        val rows = parse(text.removePrefix("\uFEFF"))
        if (rows.size > MAX_ROWS + 1) throw GuestCsvException(GuestCsvException.Reason.TOO_LARGE)
        val header = rows.firstOrNull()?.cells.orEmpty().map(::key)
        fun column(pick: (CsvWords) -> String, vararg also: String): Int {
            val accepted = languages.map { key(pick(it)) } + also
            return header.indexOfFirst { it in accepted }
        }
        val name = column({ it.name }, "name", "names", "guest", "guests", "family", "household", "নাম", "পরিবার", "অতিথি")
        if (name < 0) throw GuestCsvException(GuestCsvException.Reason.NO_NAME_COLUMN)
        val group = column({ it.group })
        val side = column({ it.side })
        val adults = column({ it.adults }, "people", "number")
        val children = column({ it.children }, "kids")
        val phone = column({ it.phone }, "mobile", "phonenumber", "মোবাইল")
        val notes = column({ it.notes }, "note")
        val functions = details.functions.associateWith { f -> header.indexOf(key(f.name)) }
        val matched = functions.values.any { it >= 0 }

        val known = details.households.map(::identity).toSet()
        val added = mutableListOf<Household>()
        val bad = mutableListOf<Int>()
        var there = 0
        for (row in rows.drop(1)) {
            fun cell(index: Int) = row.cells.getOrNull(index)?.trim().orEmpty().let(::withoutGuard)
            fun people(index: Int, blank: Int) = cell(index).let { if (it.isEmpty()) blank else Numbers.toAscii(it).toIntOrNull() ?: -1 }
            if (row.cells.all { it.isBlank() }) continue
            val childCount = people(children, 0)
            val adultCount = people(adults, if (childCount > 0) 0 else 1)
            val title = cell(name).replace(LINE_BREAK, " ").take(MAX_NAME)
            if (title.isEmpty() || adultCount !in 0..MAX_PEOPLE || childCount !in 0..MAX_PEOPLE || adultCount + childCount < 1) {
                bad += row.number
                continue
            }
            val invitedTo = if (matched) functions.filterValues { it >= 0 && cell(it).lowercase() !in NOT_INVITED }.keys else functions.keys
            val household = Household(
                name = title,
                group = languages.firstNotNullOfOrNull { w -> Group.entries.find { key(w.groups.getValue(it)) == key(cell(group)) } } ?: Group.OTHER,
                side = languages.firstNotNullOfOrNull { w -> Side.entries.find { key(w.sides.getValue(it)) == key(cell(side)) } } ?: Side.BOTH,
                adults = adultCount, children = childCount, phone = cell(phone).take(MAX_NAME), notes = cell(notes).take(MAX_NOTES),
                invitations = invitedTo.map { Invitation(it.id, adultCount, childCount) },
            )
            if (identity(household) in known) there++ else added += household
        }
        return GuestImport(added, there, bad, matched)
    }

    private fun key(text: String) = text.lowercase().filter { it.isLetterOrDigit() || it.category in MARKS }
    private val MARKS = setOf(CharCategory.NON_SPACING_MARK, CharCategory.COMBINING_SPACING_MARK)
    /** Spreadsheets often drop the first 0 of a phone number, so that difference is ignored. */
    private fun identity(h: Household) = key(h.name) to Numbers.toAscii(h.phone).filter { it.isDigit() }.trimStart('0')

    /**
     * Quotes a cell when needed. A spreadsheet would run text such as "=1+1" as a formula, so that gets a
     * leading apostrophe. Phone numbers such as +880 1711 000000 are safe and stay as they are.
     */
    private fun cell(text: String): String {
        val risky = text.isNotEmpty() && text[0] in "=+-@\t\r" && !PHONE.matches(text)
        val safe = if (risky) "'$text" else text
        return if (safe.any { it in ",\"\r\n" } || safe != safe.trim()) "\"" + safe.replace("\"", "\"\"") + "\"" else safe
    }

    private fun withoutGuard(text: String) = if (text.length > 1 && text[0] == '\'' && text[1] in "=+-@") text.drop(1) else text

    private class Row(val number: Int, val cells: List<String>)

    /** Understands quotes, line breaks inside quotes, and files that use ; or a tab instead of a comma. */
    private fun parse(text: String): List<Row> {
        val separator = text.lineSequence().firstOrNull().orEmpty().let { first -> listOf(',', ';', '\t').maxBy { c -> first.count { it == c } } }
        val rows = mutableListOf<Row>()
        var cells = mutableListOf<String>()
        val cell = StringBuilder()
        var quoted = false
        var i = 0
        fun endRow() {
            cells += cell.toString()
            cell.clear()
            rows += Row(rows.size + 1, cells)
            cells = mutableListOf()
        }
        while (i < text.length) {
            val c = text[i]
            when {
                quoted && c == '"' && text.getOrNull(i + 1) == '"' -> { cell.append('"'); i++ }
                c == '"' && (quoted || cell.isBlank()) -> { if (!quoted) cell.clear(); quoted = !quoted }
                quoted -> cell.append(c)
                c == separator -> { cells += cell.toString(); cell.clear() }
                c == '\n' -> endRow()
                c == '\r' -> if (text.getOrNull(i + 1) != '\n') endRow()
                else -> cell.append(c)
            }
            i++
        }
        if (cell.isNotEmpty() || cells.isNotEmpty()) endRow()
        return rows
    }
}
