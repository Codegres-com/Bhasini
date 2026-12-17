package com.codegres.bhasini.engine

enum class InputMethod { PHONETIC, INSCRIPT, ENGLISH }

/**
 * Keystroke state for the keyboard: holds the Latin keys of the word being typed. Follows
 * src/Bhasini.Core/Input/TypingSession.cs, but returns the whole word (Android's composing text)
 * instead of an edit at the caret.
 */
class TypingSession {
    private val word = StringBuilder()

    var language: IndicLanguage = LanguageCatalog.default
        private set
    var method: InputMethod = InputMethod.PHONETIC
        private set
    var nativeDigits = false

    val isComposing: Boolean get() = word.isNotEmpty()

    sealed interface Result {
        /** Replace the word being typed with [text]. */
        data class Compose(val text: String) : Result

        /** The word is finished; add [text] after it. */
        data class Commit(val text: String) : Result
    }

    fun configure(language: IndicLanguage, method: InputMethod, nativeDigits: Boolean) {
        this.language = language
        this.method = if (method == InputMethod.INSCRIPT && !language.supportsInscript) InputMethod.PHONETIC else method
        this.nativeDigits = nativeDigits
        reset()
    }

    fun reset() = word.setLength(0)

    /** [symbol]: the key comes from the symbols page, so InScript must not turn it into a letter. */
    fun key(key: Char, symbol: Boolean = false): Result {
        if (method == InputMethod.PHONETIC && language.phonetic.isWordChar(key)) {
            word.append(key)
            return Result.Compose(language.phonetic.render(word.toString()))
        }
        reset()
        return Result.Commit(preview(key, symbol))
    }

    /** What a key that does not join the current word types. */
    fun preview(key: Char, symbol: Boolean): String {
        if (method == InputMethod.ENGLISH) return key.toString()
        if (method == InputMethod.INSCRIPT && !symbol) {
            InscriptLayout.map(key)?.let { return language.mapper!!.fromDevanagari(it, phonetic = false) }
        }
        if (nativeDigits && key in '0'..'9') return language.nativeDigit(key - '0').toString()
        return language.punctuation[key] ?: key.toString()
    }

    /** The word without its last key ("" when nothing is left), or null when no word is being typed. */
    fun backspace(): String? {
        if (word.isEmpty()) return null
        word.setLength(word.length - 1)
        return if (word.isEmpty()) "" else language.phonetic.render(word.toString())
    }
}
