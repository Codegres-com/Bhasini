package com.codegres.bhasini

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.Base64
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import com.codegres.bhasini.engine.LanguageCatalog
import com.codegres.bhasini.keyboard.BhasiniKeyboardService
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.IOException

/**
 * The Blazor editor (src/Bhasini.Web) in a WebView, served from the APK so it works offline. The page
 * reaches the phone through `window.bhasiniAndroid`: voice typing, saving files, copying, settings.
 */
@SuppressLint("SetJavaScriptEnabled")
class WebEditor(private val activity: MainActivity, container: ViewGroup) : Dictation.Listener {
    private val web = WebView(activity)
    private val dictation = Dictation(activity, this)
    private val settings = Settings(activity)

    private var fileChooser: ValueCallback<Array<Uri>>? = null
    private var pendingSave: ByteArray? = null

    private val openFile = activity.registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        fileChooser?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(it.resultCode, it.data))
        fileChooser = null
    }
    private val createFile = activity.registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        val bytes = pendingSave
        pendingSave = null
        it.data?.data?.let { uri -> write(uri, bytes) }
    }

    init {
        container.addView(web, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
        }
        web.webViewClient = Client()
        web.webChromeClient = Chrome()
        // Safe to expose: the client below never lets another site load in this WebView.
        web.addJavascriptInterface(Bridge(), "bhasiniAndroid")

        if (webViewVersion() in 1 until MIN_WEBVIEW) {
            MaterialAlertDialogBuilder(activity)
                .setTitle(R.string.webview_old_title)
                .setMessage(R.string.webview_old)
                .setPositiveButton(android.R.string.ok, null)
                .show()
        }
        web.loadUrl(HOME)
    }

    private fun webViewVersion(): Int =
        WebViewCompat.getCurrentWebViewPackage(activity)?.versionName?.substringBefore('.')?.toIntOrNull() ?: 0

    /** Closes the page's open dialog or key map; [otherwise] runs when there was none. */
    fun back(otherwise: () -> Unit) {
        web.evaluateJavascript(
            "(function(){var b=document.querySelector('.modal.show .btn-close, .keymap-panel .btn-close');" +
                "if(!b)return false;b.click();return true})()",
        ) { if (it != "true") otherwise() }
    }

    fun pause() = dictation.stop()

    fun destroy() {
        dictation.stop()
        (web.parent as? ViewGroup)?.removeView(web)
        web.destroy()
    }

    // ---- Pages ----

    private inner class Client : WebViewClient() {
        private val loader = WebViewAssetLoader.Builder().addPathHandler("/", ::asset).build()

        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
            loader.shouldInterceptRequest(request.url)

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val url = request.url
            if (url.host == HOST) {
                if (url.path.orEmpty().trim('/').let { it.isEmpty() || it == "index.html" }) return false
                // Privacy, terms and the API page live on the website.
                activity.openLink(SITE + url.encodedPath.orEmpty())
            } else {
                activity.openLink(url.toString())
            }
            return true
        }

        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            activity.recreate()
            return true
        }
    }

    private fun asset(path: String): WebResourceResponse {
        // Blazor routes have no extension and are served by the app's single page.
        val file = if ('.' in path.substringAfterLast('/')) path else "index.html"
        return try {
            WebResourceResponse(mimeType(file), null, activity.assets.open("web/$file"))
        } catch (_: IOException) {
            WebResourceResponse("text/plain", null, 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))
        }
    }

    private fun mimeType(file: String) = when (file.substringAfterLast('.')) {
        "html" -> "text/html"
        "js" -> "text/javascript"
        "css" -> "text/css"
        "json" -> "application/json"
        "webmanifest" -> "application/manifest+json"
        "wasm" -> "application/wasm"
        "svg" -> "image/svg+xml"
        "png" -> "image/png"
        "ttf" -> "font/ttf"
        "woff" -> "font/woff"
        "woff2" -> "font/woff2"
        else -> "application/octet-stream"
    }

    // ---- Files ----

    private inner class Chrome : WebChromeClient() {
        override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
            fileChooser?.onReceiveValue(null)
            fileChooser = callback
            val intent = Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType("*/*")
                .putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("text/plain", DOCX))
            try {
                openFile.launch(intent)
            } catch (_: ActivityNotFoundException) {
                fileChooser?.onReceiveValue(null)
                fileChooser = null
                toast(R.string.no_file_picker)
            }
            return true
        }
    }

    private fun save(name: String, type: String, bytes: ByteArray) {
        pendingSave = bytes
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(type)
            .putExtra(Intent.EXTRA_TITLE, name)
        try {
            createFile.launch(intent)
        } catch (_: ActivityNotFoundException) {
            pendingSave = null
            toast(R.string.no_file_picker)
        }
    }

    private fun write(uri: Uri, bytes: ByteArray?) {
        try {
            if (bytes == null) throw IOException("The document was lost while the file picker was open")
            val out = activity.contentResolver.openOutputStream(uri, "wt") ?: throw IOException("No output stream")
            out.use { it.write(bytes) }
            Toast.makeText(activity, activity.getString(R.string.saved, displayName(uri)), Toast.LENGTH_SHORT).show()
        } catch (_: Exception) {
            toast(R.string.save_failed)
        }
    }

    private fun displayName(uri: Uri): String =
        activity.contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)
            ?.use { if (it.moveToFirst()) it.getString(0) else null }.orEmpty()

    private fun toast(message: Int) = Toast.makeText(activity, message, Toast.LENGTH_LONG).show()

    // ---- Voice typing ----

    override fun onDictationState(listening: Boolean, error: Dictation.Error?) {
        val code = when (error) {
            null -> null
            Dictation.Error.LANGUAGE -> "language-not-supported"
            Dictation.Error.PERMISSION -> "not-allowed"
            Dictation.Error.OTHER -> "network"
        }
        call("onState", "$listening, ${code?.let(JSONObject::quote)}")
    }

    override fun onDictationText(text: String) = call("onResult", JSONObject.quote(text))

    private fun call(function: String, arguments: String) =
        web.evaluateJavascript("window.bhasini.speech.native.$function($arguments)", null)

    /** `window.bhasiniAndroid` in the page. Called on a WebView thread. */
    private inner class Bridge {
        @JavascriptInterface
        fun speechSupported() = Dictation.isAvailable(activity)

        @JavascriptInterface
        fun startSpeech(locale: String) = activity.runOnUiThread {
            activity.withMicrophone { granted ->
                if (granted) dictation.start(locale) else onDictationState(false, Dictation.Error.PERMISSION)
            }
        }

        @JavascriptInterface
        fun stopSpeech() = activity.runOnUiThread { dictation.stop() }

        @JavascriptInterface
        fun saveFile(name: String, type: String, base64: String) {
            val bytes = Base64.decode(base64, Base64.DEFAULT)
            activity.runOnUiThread { save(name, type, bytes) }
        }

        @JavascriptInterface
        fun copy(text: String) = activity.runOnUiThread {
            val clipboard = activity.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            clipboard.setPrimaryClip(ClipData.newPlainText("Bhasini", text))
        }

        /** The editor's settings changed: the keyboard follows (English keeps the last Indian language). */
        @JavascriptInterface
        fun settingsChanged(json: String) {
            val saved = JSONObject(json)
            LanguageCatalog.find(saved.optString("language"))?.let { settings.language = it }
            when (saved.optString("method")) {
                "Phonetic" -> settings.inscript = false
                "Inscript" -> settings.inscript = true
            }
            settings.nativeDigits = saved.optBoolean("nativeDigits")
        }

        @JavascriptInterface
        fun keyboardTypesIndic() = BhasiniKeyboardService.typingIndic
    }

    private companion object {
        const val HOST = WebViewAssetLoader.DEFAULT_DOMAIN
        const val HOME = "https://$HOST/"
        const val SITE = "https://bhasini.com"
        const val DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

        // .NET 8 WebAssembly needs SIMD, which arrived in Chromium 91.
        const val MIN_WEBVIEW = 91
    }
}
