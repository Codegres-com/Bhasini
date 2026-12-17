package com.codegres.bhasini.keyboard

import android.content.Intent
import android.inputmethodservice.InputMethodService
import android.text.InputType
import android.view.ContextThemeWrapper
import android.view.KeyEvent
import android.view.View
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.Toast
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.isVisible
import androidx.core.view.updatePadding
import androidx.recyclerview.widget.GridLayoutManager
import com.codegres.bhasini.Dictation
import com.codegres.bhasini.MainActivity
import com.codegres.bhasini.R
import com.codegres.bhasini.Settings
import com.codegres.bhasini.databinding.KeyboardBinding
import com.codegres.bhasini.engine.IndicLanguage
import com.codegres.bhasini.engine.InputMethod
import com.codegres.bhasini.engine.LanguageCatalog
import com.codegres.bhasini.engine.TypingSession

/** The system keyboard: types the 22 languages in every app, like Global mode in the Windows app. */
class BhasiniKeyboardService : InputMethodService(), KeyboardView.Listener, Dictation.Listener {
    private lateinit var settings: Settings
    private lateinit var dictation: Dictation
    private val session = TypingSession()
    private var views: KeyboardBinding? = null
    private val languages = LanguageAdapter(::chooseLanguage)

    /** Passwords, addresses and links are typed in English, whatever the language. */
    private var latinField = false
    private var numericField = false

    override fun onCreate() {
        super.onCreate()
        settings = Settings(this)
        dictation = Dictation(this, this)
    }

    override fun onDestroy() {
        dictation.stop()
        typingIndic = false
        super.onDestroy()
    }

    override fun onEvaluateFullscreenMode() = false

