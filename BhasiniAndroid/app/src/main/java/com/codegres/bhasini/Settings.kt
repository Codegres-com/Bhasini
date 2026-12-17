package com.codegres.bhasini

import android.content.Context
import androidx.core.content.edit
import com.codegres.bhasini.engine.IndicLanguage
import com.codegres.bhasini.engine.InputMethod
import com.codegres.bhasini.engine.LanguageCatalog

/** The keyboard's language and layout. They follow the editor's choice, and can be changed on the keyboard. */
class Settings(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("keyboard", Context.MODE_PRIVATE)

    var language: IndicLanguage
        get() = LanguageCatalog.get(prefs.getString("language", null))
        set(value) = prefs.edit { putString("language", value.code) }

    var inscript: Boolean
        get() = prefs.getBoolean("inscript", false)
        set(value) = prefs.edit { putBoolean("inscript", value) }

    var nativeDigits: Boolean
        get() = prefs.getBoolean("nativeDigits", false)
        set(value) = prefs.edit { putBoolean("nativeDigits", value) }

    /** The keyboard's own ABC switch. */
    var english: Boolean
        get() = prefs.getBoolean("english", false)
        set(value) = prefs.edit { putBoolean("english", value) }

    val method: InputMethod
        get() = when {
            english -> InputMethod.ENGLISH
            inscript -> InputMethod.INSCRIPT
            else -> InputMethod.PHONETIC
        }
}
