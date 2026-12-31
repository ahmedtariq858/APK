package com.guesttally.app

import android.app.Activity
import com.android.billingclient.api.*
import com.android.billingclient.api.BillingClient.BillingResponseCode as Code
import com.guesttally.app.domain.Settings
import com.guesttally.app.domain.SettingsRepository
import com.guesttally.app.pro.PlayProStore
import com.guesttally.app.pro.ProEvent
import com.guesttally.app.pro.ProStatus
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner

/** Runs the real purchase code against a stand-in for Google Play. Only a real Play Console product can test the rest. */
@RunWith(RobolectricTestRunner::class)
class ProTest {
    private class MemorySettings : SettingsRepository {
        override val settings = MutableStateFlow(Settings())
        override suspend fun update(change: (Settings) -> Settings) { settings.value = change(settings.value) }
    }

    /** Google Play as the test wants it to be. */
    private class FakePlay(private val listener: PurchasesUpdatedListener) : BillingClient() {
        var online = true
        var silent = false
        var acknowledges = true
        var owned = listOf<Purchase>()
        var acknowledged = 0
        var connections = 0
        var flow = Code.OK
        private var ready = false
        private fun result(code: Int) = BillingResult.newBuilder().setResponseCode(code).build()
        fun buyerFinishes(code: Int, purchases: List<Purchase>? = null) = listener.onPurchasesUpdated(result(code), purchases)

        override fun isReady() = ready
        override fun startConnection(l: BillingClientStateListener) {
            connections++
            if (silent) return
            ready = online
            l.onBillingSetupFinished(result(if (online) Code.OK else Code.BILLING_UNAVAILABLE))
            // Google Play may report twice. The second time must do no harm.
            l.onBillingServiceDisconnected()
        }
        override fun queryPurchasesAsync(p: QueryPurchasesParams, l: PurchasesResponseListener) =
            l.onQueryPurchasesResponse(result(if (online) Code.OK else Code.NETWORK_ERROR), if (online) owned else emptyList())
        override fun queryProductDetailsAsync(p: QueryProductDetailsParams, l: ProductDetailsResponseListener) {
            val json = JSONObject("""{"productId":"guesttally_pro","type":"inapp","title":"Pro","name":"Pro","description":"d","localizedIn":["en"],"skuDetailsToken":"t",
                "oneTimePurchaseOfferDetails":{"priceAmountMicros":500000000,"priceCurrencyCode":"BDT","formattedPrice":"৳500","offerIdToken":"o"}}""")
            val make = ProductDetails::class.java.getDeclaredConstructor(String::class.java).apply { isAccessible = true }
            l.onProductDetailsResponse(result(Code.OK), QueryProductDetailsResult.create(listOf(make.newInstance(json.toString())), emptyList()))
        }
        override fun acknowledgePurchase(p: AcknowledgePurchaseParams, l: AcknowledgePurchaseResponseListener) {
            if (acknowledges) acknowledged++
            l.onAcknowledgePurchaseResponse(result(if (acknowledges) Code.OK else Code.NETWORK_ERROR))
        }
        override fun launchBillingFlow(a: Activity, p: BillingFlowParams) = result(flow)
        override fun endConnection() = Unit
        override fun getConnectionState() = 0
        override fun isFeatureSupported(f: String) = result(Code.OK)
        override fun getSupportedSubscriptionManagementActions() = throw UnsupportedOperationException()
        override fun launchSubscriptionManagementActionFlow(a: Activity, p: SubscriptionManagementActionFlowParams, l: SubscriptionManagementActionFlowResponseListener) = throw UnsupportedOperationException()
        override fun consumeAsync(p: ConsumeParams, l: ConsumeResponseListener) = throw UnsupportedOperationException()
        override fun showInAppMessages(a: Activity, p: InAppMessageParams, l: InAppMessageResponseListener) = throw UnsupportedOperationException()
        override fun getBillingConfigAsync(p: GetBillingConfigParams, l: BillingConfigResponseListener) = throw UnsupportedOperationException()
        override fun isAlternativeBillingOnlyAvailableAsync(l: AlternativeBillingOnlyAvailabilityListener) = throw UnsupportedOperationException()
        override fun createAlternativeBillingOnlyReportingDetailsAsync(l: AlternativeBillingOnlyReportingDetailsListener) = throw UnsupportedOperationException()
        override fun showAlternativeBillingOnlyInformationDialog(a: Activity, l: AlternativeBillingOnlyInformationDialogListener) = throw UnsupportedOperationException()
        override fun isExternalOfferAvailableAsync(l: ExternalOfferAvailabilityListener) = throw UnsupportedOperationException()
        override fun createExternalOfferReportingDetailsAsync(l: ExternalOfferReportingDetailsListener) = throw UnsupportedOperationException()
        override fun showExternalOfferInformationDialog(a: Activity, l: ExternalOfferInformationDialogListener) = throw UnsupportedOperationException()
        override fun isBillingProgramAvailableAsync(i: Int, l: BillingProgramAvailabilityListener) = throw UnsupportedOperationException()
        override fun createBillingProgramReportingDetailsAsync(p: BillingProgramReportingDetailsParams, l: BillingProgramReportingDetailsListener) = throw UnsupportedOperationException()
        override fun launchExternalLink(a: Activity, p: LaunchExternalLinkParams, l: LaunchExternalLinkResponseListener) = throw UnsupportedOperationException()
        override fun showBillingProgramInformationDialog(a: Activity, p: BillingProgramInformationDialogParams, l: BillingProgramInformationDialogListener) = throw UnsupportedOperationException()
        override fun getBillingChoiceInfoAsync(p: GetBillingChoiceInfoParams, l: BillingChoiceInfoResponseListener) = throw UnsupportedOperationException()
    }

