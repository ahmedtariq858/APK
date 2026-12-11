package com.khatabondhu.app.ui

object Routes {
    const val ONBOARDING = "onboarding"
    const val HOME = "home"
    const val PARTIES = "parties"
    const val CASHBOOK = "cashbook"
    const val REPORTS = "reports"
    const val SETTINGS = "settings"

    const val PARTY = "party/{id}"
    const val PARTY_EDIT = "partyEdit?type={type}&id={id}"
    const val ENTRY = "entry/{partyId}?kind={kind}&id={id}"
    const val CASH = "cash?kind={kind}&id={id}"

    fun party(id: Long) = "party/$id"
    fun partyEdit(type: Int, id: Long = 0) = "partyEdit?type=$type&id=$id"
    fun entry(partyId: Long, kind: Int, id: Long = 0) = "entry/$partyId?kind=$kind&id=$id"
    fun cash(kind: Int, id: Long = 0) = "cash?kind=$kind&id=$id"

    val topLevel = setOf(HOME, PARTIES, CASHBOOK, REPORTS)
}
