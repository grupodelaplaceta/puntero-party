package org.laplaceta.punteroparty

import android.app.Activity
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClient.BillingResponseCode
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.ConsumeParams
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import org.json.JSONObject

/**
 * Caja de Google Play. Aquí no se da nada por pagado: cada compra va a la web, el servidor la comprueba con Google
 * y solo entonces la web pide consumirla. Si algo se corta, la compra vuelve a salir la próxima vez que se abre.
 */
class Tienda(private val pantalla: Activity, private val manda: (JSONObject) -> Unit) {
    private val ids = listOf("puks_100", "puks_300", "puks_700", "puks_1600")
    private var fichas = mapOf<String, ProductDetails>()
    private val caja: BillingClient = BillingClient.newBuilder(pantalla)
        .setListener { r, compras ->
            when {
                r.responseCode == BillingResponseCode.OK && compras != null -> compras.forEach(::avisa)
                r.responseCode == BillingResponseCode.USER_CANCELED -> error("No se ha completado el pago.")
                r.responseCode == BillingResponseCode.ITEM_ALREADY_OWNED -> pendientes()
                else -> error("Google Play no ha podido cobrar.")
            }
        }
        .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
        .enableAutoServiceReconnection()
        .build()

    fun recibe(m: JSONObject): Unit = when (m.optString("t")) {
        "hola" -> abre()
        "comprar" -> compra(m.optString("producto"), m.optString("monedero"))
        "consumir" -> consume(m.optString("token"))
        else -> Unit
    }
    fun cierra() = caja.endConnection()

    private fun manda2(m: JSONObject) = pantalla.runOnUiThread { manda(m) }
    private fun error(motivo: String) = manda2(JSONObject().put("t", "error").put("motivo", motivo))

    private fun abre() {
        saluda()
        if (caja.isReady) return pide()
        caja.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(r: BillingResult) { if (r.responseCode == BillingResponseCode.OK) pide() }
            override fun onBillingServiceDisconnected() = Unit
        })
    }

    private fun saluda() = manda2(JSONObject().put("t", "app").put("canal", BuildConfig.FLAVOR).put("version", BuildConfig.VERSION_NAME)
        .put("precios", JSONObject().apply { fichas.forEach { (id, f) -> f.oneTimePurchaseOfferDetails?.let { put(id, it.formattedPrice) } } }))

    private fun pide() {
        val lista = ids.map { QueryProductDetailsParams.Product.newBuilder().setProductId(it).setProductType(BillingClient.ProductType.INAPP).build() }
        caja.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(lista).build()) { r, res ->
            if (r.responseCode == BillingResponseCode.OK) { fichas = res.productDetailsList.associateBy { it.productId }; saluda() }
        }
        pendientes()
    }

    private fun compra(id: String, monedero: String) {
        val f = fichas[id] ?: return error("Ese paquete no está a la venta ahora.")
        if (!Regex("[A-Za-z0-9_-]{22}").matches(monedero)) return error("Monedero no válido.")
        val p = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(f)
        f.oneTimePurchaseOfferDetails?.offerToken?.takeIf { it.isNotEmpty() }?.let { p.setOfferToken(it) }
        val r = caja.launchBillingFlow(pantalla, BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(p.build())).setObfuscatedAccountId(monedero).build())
        if (r.responseCode != BillingResponseCode.OK) error("No se puede abrir Google Play.")
    }

    private fun pendientes() {
        caja.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build()) { r, l ->
            if (r.responseCode == BillingResponseCode.OK) l.forEach(::avisa)
        }
    }

    private fun avisa(c: Purchase) {
        if (c.purchaseState == Purchase.PurchaseState.PENDING) return error("El pago está pendiente. Los Puks llegarán cuando se confirme.")
        manda2(JSONObject().put("t", "compra").put("producto", c.products.firstOrNull() ?: return).put("token", c.purchaseToken))
    }

    private fun consume(token: String) { if (token.isNotEmpty()) caja.consumeAsync(ConsumeParams.newBuilder().setPurchaseToken(token).build()) { _, _ -> } }
}
