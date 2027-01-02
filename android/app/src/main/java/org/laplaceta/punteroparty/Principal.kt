package org.laplaceta.punteroparty

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject

/** El juego a pantalla completa, con una puerta de mensajes abierta solo a su propia web. */
class Principal : Activity() {
    private val casa: Uri = Uri.parse(BuildConfig.WEB)
    private lateinit var marco: FrameLayout
    private lateinit var web: WebView
    private var aviso: View? = null
    private var puerta: JavaScriptReplyProxy? = null
    private val tienda by lazy { Tienda(this) { puerta?.postMessage(it.toString()) } }

    override fun onCreate(estado: Bundle?) {
        super.onCreate(estado)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        marco = FrameLayout(this)
        setContentView(marco)
        // La muesca y el teclado no tapan el juego.
        if (Build.VERSION.SDK_INT >= 30) marco.setOnApplyWindowInsetsListener { v, i ->
            val m = i.getInsets(WindowInsets.Type.displayCutout() or WindowInsets.Type.ime() or WindowInsets.Type.systemBars())
            v.setPadding(m.left, m.top, m.right, m.bottom)
            WindowInsets.CONSUMED
        }
        montar(destino(intent) ?: BuildConfig.WEB)
        if (Build.VERSION.SDK_INT >= 33) onBackInvokedDispatcher.registerOnBackInvokedCallback(0) { atras() }
    }

    /** Solo se abren aquí enlaces de la propia web, como las invitaciones a una sala. */
    private fun destino(i: Intent?): String? = i?.data?.takeIf { propia(it) }?.toString()
    private fun propia(u: Uri) = u.scheme == "https" && u.host == casa.host && u.port == -1

    @SuppressLint("SetJavaScriptEnabled")
    private fun montar(url: String) {
        web = WebView(this)
        web.setBackgroundColor(getColor(R.color.fondo))
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
            userAgentString = "$userAgentString PunteroParty/${BuildConfig.VERSION_NAME} (${BuildConfig.FLAVOR})"
        }
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        web.webChromeClient = WebChromeClient()
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                if (propia(r.url)) return false
                if (r.url.scheme in listOf("https", "mailto")) try { startActivity(Intent(Intent.ACTION_VIEW, r.url)) } catch (_: ActivityNotFoundException) { }
                return true
            }
            override fun onReceivedError(v: WebView, r: WebResourceRequest, e: WebResourceError) { if (r.isForMainFrame) sinRed() }
            override fun onRenderProcessGone(v: WebView, d: RenderProcessGoneDetail): Boolean {
                marco.removeView(v); v.destroy(); puerta = null; montar(BuildConfig.WEB); return true
            }
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))
            WebViewCompat.addWebMessageListener(web, "PunteroApp", setOf(BuildConfig.WEB)) { _, m, _, principal, responder ->
                if (principal) { puerta = responder; m.data?.let { try { tienda.recibe(JSONObject(it)) } catch (_: org.json.JSONException) { } } }
            }
        marco.addView(web, 0, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        web.loadUrl(url)
    }

    private fun sinRed() {
        if (aviso != null) return
        val caja = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = android.view.Gravity.CENTER
            setBackgroundColor(getColor(R.color.fondo))
            addView(TextView(context).apply { setText(R.string.sin_red); textSize = 20f; setTextColor(-1); gravity = android.view.Gravity.CENTER; setPadding(40, 0, 40, 40) })
            addView(Button(context).apply { setText(R.string.otra_vez); setOnClickListener { marco.removeView(aviso); aviso = null; web.loadUrl(BuildConfig.WEB) } }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        }
        aviso = caja
        marco.addView(caja, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
    }

    override fun onNewIntent(i: Intent) { super.onNewIntent(i); destino(i)?.let { web.loadUrl(it) } }

    override fun onWindowFocusChanged(dentro: Boolean) {
        super.onWindowFocusChanged(dentro)
        if (!dentro) return
        if (Build.VERSION.SDK_INT >= 30) window.insetsController?.apply {
            hide(WindowInsets.Type.systemBars())
            systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        } else @Suppress("DEPRECATION") run {
            window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        }
    }

    /** Atrás vuelve de los textos legales; en el juego cierra la ventana abierta o saca el menú, como Esc. */
    private fun atras() {
        if (aviso != null) return finish()
        if (web.url?.contains("/legal/") == true && web.canGoBack()) return web.goBack()
        web.evaluateJavascript("(()=>{const d=!!document.querySelector('.sheet[role=dialog],.trailer'),g=!document.querySelector('.home');if(d||g){dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));return true}return false})()") { if (it != "true") finish() }
    }
    @SuppressLint("GestureBackNavigation") @Deprecated("Antes de Android 13; después va el aviso de onCreate") override fun onBackPressed() = atras()

    override fun onPause() { super.onPause(); web.onPause() }
    override fun onResume() { super.onResume(); web.onResume() }
    override fun onDestroy() { tienda.cierra(); web.destroy(); super.onDestroy() }
}
