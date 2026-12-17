package com.codegres.bhasini.engine

/**
 * Turns the Latin keys of the word being typed into text in a language's script. The whole word is
 * re-rendered on every key. Port of src/Bhasini.Core/Input.
 */
interface Transliterator {
    fun isWordChar(c: Char): Boolean
    fun render(latinWord: String): String

    /** What a key sequence produces on its own, for the hints on the keys; null when it has no letter. */
    fun sample(key: String): String?
}

enum class TokenKind { CONSONANT, VOWEL, MODIFIER, VIRAMA, SEPARATOR, LITERAL }

/** [text] is in Devanagari space. For vowels it is the independent letter and [sign] the matra. */
data class PhoneticToken(val kind: TokenKind, val text: String, val sign: String = "")

class PhoneticProfile(
    /** Dravidian languages distinguish short e/o from long (E/ee, O/oo). */
    val dravidianVowels: Boolean = false,
    /** Word-final consonants without a vowel take a virama. */
    val finalVirama: Boolean = false,
    /** Tamil: "n" is ந at a word start or before a dental, ன elsewhere. */
    val tamilNasal: Boolean = false,
    val overrides: Map<String, PhoneticToken> = emptyMap(),
)

private fun isLatin(c: Char) = c in 'a'..'z' || c in 'A'..'Z'

/**
 * Greedy longest-match lookup from [start]. A capitalised first letter ("Kh", "Ee") is tolerated when
 * no exact key exists. Returns the matched key and its value.
 */
private fun <T> longestMatch(table: Map<String, T>, maxLength: Int, s: String, start: Int): Pair<String, T>? {
    for (len in minOf(maxLength, s.length - start) downTo 1) {
        val sub = s.substring(start, start + len)
        table[sub]?.let { return sub to it }
        if (sub[0] in 'A'..'Z') {
            val lowered = sub[0].lowercaseChar() + sub.substring(1)
            table[lowered]?.let { return lowered to it }
        }
    }
    return null
}

/** ITRANS / Baraha-style phonetic typing for every Brahmic script: Latin, Devanagari space, then the script mapper. */
class BrahmicPhoneticEngine(private val profile: PhoneticProfile, private val mapper: ScriptMapper) : Transliterator {
    private val table: Map<String, PhoneticToken> = buildMap {
        val vowels = if (profile.dravidianVowels) PhoneticTables.dravidianVowels else PhoneticTables.northVowels
        for ((keys, token) in PhoneticTables.baseVowels + vowels + PhoneticTables.baseConsonants + PhoneticTables.baseMarks) {
            keys.forEach { put(it, token) }
        }
        putAll(profile.overrides)
    }
    private val maxTokenLength = table.keys.maxOf { it.length }

    override fun isWordChar(c: Char) = isLatin(c) || c == '.' || c == '~' || c == '^' || c == '_' || c == '|'

    override fun render(latinWord: String) = mapper.fromDevanagari(renderDevanagari(latinWord), phonetic = true)

    override fun sample(key: String): String? {
        val token = table[key] ?: return null
        val deva = when (token.kind) {
            TokenKind.CONSONANT, TokenKind.VOWEL, TokenKind.LITERAL -> token.text
            TokenKind.MODIFIER, TokenKind.VIRAMA -> "◌" + token.text
            TokenKind.SEPARATOR -> return null
        }
        return mapper.fromDevanagari(deva, phonetic = false)
    }

    private fun renderDevanagari(latinWord: String): String {
        val tokens = tokenize(latinWord)
        val sb = StringBuilder(latinWord.length * 2)
        var pending = false // last output is a consonant still carrying its inherent vowel

        tokens.forEachIndexed { i, (key, token) ->
            when (token.kind) {
                TokenKind.CONSONANT -> {
                    if (pending) sb.append(VIRAMA)
                    sb.append(if (profile.tamilNasal && key == "n") tamilN(tokens, i) else token.text)
                    pending = true
                }
                TokenKind.VOWEL -> {
                    sb.append(if (pending) token.sign else token.text)
                    pending = false
                }
                TokenKind.MODIFIER -> {
                    sb.append(token.text)
                    pending = false
                }
                TokenKind.VIRAMA -> {
                    if (pending) sb.append(VIRAMA)
                    pending = false
                }
                TokenKind.SEPARATOR -> pending = false
                TokenKind.LITERAL -> {
                    if (pending && profile.finalVirama) sb.append(VIRAMA)
                    sb.append(token.text)
                    pending = false
                }
            }
        }
        if (pending && profile.finalVirama) sb.append(VIRAMA)
        return sb.toString()
    }

    private fun tamilN(tokens: List<Pair<String, PhoneticToken>>, i: Int): String {
        val previous = tokens.getOrNull(i - 1)?.second?.kind
        if (previous == null || previous == TokenKind.LITERAL || previous == TokenKind.SEPARATOR) return "न"
        val next = tokens.getOrNull(i + 1)?.second
        val beforeDental = next?.kind == TokenKind.CONSONANT && next.text.length == 1 && next.text[0] in 'त'..'ध'
        return if (beforeDental) "न" else "ऩ"
    }

    private fun tokenize(s: String): List<Pair<String, PhoneticToken>> {
        val tokens = mutableListOf<Pair<String, PhoneticToken>>()
        var i = 0
        while (i < s.length) {
            val match = longestMatch(table, maxTokenLength, s, i)
                ?: (s[i].toString() to PhoneticToken(TokenKind.LITERAL, s[i].toString()))
            tokens += match
            i += match.first.length
        }
        return tokens
    }

    private companion object {
        const val VIRAMA = '्'
    }
}

/** One key sequence's output, optionally different at the start or end of a word. */
data class SequenceEntry(val medial: String, val initial: String? = null, val final: String? = null)

/** Greedy longest-match transliteration for alphabetic scripts (Perso-Arabic, Ol Chiki). */
class SequenceEngine(private val map: Map<String, SequenceEntry>) : Transliterator {
    private val maxLength = map.keys.maxOf { it.length }

    override fun isWordChar(c: Char) = isLatin(c) || c == '\'' || c == '~' || c == ':'

    override fun render(latinWord: String): String {
        val tokens = mutableListOf<Pair<String, SequenceEntry?>>()
        var i = 0
        while (i < latinWord.length) {
            val match: Pair<String, SequenceEntry?> =
                longestMatch(map, maxLength, latinWord, i) ?: (latinWord[i].toString() to null)
            tokens += match
            i += match.first.length
        }
        return buildString {
            tokens.forEachIndexed { t, (key, entry) ->
                append(
                    when {
                        entry == null -> key
                        t == 0 -> entry.initial ?: entry.medial
                        t == tokens.lastIndex -> entry.final ?: entry.medial
                        else -> entry.medial
                    },
                )
            }
        }
    }

    override fun sample(key: String): String? =
        map[key]?.let { it.medial.ifEmpty { it.initial ?: it.final ?: "" } }?.ifEmpty { null }
}
