package com.khatabondhu.mess

import com.khatabondhu.mess.data.Deposit
import com.khatabondhu.mess.data.Expense
import com.khatabondhu.mess.data.ExpenseKind
import com.khatabondhu.mess.data.Member
import com.khatabondhu.mess.data.Repository
import com.khatabondhu.mess.util.Dates
import kotlinx.coroutines.runBlocking

/** Realistic sample mess data (current month, up to today) used by the screenshot tests. */
object DemoData {
    fun seed(repo: Repository) = runBlocking {
        val now = System.currentTimeMillis()
        val month = Dates.startOfMonth(now)
        val today = Dates.startOfDay(now)
        val days = ((today - month) / Dates.DAY).toInt() + 1
        fun day(i: Int) = Dates.addDays(month, i.coerceIn(0, days - 1))
        fun at(i: Int, hour: Int) = day(i) + hour * 3_600_000L

        val names = listOf(
            Triple("তানভীর আহমেদ", "01800000301", "১"), Triple("রাকিব হাসান", "01800000302", "১"),
            Triple("সাকিব আল মামুন", "01800000303", "২"), Triple("ইমরান হোসেন", "01800000304", "২"),
            Triple("নাঈম ইসলাম", "01800000305", "৩"), Triple("ফাহিম শাহরিয়ার", "01800000306", "৩"),
            Triple("মেহেদী হাসান", "", "৪"),
        )
        val ids = names.map { (n, p, r) -> repo.saveMember(Member(name = n, phone = p, room = r, createdAt = month)) }

        // meals: deterministic pattern, a few days away, some half meals
        for (d in 0 until days) {
            ids.forEachIndexed { i, id ->
                val k = (d * 7 + i * 3) % 11
                val halves = when {
                    i == 4 && d in 6..9 -> 0          // নাঈম went home for a few days
                    k == 0 -> 2
                    k in 1..3 -> 4
                    k == 4 && i % 2 == 0 -> 5
                    else -> 6
                }
                repo.setMeal(id, Dates.addDays(month, d), halves)
            }
        }
        // bazar every other day, rotating
        val amounts = listOf(1650, 1280, 1920, 1430, 1760, 1180, 2050, 1540, 1390, 1870, 1220, 1690, 1480, 1980, 1310, 1600)
        var b = 0
        for (d in 0 until days step 2) {
            val who = ids[b % ids.size]
            val notes = listOf("চাল, ডাল, আলু, পেঁয়াজ", "মুরগি ২ কেজি, সবজি", "রুই মাছ, ডিম ২ ডজন", "গরুর মাংস ১ কেজি, তেল", "সবজি, মসলা, লবণ")
            repo.saveExpense(
                Expense(kind = ExpenseKind.BAZAR, amount = amounts[b % amounts.size] * 100L, date = at(d, 9), memberId = who,
                    selfPaid = b % 3 == 1, note = notes[b % notes.size])
            )
            b++
        }
        listOf("ঘর ভাড়া" to 21000L, "খালার বেতন" to 3500L, "বিদ্যুৎ বিল" to 1850L, "গ্যাস বিল" to 1080L, "ইন্টারনেট" to 1000L)
            .forEachIndexed { i, (cat, taka) -> repo.saveExpense(Expense(kind = ExpenseKind.SHARED, amount = taka * 100, category = cat, date = at(i, 11))) }

        // deposits
        val dep = listOf(6000L, 5000L, 8000L, 4000L, 7000L, 3000L, 6500L)
        ids.forEachIndexed { i, id ->
            repo.saveDeposit(Deposit(memberId = id, amount = dep[i] * 100, date = at(i % 3, 20), note = if (i % 2 == 0) "বিকাশ" else "নগদ"))
        }
        repo.saveDeposit(Deposit(memberId = ids[1], amount = 1500_00, date = at(days - 2, 21), note = "নগদ"))
    }
}
