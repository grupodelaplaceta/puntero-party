package org.laplaceta.punteroparty

import android.app.Activity
import org.json.JSONObject

/** La app suelta no cobra ella: los pagos en Placetas los lleva la web con el Banco. */
class Tienda(@Suppress("unused") private val pantalla: Activity, private val manda: (JSONObject) -> Unit) {
    fun recibe(m: JSONObject) {
        if (m.optString("t") == "hola") manda(JSONObject().put("t", "app").put("canal", BuildConfig.FLAVOR).put("version", BuildConfig.VERSION_NAME))
    }
    fun cierra() = Unit
}
