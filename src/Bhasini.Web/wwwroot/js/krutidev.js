/*
 * Kruti Dev 010 <-> Unicode Devanagari. No page access: used by js/convert-tool.js and by Node tests.
 *
 *   KrutiDev.toUnicode(text)    legacy text -> Unicode
 *   KrutiDev.fromUnicode(text)  Unicode -> legacy text (to be shown in the Kruti Dev 010 font)
 *   KrutiDev.unsupported(text)  characters of a Unicode text that Kruti Dev cannot show
 *
 * Kruti Dev stores glyphs in the order they are drawn, so two signs are out of place:
 * the short i (f) comes before its consonants and the reph (Z) after its syllable. Many letters
 * are a half form plus a stem (k), the same key as the aa sign.
 */
(function (global) {
    'use strict';

    // Private-use markers that live only inside toUnicode.
    const HALF = '\uE000';  // virama of a half glyph; a following stem (k) completes the letter
    const I = '\uE001';     // short i, waiting for its consonants
    const REPH = '\uE002';  // reph, waiting to move in front of its syllable

    const GLYPHS = {
        // Vowels
        v: 'अ', b: 'इ', m: 'उ', 'Å': 'ऊ', ',': 'ए', _: 'ऋ', 'Ã': 'ई',
        // Full letters
        d: 'क', x: 'ग', 'Ä': 'घ', '³': 'ङ', p: 'च', N: 'छ', t: 'ज', '>': 'झ', '¥': 'ञ',
        V: 'ट', B: 'ठ', M: 'ड', '<': 'ढ', r: 'त', n: 'द', u: 'न',
        i: 'प', Q: 'फ', c: 'ब', 'Ò': 'भ', e: 'म', ';': 'य', j: 'र', y: 'ल', G: 'ळ', o: 'व', l: 'स', g: 'ह',
        // Half letters
        D: 'क' + HALF, '[': 'ख' + HALF, X: 'ग' + HALF, '?': 'घ' + HALF, P: 'च' + HALF, T: 'ज' + HALF,
        '÷': 'झ' + HALF, 'Ö': 'झ' + HALF, '.': 'ण' + HALF, R: 'त' + HALF, F: 'थ' + HALF,
        '/': 'ध' + HALF, 'è': 'ध' + HALF, 'Ë': 'ध' + HALF, U: 'न' + HALF, I: 'प' + HALF, '¶': 'फ' + HALF, C: 'ब' + HALF,
        H: 'भ' + HALF, E: 'म' + HALF, '¸': 'य' + HALF, Y: 'ल' + HALF, O: 'व' + HALF,
        "'": 'श' + HALF, 'Ü': 'श' + HALF, '"': 'ष' + HALF, L: 'स' + HALF, 'º': 'ह' + HALF,
        // Conjuncts
        '{': 'क्ष' + HALF, '«': 'त्र' + HALF, 'Ù': 'त्त' + HALF, '™': 'न्न' + HALF,
        '=': 'त्र', K: 'ज्ञ', J: 'श्र', '|': 'द्य', '}': 'द्व', ')': 'द्ध', 'í': 'द्द', 'Ì': 'द्द', 'æ': 'द्र',
        'Ø': 'क्र', 'ô': 'क्क', 'ä': 'क्त', 'Ý': 'फ्र', 'ç': 'प्र', 'Á': 'प्र', 'é': 'न्न',
        'à': 'ह्न', 'á': 'ह्य', 'ã': 'ह्म', 'â': 'हृ', 'Ñ': 'कृ', '—': 'कृ', '–': 'दृ', '#': 'रु', ':': 'रू',
        'ê': 'ट्ट', 'Í': 'ट्ट', 'ë': 'ट्ठ', 'Î': 'ट्ठ', 'ì': 'ड्ड', 'Ï': 'ड्ड', 'ï': 'ड्ढ', 'Ô': 'ड्ढ',
        // Signs
        k: 'ा', h: 'ी', q: 'ु', w: 'ू', '`': 'ृ', s: 'े', S: 'ै', W: 'ॅ', '‚': 'ॉ',
        a: 'ं', '¡': 'ँ', '+': '़', '~': '्', z: '्र', 'ª': '्र', 'î': '्य', 'Ó': '्य',
        'È': 'ीं', '®': 'ैं', f: I, Z: REPH, '±': REPH + 'ं', 'Ê': 'ी' + REPH,
        'Æ': I + REPH, 'Ç': I + 'ं', '¯': I + 'ं', 'É': I + REPH + 'ं',
        // Digits and punctuation
        'å': '०', 'ƒ': '१', '„': '२', '…': '३', '†': '४', '‡': '५', 'ˆ': '६', '‰': '७', 'Š': '८', '‹': '९',
        A: '।', ']': ',', '-': '.', '&': '-', '\\': '?', '(': ';', '@': '/', '¼': '(', '½': ')',
        '¿': '{', 'À': '}', '¾': '=', '^': '‘', '*': '’', 'Þ': '“', 'ß': '”',
        '‘': '"', '’': '"', '“': "'", '”': "'", '•': 'ऽ', '·': 'ऽ', 'Œ': '॰', 'ñ': '॰',
        '%': 'ः',
    };

    const C = '[क-ह]़?';
    const CLUSTER = `${C}(?:[्${HALF}]${C})*`;
    const MATRA = 'ािीुूृेैोौॅॉ';
    const MOD = 'ंँ';
    const RE = {
        i: new RegExp(`${I}(${REPH}?)(ं?)(${CLUSTER})`, 'g'),
        rephPastSigns: new RegExp(`${REPH}([${MATRA}${MOD}]+)`, 'g'),
        reph: new RegExp(`(${CLUSTER})([${MATRA}${MOD}]*)${REPH}`, 'g'),
        modBeforeMatra: new RegExp(`([${MOD}])([${MATRA}])`, 'g'),
        repeatedSign: new RegExp(`([${MATRA}${MOD}])\\1+`, 'g'),
    };

    // % is both the visarga and the colon. Inside a word it is a visarga (दुःख); at the end it is a
    // colon (नाम:) except in words that are really written with a final visarga (अतः, प्रायः).
    const FINAL_VISARGA = /(?:तः|^(?:पुनः|प्रायः|छः|नमः|शनैः|निः|दुः|अंशः|क्रमशः|शब्दशः|अक्षरशः))$/;
    function visargaOrColon(text) {
        return text.replace(/[\u0900-\u0903\u0905-\u0963]*ः(?![\u0905-\u0939])/g,
            word => (FINAL_VISARGA.test(word) ? word : word.slice(0, -1) + ':'));
    }

    function toUnicode(text) {
        let out = '';
        const chars = Array.from(String(text));
        for (let n = 0; n < chars.length; n++) {
            const ch = chars[n];
            // A real dash in the text uses the same codes as कृ and दृ, which are followed by a letter.
            if ((ch === '–' || ch === '—') && !/^[^\s\d\]\-&\\(@¼½A%]/.test(chars[n + 1] || '')) { out += '-'; continue; }
            out += Object.prototype.hasOwnProperty.call(GLYPHS, ch) ? GLYPHS[ch] : ch;
        }

        out = out
            .replace(new RegExp(`${HALF}(़?)ा`, 'g'), '$1')         // half letter + stem = full letter
            .replace(new RegExp(`${HALF}़`, 'g'), '़' + HALF)
            .replace(/त्राा/g, 'त्रा')                // =kk
            .replace(new RegExp(`इ${REPH}`, 'g'), 'ई')
            .replace(RE.i, (_, reph, dot, cluster) => cluster + 'ि' + dot + reph)
            .replace(/िा/g, 'ि')                                      // f=k is how त्रि is often typed
            .replace(RE.rephPastSigns, '$1' + REPH)
            .replace(RE.reph, 'र्$1$2')
            .replace(RE.modBeforeMatra, '$2$1')
            .replace(RE.repeatedSign, '$1')
            .replace(/ाे/g, 'ो').replace(/ाै/g, 'ौ').replace(/ाॅ/g, 'ॉ')
            .replace(/अो/g, 'ओ').replace(/अौ/g, 'औ').replace(/अॉ/g, 'ऑ').replace(/अा/g, 'आ').replace(/अॅ/g, 'ॲ')
            .replace(/एे/g, 'ऐ')
            .replaceAll(HALF, '्').replaceAll(I, 'ि').replaceAll(REPH, 'र्')
            .replace(/््+/g, '्')
            .replace(/।।/g, '॥');
        return visargaOrColon(out).normalize('NFC');
    }

    // ---- Unicode -> Kruti Dev ----

    const FULL = {
        'क': 'd', 'ख': '[k', 'ग': 'x', 'घ': '?k', 'ङ': '³', 'च': 'p', 'छ': 'N', 'ज': 't', 'झ': '>', 'ञ': '¥',
        'ट': 'V', 'ठ': 'B', 'ड': 'M', 'ढ': '<', 'ण': '.k', 'त': 'r', 'थ': 'Fk', 'द': 'n', 'ध': '/k', 'न': 'u',
        'प': 'i', 'फ': 'Q', 'ब': 'c', 'भ': 'Hk', 'म': 'e', 'य': ';', 'र': 'j', 'ल': 'y', 'ळ': 'G', 'व': 'o',
        'श': "'k", 'ष': '"k', 'स': 'l', 'ह': 'g',
        'क्ष': '{k', 'त्र': '=', 'ज्ञ': 'K', 'श्र': 'J', 'द्य': '|', 'द्व': '}', 'द्द': 'í', 'द्ध': ')', 'द्र': 'æ',
        'क्र': 'Ø', 'प्र': 'ç', 'फ्र': 'Ý', 'क्क': 'ô', 'त्त': 'Ùk', 'न्न': 'é', 'ह्न': 'à', 'ह्य': 'á', 'ह्म': 'ã',
        'ट्ट': 'ê', 'ट्ठ': 'ë', 'ड्ड': 'ì', 'ड्ढ': 'ï',
    };
    const HALVES = {
        'क': 'D', 'ख': '[', 'ग': 'X', 'घ': '?', 'च': 'P', 'ज': 'T', 'झ': '÷', 'ण': '.', 'त': 'R', 'थ': 'F', 'ध': '/',
        'न': 'U', 'प': 'I', 'फ': '¶', 'ब': 'C', 'भ': 'H', 'म': 'E', 'य': '¸', 'ल': 'Y', 'व': 'O', 'श': "'", 'ष': '"',
        'स': 'L', 'ह': 'º', 'क्ष': '{', 'त्र': '«', 'त्त': 'Ù', 'न्न': '™',
    };
    const VOWELS = {
        'अ': 'v', 'आ': 'vk', 'इ': 'b', 'ई': 'bZ', 'उ': 'm', 'ऊ': 'Å', 'ऋ': '_', 'ए': ',', 'ऐ': ',s',
        'ओ': 'vks', 'औ': 'vkS', 'ऑ': 'v‚', 'ॲ': 'vW',
    };
    const MATRAS = {
        'ा': 'k', 'ी': 'h', 'ु': 'q', 'ू': 'w', 'ृ': '`', 'े': 's', 'ै': 'S', 'ो': 'ks', 'ौ': 'kS', 'ॅ': 'W', 'ॉ': '‚',
    };
    const MODS = { 'ं': 'a', 'ँ': '¡', 'ः': '%' };
    const PUNCT = {
        '।': 'A', '॥': 'AA', ',': ']', '.': '-', '-': '&', '–': '&', '—': '&', '?': '\\', ';': '(', ':': '%', '/': '@',
        '(': '¼', ')': '½', '{': '¿', '}': 'À', '=': '¾', '‘': '^', '’': '*', '“': 'Þ', '”': 'ß', 'ऽ': '·', '॰': 'Œ',
        '…': '---', '\u200C': '', '\u200D': '', '\u00A0': ' ',
        '०': 'å', '१': 'ƒ', '२': '„', '३': '…', '४': '†', '५': '‡', '६': 'ˆ', '७': '‰', '८': 'Š', '९': '‹',
    };
    const ROUND = 'टठडढछ'; // letters without a stem take the ra and ya signs drawn below or beside them

    const SYLLABLE = /([क-ह]़?(?:्[क-ह]़?)*)(्?)([ािीुूृेैोौॅॉ]?)([ंँः]*)/y;

    function consonants(cluster, finalVirama) {
        const parts = cluster.split('्');
        let out = '';
        let previous = '';
        for (let n = 0; n < parts.length;) {
            const joinsBefore = n > 0;
            if (joinsBefore && parts[n] === 'र') {
                out = out.replace(/~$/, '') + (ROUND.includes(previous) ? 'ª' : 'z');
                previous = 'र';
                n++;
                if (n < parts.length) out += '~';
                continue;
            }
            if (joinsBefore && parts[n] === 'य' && ROUND.includes(previous)) {
                out = out.replace(/~$/, '') + 'î';
                previous = 'य';
                n++;
                if (n < parts.length) out += '~';
                continue;
            }
            const pair = parts[n] + '्' + parts[n + 1];
            const unit = n + 1 < parts.length && FULL[pair] ? pair : parts[n];
            const nukta = unit.endsWith('़');
            const base = nukta ? unit.slice(0, -1) : unit;
            n += unit === pair ? 2 : 1;
            previous = base;
            // Before ra, the full letter carries the sign: ग्र is x + z.
            const full = n === parts.length || parts[n] === 'र';
            let glyph = full ? FULL[base] : (HALVES[base] || FULL[base] + '~');
            if (nukta) glyph = glyph.length > 1 && /[k~]$/.test(glyph) ? glyph[0] + '+' + glyph.slice(1) : glyph + '+';
            out += glyph;
        }
        return out + (finalVirama ? '~' : '');
    }

    function syllable(cluster, virama, matra, mods) {
        let reph = false;
        if (/^र्./.test(cluster)) { reph = true; cluster = cluster.slice(2); }
        const tail = (reph ? 'Z' : '') + Array.from(mods, m => MODS[m]).join('');
        if (!virama) {
            if (cluster === 'र' && matra === 'ु') return '#' + tail;
            if (cluster === 'र' && matra === 'ू') return ':' + tail;
            if (cluster === 'ह' && matra === 'ृ') return 'â' + tail;
        }
        const body = consonants(cluster, virama);
        return matra === 'ि' ? 'f' + body + tail : body + (MATRAS[matra] || '') + tail;
    }

    function fromUnicode(text) {
        // NFD splits the precomposed nukta letters (क़ ड़ ऱ) into letter + nukta.
        const s = String(text).normalize('NFD').replace(/[\u200C\u200D]/g, '');
        let out = '';
        for (let n = 0; n < s.length;) {
            SYLLABLE.lastIndex = n;
            const m = SYLLABLE.exec(s);
            if (m) {
                out += syllable(m[1], m[2], m[3], m[4]);
                n = SYLLABLE.lastIndex;
                continue;
            }
            const ch = s[n];
            const afterText = n > 0 && !/[\s(\[{“‘-]/.test(s[n - 1]);
            if (ch === '"') out += afterText ? 'ß' : 'Þ';
            else if (ch === "'") out += afterText ? '*' : '^';
            else out += VOWELS[ch] ?? MATRAS[ch] ?? MODS[ch] ?? PUNCT[ch] ?? ch;
            n++;
        }
        return out;
    }

    /** Distinct characters that would show as something else in Kruti Dev (English letters, %, +, …). */
    function unsupported(text) {
        const s = String(text).normalize('NFD');
        const known = /[\s0-9!"'\u0901-\u0903\u0905-\u090B\u090F\u0910\u0911\u0913-\u0928\u092A-\u0930\u0932\u0933\u0935-\u0939\u093C-\u0943\u0945\u0947-\u0949\u094B-\u094D\u0972]/;
        return [...new Set(Array.from(s).filter(ch => !known.test(ch) && !(ch in PUNCT)))];
    }

    const api = { toUnicode, fromUnicode, unsupported };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else global.KrutiDev = api;
})(typeof self !== 'undefined' ? self : globalThis);
