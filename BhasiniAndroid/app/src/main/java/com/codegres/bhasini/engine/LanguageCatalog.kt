package com.codegres.bhasini.engine

class IndicLanguage(
    val code: String,
    val name: String,
    val nativeName: String,
    val scriptName: String,
    val phonetic: Transliterator,
    /** Set for Brahmic scripts. */
    val mapper: ScriptMapper? = null,
    val sampleInput: String,
    val speechLocale: String? = null,
    val rightToLeft: Boolean = false,
    val punctuation: Map<Char, String> = emptyMap(),
    private val zeroDigit: Int,
) {
    val supportsInscript: Boolean get() = mapper is OffsetScriptMapper

    fun nativeDigit(d: Int): Char = (zeroDigit + d).toChar()
}

/** The 22 languages of the Eighth Schedule, as in src/Bhasini.Core/Languages/LanguageCatalog.cs. */
object LanguageCatalog {
    private fun c(deva: String) = PhoneticToken(TokenKind.CONSONANT, deva)
    private fun v(letter: String, sign: String) = PhoneticToken(TokenKind.VOWEL, letter, sign)

    private val north = PhoneticProfile(
        overrides = mapOf(
            "R" to c("ड़"), "Rh" to c("ढ़"), "Ri" to v("ऋ", "ृ")
        ),
    )

    private val sanskrit = PhoneticProfile(
        finalVirama = true, overrides = mapOf(
            "R" to v("ऋ", "ृ"), "Ri" to v("ऋ", "ृ"), "RR" to v("ॠ", "ॄ")
        ),
    )

    private val kannadaTelugu = PhoneticProfile(
        dravidianVowels = true, finalVirama = true, overrides = mapOf(
            "R" to v("ऋ", "ृ"), "Ru" to v("ऋ", "ृ"), "RU" to v("ॠ", "ॄ"),
                "nj" to c("ञ"), "zh" to c("ऴ"),
        ),
    )

    private val tamil = PhoneticProfile(
        dravidianVowels = true, finalVirama = true, tamilNasal = true, overrides = mapOf(
            "R" to c("ऱ"), "zh" to c("ऴ"), "nj" to c("ञ"), "sh" to c("ष"),
                // Tamil typists write ச as "s"; ஸ stays on "S".
                "s" to c("च"), "S" to c("स"),
        ),
    )

    private val malayalam = PhoneticProfile(
        dravidianVowels = true, finalVirama = true, overrides = mapOf(
            "R" to c("ऱ"), "zh" to c("ऴ"), "nj" to c("ञ"),
                // Mozhi conventions: "nt" is ന്റ (ente -> എന്റെ), "th"/"nth" are ത/ന്ത (thh for ഥ), "sh" is ഷ.
                "nt" to c("न्ऱ"), "nth" to c("न्त"), "sh" to c("ष"),
                "th" to c("त"), "thh" to c("थ"),
        ),
    )

    private val meetei = PhoneticProfile(
        finalVirama = true, overrides = mapOf(
            "ng" to c("ङ"), "ei" to v("ऐ", "ै")
        ),
    )

    private val arabicPunctuation = mapOf('?' to "؟", ',' to "،", ';' to "؛", '.' to "۔", '%' to "٪",)

    private fun brahmic(
        code: String, name: String, native: String, mapper: OffsetScriptMapper,
        scriptName: String, profile: PhoneticProfile, sample: String, speech: String?,
    ) = IndicLanguage(
        code = code, name = name, nativeName = native, scriptName = scriptName,
        phonetic = BrahmicPhoneticEngine(profile, mapper), mapper = mapper, sampleInput = sample,
        speechLocale = speech, zeroDigit = mapper.blockBase + 0x66,
    )

    private fun arabic(
        code: String, name: String, native: String, map: Map<String, SequenceEntry>,
        sample: String, speech: String?,
    ) = IndicLanguage(
        code = code, name = name, nativeName = native, scriptName = "Perso-Arabic",
        phonetic = SequenceEngine(map), sampleInput = sample, speechLocale = speech,
        rightToLeft = true, punctuation = arabicPunctuation, zeroDigit = 0x06F0,
    )

