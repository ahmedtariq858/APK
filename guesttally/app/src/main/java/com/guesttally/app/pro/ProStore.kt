package com.guesttally.app.pro

import android.app.Activity
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.StateFlow

enum class ProStatus {
    CHECKING,

    /** Ready to buy. */
    READY,

    /** Paid with a slow method. Google Play is still waiting for the money. */
    PENDING,

    /** No internet, no Google Play, or no Google account. */
    UNAVAILABLE,
}

/** [price] is written by Google Play in the buyer's own currency. */
data class ProState(val status: ProStatus = ProStatus.CHECKING, val price: String? = null)

enum class ProEvent { BOUGHT, PENDING, FAILED, RESTORED, NOTHING_TO_RESTORE, NOT_CHECKED }

/**
 * The one-time Pro purchase. Whether the user has Pro is kept in the settings, so it works offline.
 * The public app uses Google Play. The test APK has its own version, which takes no money.
 */
interface ProStore {
    val state: StateFlow<ProState>
    val events: Flow<ProEvent>

    /** Asks again only when there is something to check, so people who never use Pro never contact Google Play. */
    fun checkAtStart()

    /** Loads the price and looks for an earlier purchase. */
    fun open()
    fun restore()
    fun buy(activity: Activity)
}
