package com.khatabondhu.mess.data

import androidx.room.withTransaction
import kotlinx.coroutines.flow.Flow
import org.json.JSONArray
import org.json.JSONObject

class Repository(private val db: AppDatabase) {
    private val memberDao = db.memberDao()
    private val mealDao = db.mealDao()
    private val expenseDao = db.expenseDao()
    private val depositDao = db.depositDao()

    val members: Flow<List<Member>> = memberDao.observeAll()
    fun member(id: Long) = memberDao.observe(id)
    fun mealsBetween(from: Long, to: Long) = mealDao.observeBetween(from, to)
    fun expensesBetween(from: Long, to: Long) = expenseDao.observeBetween(from, to)
    fun depositsBetween(from: Long, to: Long) = depositDao.observeBetween(from, to)

    suspend fun getMember(id: Long) = memberDao.get(id)
    suspend fun saveMember(m: Member): Long = if (m.id == 0L) memberDao.insert(m) else { memberDao.update(m); m.id }
    suspend fun deleteMember(m: Member) = memberDao.delete(m)

    /** halves = 0 removes the row */
    suspend fun setMeal(memberId: Long, day: Long, halves: Int) {
        if (halves <= 0) mealDao.delete(memberId, day)
        else mealDao.upsert((mealDao.get(memberId, day) ?: Meal(memberId = memberId, day = day, halves = 0)).copy(halves = halves))
    }
    suspend fun mealsForDay(day: Long) = mealDao.forDay(day)

    suspend fun getExpense(id: Long) = expenseDao.get(id)
    suspend fun saveExpense(e: Expense): Long = if (e.id == 0L) expenseDao.insert(e) else { expenseDao.update(e); e.id }
    suspend fun deleteExpense(e: Expense) = expenseDao.delete(e)

    suspend fun getDeposit(id: Long) = depositDao.get(id)
    suspend fun saveDeposit(d: Deposit): Long = if (d.id == 0L) depositDao.insert(d) else { depositDao.update(d); d.id }
    suspend fun deleteDeposit(d: Deposit) = depositDao.delete(d)

    suspend fun deleteAll() = db.withTransaction {
        mealDao.clear(); expenseDao.clear(); depositDao.clear(); memberDao.clear()
    }

    // ---------------- Backup / restore ----------------

    suspend fun exportJson(s: AppSettings): String = JSONObject().apply {
        put("app", APP_ID); put("version", 1); put("exportedAt", System.currentTimeMillis())
        put("mess", JSONObject().put("messName", s.messName).put("managerName", s.managerName).put("managerPhone", s.managerPhone))
        put("members", JSONArray().apply {
            memberDao.all().forEach {
                put(JSONObject().put("id", it.id).put("name", it.name).put("phone", it.phone)
                    .put("room", it.room).put("active", it.active).put("createdAt", it.createdAt))
            }
        })
        put("meals", JSONArray().apply {
            mealDao.all().forEach { put(JSONObject().put("memberId", it.memberId).put("day", it.day).put("halves", it.halves)) }
        })
        put("expenses", JSONArray().apply {
            expenseDao.all().forEach {
                put(JSONObject().put("id", it.id).put("kind", it.kind).put("amount", it.amount).put("category", it.category)
                    .put("note", it.note).put("date", it.date).put("memberId", it.memberId ?: JSONObject.NULL)
                    .put("selfPaid", it.selfPaid).put("createdAt", it.createdAt))
            }
        })
        put("deposits", JSONArray().apply {
            depositDao.all().forEach {
                put(JSONObject().put("id", it.id).put("memberId", it.memberId).put("amount", it.amount)
                    .put("note", it.note).put("date", it.date).put("createdAt", it.createdAt))
            }
        })
    }.toString()

    data class ImportResult(val members: Int, val entries: Int, val mess: Triple<String, String, String>?)

    /** Replaces ALL data with the backup. Throws on an invalid file. */
    suspend fun importJson(json: String): ImportResult {
        val root = JSONObject(json)
        require(root.optString("app") == APP_ID) { "এটি মেস বন্ধুর ব্যাকআপ ফাইল নয়" }
        fun arr(n: String) = root.getJSONArray(n).let { a -> (0 until a.length()).map { a.getJSONObject(it) } }
        val members = arr("members").map {
            Member(it.getLong("id"), it.getString("name"), it.optString("phone"), it.optString("room"),
                it.optBoolean("active", true), it.optLong("createdAt"))
        }
        val meals = arr("meals").map { Meal(memberId = it.getLong("memberId"), day = it.getLong("day"), halves = it.getInt("halves")) }
        val expenses = arr("expenses").map {
            Expense(it.getLong("id"), it.getInt("kind"), it.getLong("amount"), it.optString("category"), it.optString("note"),
                it.getLong("date"), if (it.isNull("memberId")) null else it.getLong("memberId"), it.optBoolean("selfPaid"), it.optLong("createdAt"))
        }
        val deposits = arr("deposits").map {
            Deposit(it.getLong("id"), it.getLong("memberId"), it.getLong("amount"), it.optString("note"), it.getLong("date"), it.optLong("createdAt"))
        }
        db.withTransaction {
            mealDao.clear(); expenseDao.clear(); depositDao.clear(); memberDao.clear()
            memberDao.insertAll(members); mealDao.insertAll(meals)
            expenseDao.insertAll(expenses); depositDao.insertAll(deposits)
        }
        val mess = root.optJSONObject("mess")?.let { Triple(it.optString("messName"), it.optString("managerName"), it.optString("managerPhone")) }
        return ImportResult(members.size, meals.size + expenses.size + deposits.size, mess)
    }

    companion object {
        const val APP_ID = "MessBondhu"
        val sharedCategories = listOf(
            "ঘর ভাড়া", "বিদ্যুৎ বিল", "গ্যাস বিল", "পানি বিল", "ইন্টারনেট", "খালার বেতন", "ময়লা বিল", "অন্যান্য",
        )
    }
}
