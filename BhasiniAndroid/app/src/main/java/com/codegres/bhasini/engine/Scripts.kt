package com.codegres.bhasini.engine

/** Converts text written in "Devanagari space" into a target script. Port of src/Bhasini.Core/Scripts. */
interface ScriptMapper {
    /** [phonetic] applies the script's spelling conventions for typed words (chillus, tippi/addak, য়). */
    fun fromDevanagari(deva: String, phonetic: Boolean): String
}

/**
 * The nine ISCII-derived Unicode blocks share one layout, so a letter's offset from the block start is
 * the same in every script; letters a script lacks fall back to the nearest one.
 */
class OffsetScriptMapper(
    val blockBase: Int,
    private val overrides: Map<Char, String> = emptyMap(),
    private val unsupported: Set<Int> = emptySet(),
    private val prePass: ((String) -> String)? = null,
    private val phoneticPost: ((String) -> String)? = null,
) : ScriptMapper {
    private val unassigned = ScriptTables.unassigned.getValue(blockBase)

    override fun fromDevanagari(deva: String, phonetic: Boolean): String {
        if (deva.isEmpty()) return ""
        var input = decompose(deva)
        prePass?.let { input = it(input) }
        val result = buildString(input.length) { input.forEach { appendChar(this, it, 0) } }
        return if (phonetic && phoneticPost != null) phoneticPost.invoke(result) else result
    }

    private fun appendChar(sb: StringBuilder, c: Char, depth: Int) {
        val replaced = overrides[c]
        if (replaced != null) {
            sb.append(replaced)
            return
        }
        if (!isMappable(c.code) || blockBase == DEVANAGARI) {
            sb.append(c)
            return
        }
        val target = blockBase + (c.code - DEVANAGARI)
        if (target !in unsupported && target !in unassigned) {
            sb.append(target.toChar())
            return
        }
        if (depth < 4) ScriptTables.fallback[c]?.forEach { appendChar(sb, it, depth + 1) }
    }

    private companion object {
        const val DEVANAGARI = 0x0900

        fun isMappable(c: Int) = c in 0x0901..0x0903 || c in 0x0905..0x0939 || c in 0x093C..0x094D ||
            c == 0x0950 || c in 0x0960..0x0963 || c in 0x0966..0x096F

        // Base letters of the precomposed nukta letters U+0958..U+095F.
        const val NUKTA_BASES = "कखगजडढफय"

        fun decompose(s: String): String {
            if (s.none { it in 'क़'..'य़' }) return s
            return buildString(s.length + 4) {
                for (c in s) {
                    if (c in 'क़'..'य़') append(NUKTA_BASES[c - 'क़']).append('़') else append(c)
                }
            }
        }
    }
}

/**
 * Manipuri in Meetei Mayek. Syllable-final consonants use the lonsum letters; clusters keep the
 * apun iyek (virama).
 */
class MeeteiMayekMapper : ScriptMapper {
    override fun fromDevanagari(deva: String, phonetic: Boolean): String {
        val s = buildString(deva.length) {
            for (c in deva) {
                val mapped = ScriptTables.meetei[c]
                when {
                    mapped != null -> append(mapped)
                    c in '०'..'९' -> append((0xABF0 + (c - '०')).toChar())
                    else -> append(c)
                }
            }
        }

        val sb = StringBuilder(s.length)
        var i = 0
        while (i < s.length) {
            val c = s[i]
            if (isConsonant(c) && i + 1 < s.length && s[i + 1] == APUN_IYEK) {
                val next = if (i + 2 < s.length) s[i + 2] else '\u0000'
                // r, y and w join the consonant before them.
                val cluster = next == 'ꯔ' || next == 'ꯌ' || next == 'ꯋ'
                val lonsum = ScriptTables.lonsum[c]
                if (!cluster && lonsum != null) {
                    sb.append(lonsum)
                    i += 2
                    continue
                }
                if (!isConsonant(next)) {
                    sb.append(c)
                    i += 2
                    continue
                }
            }
            sb.append(c)
            i++
        }
        return sb.toString()
    }

    private companion object {
        const val APUN_IYEK = '꯭'

        fun isConsonant(c: Char) =
            c in 'ꯀ'..'ꯍ' || (c in 'ꯐ'..'ꯚ' && c != 'ꯑ')
    }
}

object ScriptMappers {
    val devanagari = OffsetScriptMapper(0x0900)
    val bengali = OffsetScriptMapper(0x0980, phoneticPost = ::bengaliYaShruti)

    /** Assamese uses the Bengali block with its own ra and wa. */
    val assamese = OffsetScriptMapper(
        0x0980,
        overrides = mapOf('र' to "ৰ", 'व' to "ৱ"),
        phoneticPost = ::bengaliYaShruti,
    )
    val gurmukhi = OffsetScriptMapper(0x0A00, phoneticPost = ::gurmukhiSpelling)
    val gujarati = OffsetScriptMapper(0x0A80)
    val odia = OffsetScriptMapper(0x0B00, overrides = mapOf('य' to "ୟ", 'व' to "ୱ"))
    val tamil = OffsetScriptMapper(
        0x0B80,
        overrides = mapOf('ं' to "ம்"),
        prePass = { it.replace("फ़", "ःप") },
    )
    val telugu = OffsetScriptMapper(0x0C00, unsupported = setOf(0x0C3C))
    val kannada = OffsetScriptMapper(0x0C80, overrides = mapOf('ऴ' to "ೞ"))
    val malayalam = OffsetScriptMapper(0x0D00, unsupported = setOf(0x0D3C), phoneticPost = ::malayalamSpelling)
    val meeteiMayek = MeeteiMayekMapper()
}

// য after a vowel is pronounced and written য়.
private val bengaliYa = Regex("(?<=[অ-ঔা-ৌ])য(?!়)")

private fun bengaliYaShruti(s: String) = bengaliYa.replace(s, "য়")

private val gurmukhiAddak = Regex("([ਕ-ਹ])੍\\1")
private val gurmukhiNasal = Regex(
    "[ਙਞਣਨਮ]੍(?=[ਕ-ਘਚ-ਝਟ-ਢਤ-ਧਪ-ਭਸ਼ਸ])",
)
private val gurmukhiTippi = Regex("(?<=[ਅਇਉਕ-ਹ਼ਿੁੂ])ਂ")

// Doubled consonants take addak, a nasal before a stop becomes bindi, and bindi becomes tippi after
// the inherent vowel and the short vowels.
private fun gurmukhiSpelling(s: String): String =
    gurmukhiTippi.replace(gurmukhiNasal.replace(gurmukhiAddak.replace(s, "ੱ\$1"), "ਂ"), "ੰ")

private val malayalamChillu = Regex("(?<!്)([ണനരലള])്(?=$|[^ഀ-ൿ])")
private val malayalamFinalM = Regex("(?<!്)മ്(?=$|[^ഀ-ൿ])")
private val chillus = mapOf(
    'ണ' to "ൺ", 'ന' to "ൻ", 'ര' to "ർ", 'ല' to "ൽ", 'ള' to "ൾ",
)

// Word-final n, N, r, l, L become chillus and final m becomes anusvara, as in Mozhi typing.
private fun malayalamSpelling(s: String): String =
    malayalamFinalM.replace(malayalamChillu.replace(s) { chillus.getValue(it.groupValues[1][0]) }, "ം")