    val all: List<IndicLanguage> = listOf(
        brahmic("as", "Assamese", "অসমীয়া", ScriptMappers.assamese, "Bengali-Assamese", north, "namaskAr", "as-IN"),
        brahmic("bn", "Bengali", "বাংলা", ScriptMappers.bengali, "Bengali", north, "namaskAr bAMlA", "bn-IN"),
        brahmic("brx", "Bodo", "बड़ो", ScriptMappers.devanagari, "Devanagari", north, "baRo", null),
        brahmic("doi", "Dogri", "डोगरी", ScriptMappers.devanagari, "Devanagari", north, "DogarI", null),
        brahmic("gu", "Gujarati", "ગુજરાતી", ScriptMappers.gujarati, "Gujarati", north, "namaste gujarAtI", "gu-IN"),
        brahmic("hi", "Hindi", "हिन्दी", ScriptMappers.devanagari, "Devanagari", north, "namaste hindI", "hi-IN"),
        brahmic("kn", "Kannada", "ಕನ್ನಡ", ScriptMappers.kannada, "Kannada", kannadaTelugu, "namaskAra kannaDa", "kn-IN"),
        arabic("ks", "Kashmiri", "کٲشُر", SequenceTables.kashmiri(), "kashur", null),
        brahmic("ks-Deva", "Kashmiri (Devanagari)", "कॉशुर", ScriptMappers.devanagari, "Devanagari", north, "k^oshur", null),
        brahmic("kok", "Konkani", "कोंकणी", ScriptMappers.devanagari, "Devanagari", north, "koMkaNI", null),
        brahmic("mai", "Maithili", "मैथिली", ScriptMappers.devanagari, "Devanagari", north, "maithilI", null),
        brahmic("ml", "Malayalam", "മലയാളം", ScriptMappers.malayalam, "Malayalam", malayalam, "namaskaaram malayaaLam", "ml-IN"),
        IndicLanguage(
            code = "mni", name = "Manipuri", nativeName = "ꯃꯤꯇꯩꯂꯣꯟ", scriptName = "Meetei Mayek",
            mapper = ScriptMappers.meeteiMayek, phonetic = BrahmicPhoneticEngine(meetei, ScriptMappers.meeteiMayek),
            sampleInput = "meeteilon", zeroDigit = 0xABF0,
        ),
        brahmic("mni-Beng", "Manipuri (Bengali)", "মৈতৈলোন্", ScriptMappers.bengali, "Bengali", north, "maitailon", null),
        brahmic("mr", "Marathi", "मराठी", ScriptMappers.devanagari, "Devanagari", north, "namaskAr marAThI", "mr-IN"),
        brahmic("ne", "Nepali", "नेपाली", ScriptMappers.devanagari, "Devanagari", north, "namaste nepAlI", "ne-NP"),
        brahmic("or", "Odia", "ଓଡ଼ିଆ", ScriptMappers.odia, "Odia", north, "namaskAra o.DiA", "or-IN"),
        brahmic("pa", "Punjabi", "ਪੰਜਾਬੀ", ScriptMappers.gurmukhi, "Gurmukhi", north, "sat srI akAl panjAbI", "pa-Guru-IN"),
        brahmic("sa", "Sanskrit", "संस्कृतम्", ScriptMappers.devanagari, "Devanagari", sanskrit, "saMskRtam", "sa-IN"),
        IndicLanguage(
            code = "sat", name = "Santali", nativeName = "ᱥᱟᱱᱛᱟᱲᱤ", scriptName = "Ol Chiki",
            phonetic = SequenceEngine(SequenceTables.olChiki()),
            sampleInput = "santaRi", punctuation = mapOf('.' to "᱾", '|' to "᱾"), zeroDigit = 0x1C50,
        ),
        arabic("sd", "Sindhi", "سنڌي", SequenceTables.sindhi(), "sindhii", "sd-IN"),
        brahmic("sd-Deva", "Sindhi (Devanagari)", "सिन्धी", ScriptMappers.devanagari, "Devanagari", north, "sindhI", null),
        brahmic("ta", "Tamil", "தமிழ்", ScriptMappers.tamil, "Tamil", tamil, "vaNakkam thamizh", "ta-IN"),
        brahmic("te", "Telugu", "తెలుగు", ScriptMappers.telugu, "Telugu", kannadaTelugu, "namaskAraM telugu", "te-IN"),
        arabic("ur", "Urdu", "اردو", SequenceTables.urdu(), "aadaab urdu", "ur-IN"),
    )

    val default: IndicLanguage get() = all.first { it.code == "hi" }

    fun get(code: String?): IndicLanguage = find(code) ?: default

    fun find(code: String?): IndicLanguage? = all.firstOrNull { it.code.equals(code, ignoreCase = true) }
}
