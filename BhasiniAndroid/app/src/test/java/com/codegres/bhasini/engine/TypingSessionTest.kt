package com.codegres.bhasini.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Test

class TypingSessionTest {
    private fun session(code: String, method: InputMethod = InputMethod.PHONETIC, digits: Boolean = false) =
        TypingSession().apply { configure(LanguageCatalog.find(code)!!, method, digits) }

    /** Types like the keyboard service does: composing text is replaced, commits are added after it. */
    private fun TypingSession.type(keys: String): String {
        var text = ""
        var word = ""
        for (k in keys) when (val r = key(k)) {
            is TypingSession.Result.Compose -> word = r.text
            is TypingSession.Result.Commit -> {
                text += word + r.text
                word = ""
            }
        }
        return text + word
    }

    @Test
    fun typesWords() {
        assertEquals("नमस्ते भारत", session("hi").type("namaste bhArat"))
        assertEquals("ನಮಸ್ಕಾರ", session("kn").type("namaskAra"))
        assertEquals("வணக்கம்", session("ta").type("vaNakkam"))
        assertEquals("آداب", session("ur").type("aadaab"))
    }

    @Test
    fun backspaceRemovesTheLastKey() {
        val s = session("hi")
        s.type("namast")
        assertEquals("नमस", s.backspace())
        s.reset()
        assertNull(s.backspace())
        s.type("k")
        assertEquals("", s.backspace())
        assertFalse(s.isComposing)
    }

    @Test
    fun inscriptMapsLettersButNotSymbols() {
        val s = session("hi", InputMethod.INSCRIPT)
        assertEquals("क", (s.key('k') as TypingSession.Result.Commit).text)
        assertEquals("+", (s.key('+', symbol = true) as TypingSession.Result.Commit).text)
        assertEquals("ಕ", (session("kn", InputMethod.INSCRIPT).key('k') as TypingSession.Result.Commit).text)
    }

    @Test
    fun scriptsWithoutInscriptFallBackToPhonetic() {
        assertEquals(InputMethod.PHONETIC, session("ur", InputMethod.INSCRIPT).method)
        assertEquals(InputMethod.PHONETIC, session("sat", InputMethod.INSCRIPT).method)
    }

    @Test
    fun digitsAndPunctuation() {
        assertEquals("१२ 3".replace("3", "३"), session("hi", digits = true).type("12 3"))
        assertEquals("12", session("hi").type("12"))
        assertEquals("؟", session("ur").type("?"))
        assertEquals("a1?", session("hi", InputMethod.ENGLISH, digits = true).type("a1?"))
    }
}
