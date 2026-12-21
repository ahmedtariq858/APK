package com.khatabondhu.mess.data

/**
 * Standard Bangladeshi mess accounting for one month:
 *   meal rate      = total bazar ÷ total meals
 *   member cost    = own meals × meal rate + equal share of the other (shared) costs
 *   member balance = money given (deposits + bazar/costs paid from own pocket) − member cost
 *                    positive → মেস থেকে পাবে, negative → মেসকে দেবে
 */
data class MemberSummary(
    val member: Member,
    val mealHalves: Int,
    val mealCost: Long,
    val sharedShare: Long,
    val deposit: Long,
    val selfPaid: Long,
) {
    val meals: Double get() = mealHalves / 2.0
    val totalCost: Long get() = mealCost + sharedShare
    val given: Long get() = deposit + selfPaid
    val balance: Long get() = given - totalCost
}

data class MonthSummary(
    val totalBazar: Long = 0,
    val totalShared: Long = 0,
    val totalMealHalves: Int = 0,
    /** poisha per meal (may have a fraction) */
    val mealRate: Double = 0.0,
    val totalDeposit: Long = 0,
    val totalSelfPaid: Long = 0,
    /** cash that should be with the manager = deposits − costs paid from the fund */
    val fundCash: Long = 0,
    val members: List<MemberSummary> = emptyList(),
) {
    val totalMeals: Double get() = totalMealHalves / 2.0
    val totalCost: Long get() = totalBazar + totalShared
    val sharedPerMember: Long get() = if (members.isEmpty()) 0 else totalShared / members.size
    /** bazar was entered but nobody has meals yet → rate can't be computed */
    val bazarWithoutMeals: Boolean get() = totalBazar > 0 && totalMealHalves == 0
}

object MessCalc {
    fun compute(
        members: List<Member>,
        meals: List<Meal>,
        expenses: List<Expense>,
        deposits: List<Deposit>,
    ): MonthSummary {
        val halvesBy = meals.groupBy { it.memberId }.mapValues { (_, v) -> v.sumOf { it.halves } }
        val depositBy = deposits.groupBy { it.memberId }.mapValues { (_, v) -> v.sumOf { it.amount } }
        val selfPaidBy = expenses.filter { it.selfPaid && it.memberId != null }
            .groupBy { it.memberId!! }.mapValues { (_, v) -> v.sumOf { it.amount } }

        // Everyone currently living in the mess, plus anyone who left but has activity this month.
        val involved = members.filter {
            it.active || (halvesBy[it.id] ?: 0) > 0 || depositBy.containsKey(it.id) || selfPaidBy.containsKey(it.id)
        }

        val totalBazar = expenses.filter { it.kind == ExpenseKind.BAZAR }.sumOf { it.amount }
        val totalShared = expenses.filter { it.kind == ExpenseKind.SHARED }.sumOf { it.amount }
        val totalHalves = involved.sumOf { halvesBy[it.id] ?: 0 }

        val mealCosts = if (totalHalves > 0) allocate(totalBazar, involved.map { (halvesBy[it.id] ?: 0).toLong() })
        else List(involved.size) { 0L }
        val shares = if (involved.isNotEmpty()) allocate(totalShared, List(involved.size) { 1L }) else emptyList()

        val rows = involved.mapIndexed { i, m ->
            MemberSummary(
                member = m,
                mealHalves = halvesBy[m.id] ?: 0,
                mealCost = mealCosts[i],
                sharedShare = shares[i],
                deposit = depositBy[m.id] ?: 0,
                selfPaid = selfPaidBy[m.id] ?: 0,
            )
        }
        val totalDeposit = deposits.sumOf { it.amount }
        return MonthSummary(
            totalBazar = totalBazar,
            totalShared = totalShared,
            totalMealHalves = totalHalves,
            mealRate = if (totalHalves > 0) totalBazar * 2.0 / totalHalves else 0.0,
            totalDeposit = totalDeposit,
            totalSelfPaid = selfPaidBy.values.sum(),
            fundCash = totalDeposit - expenses.filter { !it.selfPaid }.sumOf { it.amount },
            members = rows,
        )
    }

    /**
     * Splits [total] in proportion to [weights] so the parts are whole poisha and add up EXACTLY to total
     * (largest-remainder method).
     */
    fun allocate(total: Long, weights: List<Long>): List<Long> {
        val sum = weights.sum()
        if (sum <= 0L || weights.isEmpty()) return List(weights.size) { 0L }
        val exact = weights.map { total.toBigInteger() * it.toBigInteger() }
        val base = exact.map { (it / sum.toBigInteger()).toLong() }.toMutableList()
        var left = total - base.sum()
        val order = exact.indices.sortedByDescending { (exact[it] % sum.toBigInteger()).toLong() }
        var k = 0
        while (left > 0 && order.isNotEmpty()) { base[order[k % order.size]]++; left--; k++ }
        return base
    }
}