    private fun purchase(pending: Boolean = false, acknowledged: Boolean = false, product: String = PlayProStore.PRODUCT) = Purchase(
        """{"orderId":"1","packageName":"p","productId":"$product","purchaseTime":1,"purchaseState":${if (pending) 4 else 0},"purchaseToken":"t","acknowledged":$acknowledged}""", "s",
    )

    private val settings = MemorySettings()
    private lateinit var play: FakePlay
    private var made = 0
    private val events = mutableListOf<ProEvent>()
    private fun TestScope.store(): PlayProStore {
        val scope = CoroutineScope(backgroundScope.coroutineContext + UnconfinedTestDispatcher(testScheduler))
        return PlayProStore(settings, scope) { listener -> made++; FakePlay(listener).also { play = it; before(it) } }
            .also { s -> scope.launch { s.events.collect { events += it } } }
    }
    private var before: (FakePlay) -> Unit = {}
    private val activity by lazy { Robolectric.buildActivity(Activity::class.java).setup().get() }
    private val now get() = settings.settings.value

    @Test fun buyingTurnsProOnAndConfirmsIt() = runTest {
        val store = store()
        store.open()
        assertEquals("৳500", store.state.first { it.status == ProStatus.READY }.price)
        store.buy(activity)
        assertTrue("found again if the app is closed now", now.proUnsettled)
        play.buyerFinishes(Code.OK, listOf(purchase()))
        assertTrue(now.pro)
        assertFalse(now.proUnsettled)
        assertEquals(1, play.acknowledged)
        assertEquals(listOf(ProEvent.BOUGHT), events)
    }

    @Test fun cancellingAndFailingGiveNothing() = runTest {
        val store = store()
        store.open()
        store.buy(activity)
        play.buyerFinishes(Code.USER_CANCELED)
        assertFalse(now.pro || now.proUnsettled)
        play.flow = Code.NETWORK_ERROR
        store.buy(activity)
        assertFalse(now.pro)
        assertTrue("asked again at the next start, in case money was taken", now.proUnsettled)
        assertEquals(listOf(ProEvent.FAILED), events)
    }

    @Test fun slowPaymentTurnsProOnLater() = runTest {
        val store = store()
        store.open()
        store.buy(activity)
        play.buyerFinishes(Code.OK, listOf(purchase(pending = true)))
        assertFalse(now.pro)
        assertEquals(ProStatus.PENDING, store.state.value.status)
        assertEquals(listOf(ProEvent.PENDING), events)
        // The app starts again after the money arrived.
        before = { it.owned = listOf(purchase()) }
        store().checkAtStart()
        assertTrue(now.pro)
        assertFalse(now.proUnsettled)
    }

    @Test fun unconfirmedPurchaseIsTriedAgain() = runTest {
        before = { it.owned = listOf(purchase()); it.acknowledges = false }
        store().open()
        assertTrue("the buyer has paid, so Pro works", now.pro)
        assertTrue(now.proUnsettled)
        before = { it.owned = listOf(purchase()) }
        store().checkAtStart()
        assertFalse(now.proUnsettled)
        assertEquals(1, play.acknowledged)
    }

    @Test fun proKeepsWorkingOfflineAndEndsAfterARefund() = runTest {
        settings.settings.value = Settings(pro = true)
        before = { it.online = false }
        store().checkAtStart()
        assertEquals(1, play.connections)
        assertTrue(now.pro)
        before = { it.owned = listOf(purchase(acknowledged = true, product = "something_else")) }
        store().checkAtStart()
        assertFalse(now.pro)
    }

    @Test fun restoreSaysWhatHappened() = runTest {
        before = { it.owned = listOf(purchase(acknowledged = true)) }
        store().restore()
        assertTrue(now.pro)
        before = {}
        store().restore()
        before = { it.online = false }
        val offline = store()
        offline.restore()
        assertEquals(ProStatus.UNAVAILABLE, offline.state.value.status)
        before = { it.silent = true }
        val silent = store()
        silent.restore()
        testScheduler.advanceTimeBy(16_000)
        testScheduler.runCurrent()
        assertEquals("never waits forever", ProStatus.UNAVAILABLE, silent.state.value.status)
        assertEquals(listOf(ProEvent.RESTORED, ProEvent.NOTHING_TO_RESTORE, ProEvent.NOT_CHECKED, ProEvent.NOT_CHECKED), events)
    }

    @Test fun peopleWithoutProNeverContactGooglePlay() = runTest {
        store().checkAtStart()
        assertEquals(0, made)
    }
}