    override fun onCreateInputView(): View {
        val binding = KeyboardBinding.inflate(layoutInflater.cloneInContext(ContextThemeWrapper(this, R.style.Theme_Bhasini)))
        views = binding
        binding.keys.listener = this
        binding.languages.layoutManager = GridLayoutManager(this, 3)
        binding.languages.adapter = languages

        binding.language.setOnClickListener { if (binding.languages.isVisible) hideLanguages() else onChooseLanguage() }
        binding.layout.setOnClickListener {
            finishWord()
            settings.inscript = !settings.inscript
            settings.english = false
            refresh()
        }
        binding.digits.setOnClickListener {
            finishWord()
            settings.nativeDigits = !settings.nativeDigits
            refresh()
        }
        binding.mic.setOnClickListener { toggleDictation() }
        binding.keyboards.setOnClickListener {
            (getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager).showInputMethodPicker()
        }

        // Android 15+ draws the keyboard behind the navigation bar; earlier versions report no inset here.
        ViewCompat.setOnApplyWindowInsetsListener(binding.root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.navigationBars() or WindowInsetsCompat.Type.displayCutout())
            view.updatePadding(left = bars.left, right = bars.right, bottom = bars.bottom)
            insets
        }
        refresh()
        return binding.root
    }

    override fun onStartInput(attribute: EditorInfo?, restarting: Boolean) {
        super.onStartInput(attribute, restarting)
        session.reset()
    }

    override fun onStartInputView(info: EditorInfo, restarting: Boolean) {
        super.onStartInputView(info, restarting)
        val variation = info.inputType and InputType.TYPE_MASK_VARIATION
        val type = info.inputType and InputType.TYPE_MASK_CLASS
        numericField = type == InputType.TYPE_CLASS_NUMBER || type == InputType.TYPE_CLASS_PHONE || type == InputType.TYPE_CLASS_DATETIME
        latinField = numericField || type == InputType.TYPE_NULL || type == InputType.TYPE_CLASS_TEXT && variation in LATIN_VARIATIONS
        hideLanguages()
        refresh()
    }

    override fun onFinishInputView(finishingInput: Boolean) {
        super.onFinishInputView(finishingInput)
        dictation.stop()
        session.reset()
        typingIndic = false
    }

    /** The caret moved away from the word being typed: the next key starts a new word. */
    override fun onUpdateSelection(
        oldSelStart: Int, oldSelEnd: Int, newSelStart: Int, newSelEnd: Int, candidatesStart: Int, candidatesEnd: Int,
    ) {
        super.onUpdateSelection(oldSelStart, oldSelEnd, newSelStart, newSelEnd, candidatesStart, candidatesEnd)
        if (session.isComposing && (newSelStart != candidatesEnd || newSelEnd != candidatesEnd)) finishWord()
    }

    /** Applies the settings to the session and redraws everything. */
    private fun refresh() {
        session.configure(
            settings.language,
            if (latinField) InputMethod.ENGLISH else settings.method,
            settings.nativeDigits,
        )
        typingIndic = session.method != InputMethod.ENGLISH
        val views = views ?: return
        val language = session.language
        views.language.text = getString(R.string.language_chip, language.nativeName)
        views.layout.isVisible = !latinField && language.supportsInscript
        views.layout.setText(if (settings.inscript) R.string.layout_inscript else R.string.layout_phonetic)
        views.digits.isVisible = !latinField
        views.digits.text = if (settings.nativeDigits) (1..3).map(language::nativeDigit).joinToString("") else "123"
        views.mic.isVisible = !latinField && language.speechLocale != null && Dictation.isAvailable(this)
        views.keys.show(session, numeric = numericField)
    }

    private fun finishWord() {
        if (session.isComposing) currentInputConnection?.finishComposingText()
        session.reset()
    }

    // ---- Keys ----

    override fun onKey(key: Char, symbol: Boolean) {
        val input = currentInputConnection ?: return
        when (val result = session.key(key, symbol)) {
            is TypingSession.Result.Compose -> input.setComposingText(result.text, 1)
            is TypingSession.Result.Commit -> commit(result.text)
        }
    }

    private fun commit(text: String) {
        val input = currentInputConnection ?: return
        input.beginBatchEdit()
        // Keeps the word just typed; commitText alone would replace it.
        input.finishComposingText()
        input.commitText(text, 1)
        input.endBatchEdit()
    }

    override fun onAction(action: KeyboardView.Action) {
        when (action) {
            KeyboardView.Action.BACKSPACE -> backspace()
            KeyboardView.Action.SPACE -> commit(" ").also { session.reset() }
            KeyboardView.Action.ENTER -> {
                finishWord()
                if (!sendDefaultEditorAction(true)) sendKeyChar('\n')
            }
            KeyboardView.Action.TOGGLE_ENGLISH -> {
                finishWord()
                settings.english = !settings.english
                // Tapping it in a password or link field asks for the language there after all.
                if (latinField && !numericField) {
                    latinField = false
                    settings.english = false
                }
                refresh()
            }
            else -> Unit
        }
    }

    private fun backspace() {
        val rest = session.backspace()
        // With no word being typed, a real Backspace lets the app delete a whole letter or the selection.
        if (rest == null) sendDownUpKeyEvents(KeyEvent.KEYCODE_DEL) else currentInputConnection?.setComposingText(rest, 1)
    }

    // ---- Language ----

    override fun onChooseLanguage() {
        finishWord()
        val views = views ?: return
        languages.selected = settings.language
        views.languages.scrollToPosition(LanguageCatalog.all.indexOf(settings.language))
        views.languages.isVisible = true
    }

    private fun hideLanguages() {
        views?.languages?.isVisible = false
    }

    private fun chooseLanguage(language: IndicLanguage) {
        dictation.stop()
        settings.language = language
        settings.english = false
        hideLanguages()
        refresh()
    }

    // ---- Voice typing ----

    private fun toggleDictation() {
        val locale = settings.language.speechLocale ?: return
        finishWord()
        when {
            dictation.listening -> dictation.stop()
            // Only an activity can ask for the permission.
            !Dictation.hasPermission(this) -> startActivity(
                Intent(this, MainActivity::class.java)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    .putExtra(MainActivity.EXTRA_REQUEST_MICROPHONE, true),
            )
            else -> dictation.start(locale)
        }
    }

    override fun onDictationState(listening: Boolean, error: Dictation.Error?) {
        views?.mic?.setBackgroundResource(if (listening) R.drawable.mic_active else 0)
        val name = settings.language.name
        val message = when {
            listening -> getString(R.string.speech_listening, name)
            error == Dictation.Error.LANGUAGE -> getString(R.string.speech_no_language, name)
            error == Dictation.Error.PERMISSION -> getString(R.string.mic_denied)
            error == Dictation.Error.OTHER -> getString(R.string.speech_error)
            else -> return
        }
        Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
    }

    override fun onDictationText(text: String) {
        finishWord()
        currentInputConnection?.commitText("$text ", 1)
    }

    companion object {
        private val LATIN_VARIATIONS = setOf(
            InputType.TYPE_TEXT_VARIATION_PASSWORD,
            InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD,
            InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD,
            InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS,
            InputType.TYPE_TEXT_VARIATION_WEB_EMAIL_ADDRESS,
            InputType.TYPE_TEXT_VARIATION_URI,
        )

        /**
         * True while this keyboard is open and typing an Indian language. The editor, in the same
         * process, then leaves its text alone instead of transliterating it a second time.
         */
        @Volatile
        var typingIndic = false
            private set
    }
}
