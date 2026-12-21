package com.khatabondhu.mess

import androidx.test.core.app.ApplicationProvider
import com.khatabondhu.mess.data.AppDatabase
import com.khatabondhu.mess.data.AppSettings
import com.khatabondhu.mess.data.Deposit
import com.khatabondhu.mess.data.Expense
import com.khatabondhu.mess.data.ExpenseKind
import com.khatabondhu.mess.data.Member
import com.khatabondhu.mess.data.Repository
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class RepositoryTest {
    private val ctx = ApplicationProvider.getApplicationContext<MessApp>()

    @Test fun setMealUpsertsAndZeroDeletes() = runBlocking {
        val repo = Repository(AppDatabase.inMemory(ctx))
        val id = repo.saveMember(Member(name = "রাকিব"))
        repo.setMeal(id, 1000, 4)
        repo.setMeal(id, 1000, 5)
        assertEquals(listOf(5), repo.mealsForDay(1000).map { it.halves })
        repo.setMeal(id, 1000, 0)
        assertEquals(0, repo.mealsForDay(1000).size)
    }

    @Test fun deletingMemberKeepsExpenseButDropsMealsAndDeposits() = runBlocking {
        val repo = Repository(AppDatabase.inMemory(ctx))
        val id = repo.saveMember(Member(name = "সাকিব"))
        repo.setMeal(id, 10, 2)
        repo.saveDeposit(Deposit(memberId = id, amount = 500_00, date = 10))
        repo.saveExpense(Expense(kind = ExpenseKind.BAZAR, amount = 300_00, date = 10, memberId = id))
        repo.deleteMember(repo.getMember(id)!!)
        assertEquals(0, repo.mealsBetween(0, 100).first().size)
        assertEquals(0, repo.depositsBetween(0, 100).first().size)
        val e = repo.expensesBetween(0, 100).first().single()
        assertEquals(null, e.memberId)
    }

    @Test fun backupRoundTripRestoresEverything() = runBlocking {
        val a = Repository(AppDatabase.inMemory(ctx))
        val m1 = a.saveMember(Member(name = "তানভীর", phone = "01800000001", room = "২"))
        val m2 = a.saveMember(Member(name = "ইমরান", active = false))
        a.setMeal(m1, 100, 6); a.setMeal(m2, 100, 3)
        a.saveExpense(Expense(kind = ExpenseKind.BAZAR, amount = 1234_50, date = 100, memberId = m1, selfPaid = true, note = "মাছ"))
        a.saveExpense(Expense(kind = ExpenseKind.SHARED, amount = 8000_00, date = 100, category = "ঘর ভাড়া"))
        a.saveDeposit(Deposit(memberId = m2, amount = 3000_00, date = 100))
        val json = a.exportJson(AppSettings(messName = "আল-আমিন মেস", managerName = "তানভীর", managerPhone = "01800000001"))

        val b = Repository(AppDatabase.inMemory(ctx))
        b.saveMember(Member(name = "পুরোনো"))
        val r = b.importJson(json)
        assertEquals(2, r.members)
        assertEquals("আল-আমিন মেস", r.mess?.first)
        val members = b.members.first()
        assertEquals(setOf("তানভীর", "ইমরান"), members.map { it.name }.toSet())
        assertEquals(false, members.first { it.name == "ইমরান" }.active)
        assertEquals(9, b.mealsBetween(0, 1000).first().sumOf { it.halves })
        val ex = b.expensesBetween(0, 1000).first()
        assertEquals(9234_50L, ex.sumOf { it.amount })
        val bazar = ex.first { it.kind == ExpenseKind.BAZAR }
        assertEquals(true, bazar.selfPaid)
        assertEquals("তানভীর", members.first { it.id == bazar.memberId }.name)
        assertEquals(3000_00L, b.depositsBetween(0, 1000).first().single().amount)
    }

    @Test(expected = Exception::class)
    fun importRejectsForeignFile() { runBlocking { Repository(AppDatabase.inMemory(ctx)).importJson("""{"app":"other"}""") } }
}
