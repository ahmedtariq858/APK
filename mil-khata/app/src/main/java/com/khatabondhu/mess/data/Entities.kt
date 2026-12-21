package com.khatabondhu.mess.data

import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

@Entity(tableName = "members")
data class Member(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val phone: String = "",
    val room: String = "",
    /** false = left the mess (kept for old months' history) */
    val active: Boolean = true,
    val createdAt: Long = System.currentTimeMillis(),
)

/** Meals of one member on one day. Stored in HALF-meal units: 1 meal = 2, ½ meal = 1. */
@Entity(
    tableName = "meals",
    foreignKeys = [ForeignKey(Member::class, ["id"], ["memberId"], onDelete = ForeignKey.CASCADE)],
    indices = [Index(value = ["memberId", "day"], unique = true), Index("day")],
)
data class Meal(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val memberId: Long,
    /** start of day, local time */
    val day: Long,
    val halves: Int,
)

object ExpenseKind {
    /** বাজার – divided by meals */
    const val BAZAR = 0
    /** ভাড়া, বিল, খালার বেতন… – divided equally between members */
    const val SHARED = 1
}

@Entity(
    tableName = "expenses",
    foreignKeys = [ForeignKey(Member::class, ["id"], ["memberId"], onDelete = ForeignKey.SET_NULL)],
    indices = [Index("date"), Index("memberId")],
)
data class Expense(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val kind: Int,
    /** poisha */
    val amount: Long,
    val category: String = "",
    val note: String = "",
    val date: Long,
    /** who did the bazar / paid */
    val memberId: Long? = null,
    /** paid with the member's own money (counts as that member's deposit) instead of the mess fund */
    val selfPaid: Boolean = false,
    val createdAt: Long = System.currentTimeMillis(),
)

/** Money a member gives to the mess fund (manager). */
@Entity(
    tableName = "deposits",
    foreignKeys = [ForeignKey(Member::class, ["id"], ["memberId"], onDelete = ForeignKey.CASCADE)],
    indices = [Index("date"), Index("memberId")],
)
data class Deposit(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val memberId: Long,
    /** poisha */
    val amount: Long,
    val note: String = "",
    val date: Long,
    val createdAt: Long = System.currentTimeMillis(),
)
