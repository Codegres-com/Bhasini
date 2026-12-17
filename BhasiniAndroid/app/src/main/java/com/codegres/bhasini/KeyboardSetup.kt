package com.codegres.bhasini

import android.content.Context
import android.content.Intent
import android.provider.Settings.ACTION_INPUT_METHOD_SETTINGS
import android.provider.Settings.Secure
import android.view.inputmethod.InputMethodManager
import com.codegres.bhasini.databinding.KeyboardSetupBinding
import com.codegres.bhasini.engine.LanguageCatalog
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder

/** The Keyboard tab: the steps to turn the system keyboard on, its language and layout, and a field to try it. */
class KeyboardSetup(private val activity: MainActivity, private val views: KeyboardSetupBinding) {
    private val settings = Settings(activity)
    private val methods = activity.getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager

    init {
        views.enableButton.setOnClickListener { activity.startActivity(Intent(ACTION_INPUT_METHOD_SETTINGS)) }
        views.chooseButton.setOnClickListener { methods.showInputMethodPicker() }
        views.voiceButton.setOnClickListener { activity.withMicrophone { refresh() } }
        views.languageButton.setOnClickListener { chooseLanguage() }
        views.phonetic.setOnClickListener { settings.inscript = false }
        views.inscript.setOnClickListener { settings.inscript = true }
        views.digits.setOnClickListener { settings.nativeDigits = views.digits.isChecked }
        views.privacy.setOnClickListener { activity.openLink("https://bhasini.com/privacy.html") }
        views.terms.setOnClickListener { activity.openLink("https://bhasini.com/terms.html") }
        views.website.setOnClickListener { activity.openLink("https://bhasini.com/") }
    }

    fun refresh() {
        val enabled = methods.enabledInputMethodList.any { it.packageName == activity.packageName }
        val chosen = enabled && Secure.getString(activity.contentResolver, Secure.DEFAULT_INPUT_METHOD)
            ?.startsWith(activity.packageName + "/") == true
        mark(views.enableButton, enabled, R.string.step_enable_button)
        mark(views.chooseButton, chosen, R.string.step_choose_button)
        views.chooseButton.isEnabled = enabled
        mark(views.voiceButton, Dictation.hasPermission(activity), R.string.step_voice_button)

        val language = settings.language
        views.languageButton.text = "${language.nativeName} · ${language.name}"
        views.inscript.isEnabled = language.supportsInscript
        val inscript = settings.inscript && language.supportsInscript
        views.layoutGroup.check(if (inscript) R.id.inscript else R.id.phonetic)
        views.digits.isChecked = settings.nativeDigits
        val sample = language.sampleInput.split(' ').joinToString(" ", transform = language.phonetic::render)
        views.sample.text = activity.getString(R.string.try_sample, language.sampleInput, sample)
    }

    private fun mark(button: MaterialButton, done: Boolean, label: Int) {
        button.text = if (done) "✓ " + activity.getString(R.string.done) else activity.getString(label)
    }

    private fun chooseLanguage() {
        val all = LanguageCatalog.all
        val names = all.map { "${it.nativeName} · ${it.name}" }.toTypedArray()
        MaterialAlertDialogBuilder(activity)
            .setTitle(R.string.choose_language)
            .setSingleChoiceItems(names, all.indexOf(settings.language)) { dialog, which ->
                settings.language = all[which]
                settings.english = false
                dialog.dismiss()
                refresh()
            }
            .show()
    }
}
