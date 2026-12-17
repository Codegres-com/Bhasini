package com.codegres.bhasini.engine

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import java.io.File

/**
 * Checks the Kotlin port against the C# engine's own output. The fixtures are not committed:
 *   dotnet run --project tools/Bhasini.FixtureGen -- workers/bhasini-mcp
 */
class EngineParityTest {
    private val fixtures by lazy {
        val file = File(System.getProperty("bhasini.fixtures")!!)
        assumeTrue("Generate the fixtures first: $file", file.exists())
        JSONObject(file.readText())
    }

    /** ScriptConverter.FromRoman, which is what the fixtures record. */
    private fun fromRoman(text: String, language: IndicLanguage) = buildString {
        var i = 0
        while (i < text.length) {
            if (text[i] in 'a'..'z' || text[i] in 'A'..'Z') {
                val start = i
                while (i < text.length && language.phonetic.isWordChar(text[i])) i++
                append(language.phonetic.render(text.substring(start, i)))
            } else {
                append(language.punctuation[text[i]] ?: text[i])
                i++
            }
        }
    }

    @Test
    fun transliterationMatchesCSharp() {
        val cases = fixtures.getJSONArray("transliterate")
        assertTrue(cases.length() > 10_000)
        val wrong = (0 until cases.length()).map(cases::getJSONObject).mapNotNull {
            val language = LanguageCatalog.find(it.getString("lang"))!!
            val actual = fromRoman(it.getString("input"), language)
            if (actual == it.getString("output")) null else "${language.code} ${it.getString("input")}: $actual, expected ${it.getString("output")}"
        }
        println("Checked ${cases.length()} transliterations")
        assertEquals("${wrong.size} of ${cases.length()} differ: ${wrong.take(10)}", 0, wrong.size)
    }

    @Test
    fun scriptMappersMatchCSharp() {
        // Conversions whose input is Devanagari go straight through the target's mapper.
        val cases = fixtures.getJSONArray("convert")
        var checked = 0
        for (i in 0 until cases.length()) {
            val case = cases.getJSONObject(i)
            val input = case.getString("input")
            val target = LanguageCatalog.find(case.getString("target"))!!
            if (target.mapper === ScriptMappers.devanagari || input.isEmpty() || !input.all { it in 'ऀ'..'ॿ' }) continue
            assertEquals("${target.code} $input", case.getString("output"), target.mapper!!.fromDevanagari(input, phonetic = false))
            checked++
        }
        println("Checked $checked conversions")
        assertTrue(checked > 1_000)
    }

    @Test
    fun digitsMatchCSharp() {
        val cases = fixtures.getJSONArray("digits")
        for (i in 0 until cases.length()) {
            val case = cases.getJSONObject(i)
            val language = LanguageCatalog.find(case.getString("lang"))!!
            val actual = case.getString("input").map { if (it in '0'..'9') language.nativeDigit(it - '0') else it }.joinToString("")
            assertEquals(case.getString("output"), actual)
        }
    }
}
