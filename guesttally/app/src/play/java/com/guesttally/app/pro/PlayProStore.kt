package com.guesttally.app.pro

import android.app.Activity
import android.content.Context
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClient.BillingResponseCode
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import com.guesttally.app.domain.SettingsRepository
import kotlin.coroutines.resume
import kotlinx.coroutines.CancellableContinuation
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull

fun createProStore(context: Context, settings: SettingsRepository, scope: CoroutineScope): ProStore =
    PlayProStore(settings, scope) { listener ->
        BillingClient.newBuilder(context)
            .setListener(listener)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection()
            .build()
    }

/** Buys and checks Pro through Google Play. The app never sees card or account details. */
class PlayProStore(
    private val settings: SettingsRepository,
    private val scope: CoroutineScope,
    private val createClient: (PurchasesUpdatedListener) -> BillingClient,
) : ProStore {
    private val client by lazy { createClient(::onPurchases) }
    private var product: ProductDetails? = null

    private val _state = MutableStateFlow(ProState())
    override val state = _state.asStateFlow()
    private val _events = Channel<ProEvent>(Channel.BUFFERED)
    override val events = _events.receiveAsFlow()

    override fun checkAtStart() {
        scope.launch {
            val known = settings.settings.first()
            if (known.pro || known.proUnsettled) checkPurchases()
        }
    }

    override fun open() {
        scope.launch { load() }
    }

    override fun restore() {
        scope.launch {
            val owned = load()
            _events.send(
                when {
                    owned == null -> ProEvent.NOT_CHECKED
                    owned -> ProEvent.RESTORED
                    _state.value.status == ProStatus.PENDING -> ProEvent.PENDING
                    else -> ProEvent.NOTHING_TO_RESTORE
                },
            )
        }
    }

    override fun buy(activity: Activity) {
        val chosen = product
        if (chosen == null) {
            open()
            return
        }
        scope.launch {
            // Remembered first, so a purchase is found again even if the app is closed halfway.
            settings.update { it.copy(proUnsettled = true) }
            val item = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(chosen)
            chosen.oneTimePurchaseOfferDetails?.offerToken?.let(item::setOfferToken)
            val result = client.launchBillingFlow(
                activity, BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(item.build())).build(),
            )
            if (result.responseCode != BillingResponseCode.OK) onPurchases(result, null)
        }
    }

    private fun onPurchases(result: BillingResult, purchases: List<Purchase>?) {
        scope.launch {
            when (result.responseCode) {
                BillingResponseCode.OK -> {
                    if (settle(purchases.orEmpty())) _events.send(ProEvent.BOUGHT)
                    else if (_state.value.status == ProStatus.PENDING) _events.send(ProEvent.PENDING)
                }
                BillingResponseCode.USER_CANCELED -> settings.update { it.copy(proUnsettled = false) }
                BillingResponseCode.ITEM_ALREADY_OWNED -> restore()
                // Still marked as unsettled: a payment may have gone through although the answer was lost.
                else -> _events.send(ProEvent.FAILED)
            }
        }
    }

    /** True or false when Google Play answered, null when it could not be asked. */
    private suspend fun load(): Boolean? {
        _state.value = ProState(ProStatus.CHECKING, _state.value.price)
        val owned = checkPurchases()
        if (owned == null) {
            _state.value = ProState(ProStatus.UNAVAILABLE)
            return null
        }
        if (!owned && _state.value.status != ProStatus.PENDING) loadPrice()
        return owned
    }

    private suspend fun checkPurchases(): Boolean? {
        if (!connect()) return null
        val query = QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build()
        val purchases = answer<List<Purchase>?> { done ->
            client.queryPurchasesAsync(query) { result, list -> done(list.takeIf { result.responseCode == BillingResponseCode.OK }) }
        }
        return purchases?.let { settle(it) }
    }

    /** Remembers what Google Play said. A refunded purchase is no longer in the list, so Pro ends. */
    private suspend fun settle(purchases: List<Purchase>): Boolean {
        val mine = purchases.filter { PRODUCT in it.products }
        val paid = mine.find { it.purchaseState == Purchase.PurchaseState.PURCHASED }
        val pending = paid == null && mine.any { it.purchaseState == Purchase.PurchaseState.PENDING }
        // Google refunds a purchase that is not confirmed within three days, so an unconfirmed one is tried again.
        val confirmed = paid == null || paid.isAcknowledged || acknowledge(paid)
        settings.update { it.copy(pro = paid != null, proUnsettled = pending || !confirmed) }
        if (pending) _state.value = ProState(ProStatus.PENDING)
        return paid != null
    }

    private suspend fun acknowledge(purchase: Purchase): Boolean = answer { done ->
        val params = AcknowledgePurchaseParams.newBuilder().setPurchaseToken(purchase.purchaseToken).build()
        client.acknowledgePurchase(params) { done(it.responseCode == BillingResponseCode.OK) }
    } == true

    private suspend fun loadPrice() {
        val query = QueryProductDetailsParams.newBuilder().setProductList(
            listOf(QueryProductDetailsParams.Product.newBuilder().setProductId(PRODUCT).setProductType(BillingClient.ProductType.INAPP).build()),
        ).build()
        product = answer<ProductDetails?> { done ->
            client.queryProductDetailsAsync(query) { result, found ->
                done(found.productDetailsList.firstOrNull().takeIf { result.responseCode == BillingResponseCode.OK })
            }
        }
        val price = product?.oneTimePurchaseOfferDetails?.formattedPrice
        _state.value = if (price == null) ProState(ProStatus.UNAVAILABLE) else ProState(ProStatus.READY, price)
    }

    private suspend fun connect(): Boolean = client.isReady || answer { done ->
        client.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) = done(result.responseCode == BillingResponseCode.OK)
            override fun onBillingServiceDisconnected() = done(false)
        })
    } == true

    /** Waits for Google Play, but never forever, and ignores a second answer. */
    private suspend fun <T> answer(ask: ((T) -> Unit) -> Unit): T? = withTimeoutOrNull(WAIT_MILLIS) {
        suspendCancellableCoroutine { waiting: CancellableContinuation<T> ->
            ask { value -> synchronized(waiting) { if (waiting.isActive) waiting.resume(value) } }
        }
    }

    companion object {
        /** Must match the product created in Play Console. */
        const val PRODUCT = "guesttally_pro"
        private const val WAIT_MILLIS = 15_000L
    }
}
