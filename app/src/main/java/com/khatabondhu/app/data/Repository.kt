package com.khatabondhu.app.data

import androidx.room.withTransaction
import kotlinx.coroutines.flow.Flow
import org.json.JSONArray
import org.json.JSONObject

class Repository(private val db: AppDatabase) {
    private val partyDao = db.partyDao()
    private val ledgerDao = db.ledgerDao()
    private val cashDao = db.cashDao()

    val partiesWithBalance: Flow<List<PartyWithBalance>> = partyDao.observeAllWithBalance()
    fun party(id: Long): Flow<PartyWithBalance?> = partyDao.observeWithBalance(id)
    fun ledgerFor(partyId: Long): Flow<List<LedgerEntry>> = ledgerDao.observeForParty(partyId)
    fun recentLedger(limit: Int) = ledgerDao.observeRecent(limit)
    fun ledgerBetween(from: Long, to: Long) = ledgerDao.observeBetween(from, to)
    fun ledgerTotals(from: Long, to: Long) = ledgerDao.observeTotals(from, to)
    fun recentCash(limit: Int) = cashDao.observeRecent(limit)
    fun cashBetween(from: Long, to: Long) = cashDao.observeBetween(from, to)

    suspend fun getParty(id: Long) = partyDao.get(id)
    suspend fun saveParty(p: Party): Long =
        if (p.id == 0L) partyDao.insert(p) else { partyDao.update(p); p.id }
    suspend fun deleteParty(p: Party) = partyDao.delete(p)

    suspend fun getEntry(id: Long) = ledgerDao.get(id)
    suspend fun saveEntry(e: LedgerEntry): Long =
        if (e.id == 0L) ledgerDao.insert(e) else { ledgerDao.update(e); e.id }
    suspend fun deleteEntry(e: LedgerEntry) = ledgerDao.delete(e)

    suspend fun getCash(id: Long) = cashDao.get(id)
    suspend fun saveCash(e: CashEntry): Long =
        if (e.id == 0L) cashDao.insert(e) else { cashDao.update(e); e.id }
    suspend fun deleteCash(e: CashEntry) = cashDao.delete(e)

    // ---------------- Backup / restore (plain JSON, stored where the user chooses) -------------

    suspend fun exportJson(settings: AppSettings): String {
        val root = JSONObject()
        root.put("app", "KhataBondhu")
        root.put("version", BACKUP_VERSION)
        root.put("exportedAt", System.currentTimeMillis())
        root.put("shop", JSONObject().apply {
            put("shopName", settings.shopName)
            put("ownerName", settings.ownerName)
            put("shopPhone", settings.shopPhone)
        })
        root.put("parties", JSONArray().apply {
            partyDao.all().forEach {
                put(JSONObject().apply {
                    put("id", it.id); put("name", it.name); put("phone", it.phone)
                    put("address", it.address); put("type", it.type); put("createdAt", it.createdAt)
                })
            }
        })
        root.put("ledger", JSONArray().apply {
            ledgerDao.all().forEach {
                put(JSONObject().apply {
                    put("id", it.id); put("partyId", it.partyId); put("kind", it.kind)
                    put("amount", it.amount); put("note", it.note); put("date", it.date)
                    put("createdAt", it.createdAt)
                })
            }
        })
        root.put("cash", JSONArray().apply {
            cashDao.all().forEach {
                put(JSONObject().apply {
                    put("id", it.id); put("kind", it.kind); put("amount", it.amount)
                    put("category", it.category); put("note", it.note); put("date", it.date)
                    put("createdAt", it.createdAt)
                })
            }
        })
        return root.toString()
    }

    data class ImportResult(val parties: Int, val entries: Int, val cash: Int, val shop: Triple<String, String, String>?)

    /** Replaces ALL current data with the backup. Throws on invalid file. */
    suspend fun importJson(json: String): ImportResult {
        val root = JSONObject(json)
        require(root.optString("app") == "KhataBondhu") { "এটি খাতা বন্ধুর ব্যাকআপ ফাইল নয়" }
        val parties = root.getJSONArray("parties").let { a ->
            (0 until a.length()).map { i ->
                val o = a.getJSONObject(i)
                Party(
                    id = o.getLong("id"), name = o.getString("name"),
                    phone = o.optString("phone"), address = o.optString("address"),
                    type = o.optInt("type"), createdAt = o.optLong("createdAt"),
                )
            }
        }
        val ledger = root.getJSONArray("ledger").let { a ->
            (0 until a.length()).map { i ->
                val o = a.getJSONObject(i)
                LedgerEntry(
                    id = o.getLong("id"), partyId = o.getLong("partyId"), kind = o.getInt("kind"),
                    amount = o.getLong("amount"), note = o.optString("note"), date = o.getLong("date"),
                    createdAt = o.optLong("createdAt"),
                )
            }
        }
        val cash = root.getJSONArray("cash").let { a ->
            (0 until a.length()).map { i ->
                val o = a.getJSONObject(i)
                CashEntry(
                    id = o.getLong("id"), kind = o.getInt("kind"), amount = o.getLong("amount"),
                    category = o.optString("category"), note = o.optString("note"),
                    date = o.getLong("date"), createdAt = o.optLong("createdAt"),
                )
            }
        }
        db.withTransaction {
            ledgerDao.clear(); cashDao.clear(); partyDao.clear()
            partyDao.insertAll(parties)
            ledgerDao.insertAll(ledger)
            cashDao.insertAll(cash)
        }
        val shop = root.optJSONObject("shop")?.let {
            Triple(it.optString("shopName"), it.optString("ownerName"), it.optString("shopPhone"))
        }
        return ImportResult(parties.size, ledger.size, cash.size, shop)
    }

    suspend fun deleteAll() = db.withTransaction {
        ledgerDao.clear(); cashDao.clear(); partyDao.clear()
    }

    companion object {
        const val BACKUP_VERSION = 1

        val expenseCategories = listOf(
            "মাল কেনা", "দোকান ভাড়া", "বিদ্যুৎ বিল", "কর্মচারী বেতন",
            "যাতায়াত", "নাস্তা/খাবার", "মেরামত", "অন্যান্য",
        )
        val saleCategories = listOf("নগদ বিক্রি", "মোবাইল ব্যাংকিং", "পাইকারি বিক্রি", "অন্যান্য")
    }
}
