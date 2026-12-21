package com.khatabondhu.mess.ui

object Routes {
    const val ONBOARDING = "onboarding"
    const val HOME = "home"
    const val MEALS = "meals"
    const val EXPENSES = "expenses"
    const val MEMBERS = "members"
    const val REPORT = "report"
    const val SETTINGS = "settings"

    const val MEMBER = "member/{id}"
    const val MEMBER_EDIT = "memberEdit?id={id}"
    const val EXPENSE = "expense?kind={kind}&id={id}&member={member}"
    const val DEPOSIT = "deposit?id={id}&member={member}"

    fun member(id: Long) = "member/$id"
    fun memberEdit(id: Long = 0) = "memberEdit?id=$id"
    fun expense(kind: Int, id: Long = 0, member: Long = 0) = "expense?kind=$kind&id=$id&member=$member"
    fun deposit(id: Long = 0, member: Long = 0) = "deposit?id=$id&member=$member"

    val topLevel = setOf(HOME, MEALS, EXPENSES, MEMBERS)
}
