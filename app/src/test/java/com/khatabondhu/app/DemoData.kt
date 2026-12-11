package com.khatabondhu.app

import com.khatabondhu.app.data.CashEntry
import com.khatabondhu.app.data.CashKind
import com.khatabondhu.app.data.EntryKind
import com.khatabondhu.app.data.LedgerEntry
import com.khatabondhu.app.data.Party
import com.khatabondhu.app.data.PartyType
import com.khatabondhu.app.data.Repository
import com.khatabondhu.app.util.Dates
import kotlinx.coroutines.runBlocking

/** Realistic sample shop data used by the screenshot tests. */
object DemoData {
    private fun at(daysAgo: Int, hour: Int, min: Int = 0): Long =
        Dates.startOfDay(System.currentTimeMillis()) - daysAgo * Dates.DAY + (hour * 60 + min) * 60_000L

    fun seed(repo: Repository) = runBlocking {
        val now = System.currentTimeMillis()
        val nowHour = ((now - Dates.startOfDay(now)) / 3_600_000L).toInt()
        // keep "today" entries in the past relative to the clock
        fun today(h: Int, m: Int = 0) = at(0, minOf(h, maxOf(0, nowHour - 1)), m)

        val customers = listOf(
            "করিম উদ্দিন" to "01800000101", "সালমা বেগম" to "01800000102", "রাকিব হাসান" to "01800000103",
            "নাসির মিয়া" to "01800000104", "জাহানারা খাতুন" to "01800000105", "আবুল কাশেম" to "",
            "মো. ফারুক" to "01800000107",
        ).map { (n, p) -> repo.saveParty(Party(name = n, phone = p, type = PartyType.CUSTOMER, createdAt = at(20, 9))) }
        val suppliers = listOf("নূর এন্টারপ্রাইজ" to "01900000201", "সততা ট্রেডার্স" to "01900000202")
            .map { (n, p) -> repo.saveParty(Party(name = n, phone = p, type = PartyType.SUPPLIER, createdAt = at(20, 9))) }

        fun led(p: Long, k: Int, taka: Long, note: String, d: Long) =
            runBlocking { repo.saveEntry(LedgerEntry(partyId = p, kind = k, amount = taka * 100, note = note, date = d)) }

        // করিম উদ্দিন – detailed history for the ledger screenshot
        led(customers[0], EntryKind.DUE, 2450, "চাল ২৫ কেজি, ডাল ৫ কেজি", at(9, 10))
        led(customers[0], EntryKind.PAYMENT, 1500, "নগদ", at(7, 18))
        led(customers[0], EntryKind.DUE, 860, "সয়াবিন তেল ২ লিটার, চিনি", at(5, 11))
        led(customers[0], EntryKind.DUE, 1320, "মুদি বাজার", at(3, 19))
        led(customers[0], EntryKind.PAYMENT, 1000, "মোবাইল ব্যাংকিং", at(1, 17))
        led(customers[0], EntryKind.DUE, 3150, "মাসিক বাজার", today(10, 15))
        led(customers[1], EntryKind.DUE, 4200, "", at(6, 12))
        led(customers[1], EntryKind.PAYMENT, 1200, "", today(9, 40))
        led(customers[2], EntryKind.DUE, 1850, "সাবান, শ্যাম্পু", at(2, 16))
        led(customers[3], EntryKind.DUE, 6500, "চালের বস্তা", at(4, 13))
        led(customers[3], EntryKind.PAYMENT, 2000, "", at(1, 11))
        led(customers[4], EntryKind.DUE, 920, "", at(0, 8))
        led(customers[5], EntryKind.DUE, 1500, "", at(8, 15))
        led(customers[5], EntryKind.PAYMENT, 1500, "", at(2, 15))
        led(customers[6], EntryKind.PAYMENT, 500, "অগ্রিম", at(1, 12))
        led(suppliers[0], EntryKind.DUE, 18500, "চাল ও ডাল", at(6, 10))
        led(suppliers[0], EntryKind.PAYMENT, 10000, "", at(2, 10))
        led(suppliers[1], EntryKind.DUE, 7200, "তেল ও চিনি", at(3, 11))

        fun cash(k: Int, taka: Long, cat: String, d: Long, note: String = "") =
            runBlocking { repo.saveCash(CashEntry(kind = k, amount = taka * 100, category = cat, note = note, date = d)) }
        val sales = listOf(8200, 6900, 9500, 7400, 10200, 8800)
        sales.forEachIndexed { i, v ->
            cash(CashKind.SALE, v.toLong(), "নগদ বিক্রি", at(6 - i, 20))
            cash(CashKind.SALE, (v / 4).toLong(), "মোবাইল ব্যাংকিং", at(6 - i, 13))
            cash(CashKind.EXPENSE, (v / 5).toLong(), if (i % 2 == 0) "মাল কেনা" else "নাস্তা/খাবার", at(6 - i, 15))
        }
        cash(CashKind.EXPENSE, 6000, "দোকান ভাড়া", at(4, 10))
        cash(CashKind.EXPENSE, 1250, "বিদ্যুৎ বিল", at(2, 12))
        cash(CashKind.SALE, 5640, "নগদ বিক্রি", today(12, 30))
        cash(CashKind.SALE, 1850, "মোবাইল ব্যাংকিং", today(11, 5))
        cash(CashKind.EXPENSE, 350, "যাতায়াত", today(9, 20), "মাল আনার ভ্যান ভাড়া")
        cash(CashKind.EXPENSE, 180, "নাস্তা/খাবার", today(8, 10))
    }
}
