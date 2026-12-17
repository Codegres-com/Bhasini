package com.codegres.bhasini

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.inputmethod.InputMethodManager
import android.widget.Toast
import androidx.activity.SystemBarStyle
import androidx.activity.addCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.isVisible
import androidx.core.view.updatePadding
import com.codegres.bhasini.databinding.ActivityMainBinding

/** Two tabs: the web editor, and setup for the system keyboard. */
class MainActivity : AppCompatActivity() {
    private lateinit var views: ActivityMainBinding
    private lateinit var editor: WebEditor
    private lateinit var setup: KeyboardSetup

    private var onMicrophone: ((Boolean) -> Unit)? = null
    private val askMicrophone = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        onMicrophone?.invoke(granted)
        onMicrophone = null
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
        )
        super.onCreate(savedInstanceState)
        views = ActivityMainBinding.inflate(layoutInflater)
        setContentView(views.root)
        editor = WebEditor(this, views.editor)
        setup = KeyboardSetup(this, views.setup)

        // Edge to edge: the header colour runs behind the status bar, the tabs behind the navigation
        // bar. While a keyboard is open the tabs give their space to the text.
        ViewCompat.setOnApplyWindowInsetsListener(views.root) { root, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val keyboard = insets.getInsets(WindowInsetsCompat.Type.ime())
            val typing = insets.isVisible(WindowInsetsCompat.Type.ime())
            root.updatePadding(left = bars.left, top = bars.top, right = bars.right, bottom = if (typing) keyboard.bottom else 0)
            views.tabs.isVisible = !typing
            views.tabs.updatePadding(bottom = bars.bottom)
            WindowInsetsCompat.CONSUMED
        }
        // It would add the navigation bar a second time.
        ViewCompat.setOnApplyWindowInsetsListener(views.tabs) { _, insets -> insets }

        views.tabs.setOnItemSelectedListener { item ->
            showTab(item.itemId)
            true
        }
        savedInstanceState?.getInt(STATE_TAB)?.takeIf { it != 0 }?.let { views.tabs.selectedItemId = it }

        onBackPressedDispatcher.addCallback(this) {
            if (views.tabs.selectedItemId != R.id.tab_editor) views.tabs.selectedItemId = R.id.tab_editor
            // Keep the document: leave the app running instead of finishing it.
            else editor.back { moveTaskToBack(true) }
        }
        if (savedInstanceState == null) handle(intent)
    }

    private fun showTab(id: Int) {
        val keyboard = id == R.id.tab_keyboard
        views.editor.isVisible = !keyboard
        views.setup.root.isVisible = keyboard
        (getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager).hideSoftInputFromWindow(views.root.windowToken, 0)
        if (keyboard) {
            editor.pause()
            setup.refresh()
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handle(intent)
    }

    /** The keyboard's microphone button, when the permission is missing. */
    private fun handle(intent: Intent) {
        if (!intent.getBooleanExtra(EXTRA_REQUEST_MICROPHONE, false)) return
        views.tabs.selectedItemId = R.id.tab_keyboard
        withMicrophone { setup.refresh() }
    }

    /** Asks for the microphone if needed, then runs [then] with the answer. */
    fun withMicrophone(then: (Boolean) -> Unit) {
        if (Dictation.hasPermission(this)) return then(true)
        onMicrophone = { granted ->
            if (!granted) Toast.makeText(this, R.string.mic_denied, Toast.LENGTH_LONG).show()
            then(granted)
        }
        askMicrophone.launch(Manifest.permission.RECORD_AUDIO)
    }

    fun openLink(url: String) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE))
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(this, R.string.no_app_for_link, Toast.LENGTH_LONG).show()
        }
    }

    /** Also runs when the keyboard picker closes, which does not pause the activity. */
    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) setup.refresh()
    }

    override fun onPause() {
        editor.pause()
        super.onPause()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putInt(STATE_TAB, views.tabs.selectedItemId)
    }

    override fun onDestroy() {
        editor.destroy()
        super.onDestroy()
    }

    companion object {
        const val EXTRA_REQUEST_MICROPHONE = "requestMicrophone"
        private const val STATE_TAB = "tab"
    }
}
