package com.khatabondhu.mess

import com.khatabondhu.mess.data.Deposit
import com.khatabondhu.mess.data.Expense
import com.khatabondhu.mess.data.ExpenseKind
import com.khatabondhu.mess.data.Meal
import com.khatabondhu.mess.data.Member
import com.khatabondhu.mess.data.MessCalc
import org.junit.Assert.assertEquals
import org.junit.Test

class MessCalcTest {
    private val a = Member(id = 1, name = "A")
    private val b = Member(id = 2, name = "B")
    private val c = Member(id = 3, name = "C")

    @Test fun allocateAddsUpExactly() {
        val parts = MessCalc.allocate(100_00, listOf(1, 1, 1))
        assertEquals(100_00L, parts.sum())
        assertEquals(listOf(33_34L, 33_33L, 33_33L), parts)
        assertEquals(listOf(0L, 0L), MessCalc.allocate(500, listOf(0, 0)))
        val odd = MessCalc.allocate(12345_67, listOf(37, 41, 29, 13))
        assertEquals(12345_67L, odd.sum())
    }

    @Test fun mealRateAndBalances() {
        val meals = listOf(
            Meal(memberId = 1, day = 1, halves = 6), // 3 meals
            Meal(memberId = 1, day = 2, halves = 4), // 2 meals
            Meal(memberId = 2, day = 1, halves = 6), // 3 meals
            Meal(memberId = 3, day = 1, halves = 4), // 2 meals
        ) // total 10 meals
        val expenses = listOf(
            Expense(kind = ExpenseKind.BAZAR, amount = 600_00, date = 1, memberId = 1, selfPaid = true),
            Expense(kind = ExpenseKind.BAZAR, amount = 400_00, date = 2), // from fund
            Expense(kind = ExpenseKind.SHARED, amount = 300_00, category = "বিদ্যুৎ বিল", date = 3),
        )
        val deposits = listOf(Deposit(memberId = 2, amount = 1000_00, date = 1), Deposit(memberId = 3, amount = 200_00, date = 1))
        val s = MessCalc.compute(listOf(a, b, c), meals, expenses, deposits)

        assertEquals(20, s.totalMealHalves)
        assertEquals(100_00.0, s.mealRate, 1e-9) // ৳1000 / 10 meals = ৳100
        assertEquals(100_00L, s.sharedPerMember)
        val ra = s.members.first { it.member.id == 1L }
        assertEquals(500_00L, ra.mealCost)
        assertEquals(600_00L, ra.totalCost)
        assertEquals(0L, ra.balance) // paid 600 by own bazar
        val rb = s.members.first { it.member.id == 2L }
        assertEquals(400_00L, rb.totalCost)
        assertEquals(600_00L, rb.balance) // gets 600 back
        val rc = s.members.first { it.member.id == 3L }
        assertEquals(-100_00L, rc.balance) // 300 cost, 200 given
        // fund: 1200 deposits - 400 bazar - 300 bill = 500
        assertEquals(500_00L, s.fundCash)
        // everyone's balances net to the fund cash in hand
        assertEquals(s.fundCash, s.members.sumOf { it.balance })
    }

    @Test fun leftMemberWithoutActivityIsExcluded() {
        val gone = Member(id = 4, name = "D", active = false)
        val s = MessCalc.compute(
            listOf(a, b, gone), emptyList(),
            listOf(Expense(kind = ExpenseKind.SHARED, amount = 100_00, date = 1)), emptyList(),
        )
        assertEquals(2, s.members.size)
        assertEquals(50_00L, s.sharedPerMember)
    }

    @Test fun bazarWithoutMealsIsFlagged() {
        val s = MessCalc.compute(listOf(a), emptyList(), listOf(Expense(kind = ExpenseKind.BAZAR, amount = 10_00, date = 1)), emptyList())
        assertEquals(true, s.bazarWithoutMeals)
        assertEquals(0L, s.members.single().mealCost)
    }
}
