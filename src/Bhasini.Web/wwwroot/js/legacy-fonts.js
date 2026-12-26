/*
 * Old (non-Unicode) Indian fonts <-> Unicode. The converter pages and js/legacy-doc.js use this list.
 *
 *   LegacyFonts.bamini.toUnicode('jkpo;')     -> 'தமிழ்'
 *   LegacyFonts.bamini.fromUnicode('தமிழ்')   -> 'jkpo;'
 *   LegacyFonts.bamini.unsupported(text)      -> characters that the old font cannot show
 *
 * Each entry has: name, font (written to Word files), language, isFont(name) and script (the inside of a
 * character class for its Unicode letters). Kruti Dev needs js/krutidev.js; Nudi needs
 * js/nudi-converter.js and js/nudi-maps.js. Load those first.
 *
 * The Bamini, Preeti and Bijoy key tables come from these MIT-licensed projects (js/LEGACY-FONTS-NOTICE.txt):
 * legacy-fonts-to-unicode, aril, preeti2unicode, bijoy2unicode, unicode2ascii and bnbijoy2unicode.
 */
(function (global) {
    'use strict';

    const has = (table, key) => Object.prototype.hasOwnProperty.call(table, key);
    const invert = table => Object.fromEntries(Object.entries(table).map(([a, b]) => [b, a]));

    // ---- Bamini (Tamil) ----

    const bamini = (() => {
        const PULLI = '்';
        const CONSONANTS = {
            f: 'க', q: 'ங', r: 'ச', '[': 'ஜ', Q: 'ஞ', l: 'ட', z: 'ண', j: 'த', e: 'ந', d: 'ன', g: 'ப', k: 'ம',
            a: 'ய', u: 'ர', y: 'ல', s: 'ள', t: 'வ', o: 'ழ', w: 'ற', '`': 'ஹ', '\\': 'ஷ', ']': 'ஸ',
        };
        // One key for a letter with its vowel sign.
        const JOINED = {
            F: 'கு', R: 'சு', L: 'டு', Z: 'ணு', J: 'து', E: 'நு', D: 'னு', G: 'பு', K: 'மு', A: 'யு', U: 'ரு', Y: 'லு',
            S: 'ளு', O: 'ழு', W: 'று', T: 'வு', $: 'கூ', '#': 'சூ', '^': 'டூ', '%': 'மூ', '&': 'ரூ', '*': 'ழூ', b: 'டி', B: 'டீ',
        };
        const AFTER = { h: 'ா', p: 'ி', P: 'ீ', ';': PULLI, '{': 'ு', _: 'ூ', '+': 'ூ' };
        const BEFORE = { n: 'ெ', N: 'ே', i: 'ை' };
        const SPLIT = { nh: 'ொ', Nh: 'ோ', ns: 'ௌ' };
        const OTHER = {
            m: 'அ', M: 'ஆ', ',': 'இ', '<': 'ஈ', c: 'உ', C: 'ஊ', v: 'எ', V: 'ஏ', I: 'ஐ', x: 'ஒ', X: 'ஓ', '/': 'ஃ',
            '=': 'ஸ்ரீ', H: 'ர்', '>': ',', '@': ';', h: 'ா', p: 'ி', P: 'ீ',
        };
        const KSHA = 'க்ஷ';

        function toUnicode(text) {
            const s = String(text);
            // ர is drawn like the sign ா, so ரி, ரீ and ர் are often typed hp, hP and h;
            const isRa = n => s[n] === 'h' && /[pP;]/.test(s[n + 1] || '');
            // s after a letter is the end of ௌ, unless it has a sign of its own: ntspapL is வெளியீடு.
            const isAu = n => s[n] === 's' && (!has(AFTER, s[n + 1] || '') || isRa(n + 1));
            const letter = n => {
                if (s.startsWith('f;\\', n)) return { text: KSHA, end: n + 3 };
                if (isRa(n)) return { text: 'ர', end: n + 1 };
                return has(CONSONANTS, s[n]) ? { text: CONSONANTS[s[n]], end: n + 1 } : null;
            };
            let out = '';
            for (let n = 0; n < s.length;) {
                const ch = s[n];
                if (has(BEFORE, ch)) {
                    const base = letter(n + 1);
                    if (!base) { out += BEFORE[ch]; n++; continue; }
                    n = base.end;
                    const split = (s[n] === 'h' && !isRa(n)) || isAu(n) ? SPLIT[ch + s[n]] : undefined;
                    if (split) n++;
                    out += base.text + (split || BEFORE[ch]);
                    continue;
                }
                if (ch === 'x' && isAu(n + 1)) { out += 'ஔ'; n += 2; continue; }
                const base = letter(n);
                if (base) {
                    n = base.end;
                    out += base.text;
                    if (s[n] === 'c' && base.text === 'ஞ') {
                        n++;
                        if (s[n] === '}') { out += 'ூ'; n++; } else out += 'ு';
                    } else if (has(AFTER, s[n] || '') && !isRa(n)) out += AFTER[s[n++]];
                    continue;
                }
                if (has(JOINED, ch)) {
                    n++;
                    // A hook after ு makes it ூ: E}y; is நூல்.
                    if (JOINED[ch].endsWith('ு') && /[}h+]/.test(s[n] || '') && !isRa(n)) { out += JOINED[ch].slice(0, -1) + 'ூ'; n++; }
                    else out += JOINED[ch];
                    continue;
                }
                out += has(OTHER, ch) ? OTHER[ch] : ch;
                n++;
            }
            return out.normalize('NFC');
        }

        const KEYS = { ...invert(CONSONANTS), [KSHA]: 'f;\\' };
        const JOINED_KEYS = invert(JOINED);
        const OTHER_KEYS = { ...invert(OTHER), 'ஔ': 'xs', 'ா': 'h', 'ி': 'p', 'ீ': 'P' };
        const SIGNS = { 'ா': 'h', 'ி': 'p', 'ீ': 'P', [PULLI]: ';' };
        const RA = { 'ி': 'hp', 'ீ': 'hP', [PULLI]: 'H' };
        const LEFT = { 'ெ': ['n', ''], 'ே': ['N', ''], 'ை': ['i', ''], 'ொ': ['n', 'h'], 'ோ': ['N', 'h'], 'ௌ': ['n', 's'] };
        const SYLLABLE = /(க்ஷ|[கஙசஜஞடணதநனபமயரலளவழறஹஷஸ])([ாிீுூெேைொோௌ்]?)/y;

        function fromUnicode(text) {
            const s = String(text).normalize('NFC').replace(/[\u200B-\u200D]/g, '');
            let out = '';
            for (let n = 0; n < s.length;) {
                if (s.startsWith('ஸ்ரீ', n)) { out += '='; n += 4; continue; }
                SYLLABLE.lastIndex = n;
                const m = SYLLABLE.exec(s);
                if (!m) { out += has(OTHER_KEYS, s[n]) ? OTHER_KEYS[s[n]] : s[n]; n++; continue; }
                n = SYLLABLE.lastIndex;
                const [, base, sign] = m, key = KEYS[base];
                if (has(LEFT, sign)) out += LEFT[sign][0] + key + LEFT[sign][1];
                else if (base === 'ர' && has(RA, sign)) out += RA[sign];
                else if (has(JOINED_KEYS, base + sign)) out += JOINED_KEYS[base + sign];
                else if (base === 'ஞ' && /[ுூ]/.test(sign)) out += sign === 'ு' ? 'Qc' : 'Qc}';
                else if (sign === 'ூ' && has(JOINED_KEYS, base + 'ு')) out += JOINED_KEYS[base + 'ு'] + (/[பயவ]/.test(base) ? '+' : '}');
                else if (sign === 'ு') out += key + '{';
                else if (sign === 'ூ') out += key + '_';
                else out += key + (SIGNS[sign] || '');
            }
            return out;
        }
        return { toUnicode, fromUnicode };
    })();

    // ---- Preeti (Nepali) ----

    const preeti = (() => {
        const HALF = '\uE000', I = '\uE001', REPH = '\uE002', M = '\uE003';
        const h = letter => letter + HALF;
        const GLYPHS = {
            a: 'ब', b: 'द', c: 'अ', d: 'म', e: 'भ', f: 'ा', g: 'न', h: 'ज', i: h('ष'), j: 'व', k: 'प', l: I, m: M, n: 'ल',
            o: 'य', p: 'उ', q: 'त्र', r: 'च', s: 'क', t: 'त', u: 'ग', v: 'ख', w: 'ध', x: 'ह', y: 'थ', z: 'श',
            A: h('ब'), B: 'द्य', C: 'ऋ', D: h('म'), E: h('भ'), F: 'ँ', G: h('न'), H: h('ज'), I: h('क्ष'), J: h('व'), K: h('प'),
            L: 'ी', M: 'ः', N: h('ल'), O: 'इ', P: 'ए', Q: 'त्त', R: h('च'), S: h('क'), T: h('त'), U: h('ग'), V: h('ख'),
            W: h('ध'), X: h('ह'), Y: h('थ'), Z: h('श'),
            0: h('ण'), 1: 'ज्ञ', 2: 'द्द', 3: 'घ', 4: 'द्ध', 5: 'छ', 6: 'ट', 7: 'ठ', 8: 'ड', 9: 'ढ',
            ')': '०', '!': '१', '@': '२', '#': '३', $: '४', '%': '५', '^': '६', '&': '७', '*': '८', '(': '९',
            '[': 'ृ', ']': 'े', '{': REPH, '}': 'ै', '\\': '्', '|': '्र', ';': 'स', ':': h('स'), "'": 'ु', '"': 'ू',
            '.': '।', '/': 'र', '<': '?', '>': 'श्र', '?': 'रु', '=': '.', '+': 'ं', '-': '(', _: ')', '`': 'ञ', '~': h('ञ'),
            '¿': 'रू', '§': 'ट्ट', '£': h('घ'), '•': 'ड्ड', '«': '्र', '„': 'ध्र', 'ˆ': h('फ'), 'Î': 'ङ्ख', '¶': 'ठ्ठ', '¢': 'द्घ',
            'ª': 'ङ', 'Ý': 'ट्ठ', 'Å': 'हृ', 'Í': 'ङ्क', '¥': 'र्\u200D', '¡': h('ज्ञ'), '©': 'र', '‘': 'ॅ', '˜': 'ऽ', 'Ø': '्य',
            'Ì': 'न्न', '´': 'झ', '°': 'ङ्ढ', '‹': 'ङ्घ', '¤': h('झ'), '‰': h('झ'), '›': 'द्र', 'å': 'द्व', 'ß': 'द्म', 'Ë': 'ङ्ग',
            'ç': 'ॐ', 'Þ': '़', '÷': '/', '±': '+', 'Ö': '=', 'Û': '!', 'Ü': '%', 'Ù': ';', 'Ú': '’', '…': '‘', 'æ': '“', 'Æ': '”',
        };
        const LETTER = '[क-ह]़?', CLUSTER = `(?:${LETTER}्\\u200D?)*${LETTER}`, SIGNS = '[\\u0901-\\u0903\\u093E-\\u094C]';
        // m finishes a letter that another key began: km फ, em झ, pm ऊ, qm क्र, Qm क्त.
        const M_LETTERS = { 'प': 'फ', 'भ': 'झ', 'उ': 'ऊ', 'त्र': 'क्र', 'त्त': 'क्त' };
        const RE = {
            m: new RegExp(`(त्र|त्त|प|भ|उ)((?:्र)?${SIGNS}*)${M}`, 'g'),
            i: new RegExp(`${I}(${CLUSTER})`, 'g'),
            reph: new RegExp(`(${CLUSTER}${SIGNS}*)${REPH}`, 'g'),
        };
        // M is both visarga and colon. Words that end in a visarga; elsewhere at a word's end it is a colon.
        const VISARGA = /(?:तः|शः|पुनः|प्रायः|छः|अन्तः|नमः)$/;

        function toUnicode(text) {
            const s = Array.from(String(text).replace(/\r\n?/g, '\n'), ch => (has(GLYPHS, ch) ? GLYPHS[ch] : ch)).join('')
                .replaceAll(HALF + 'ा', '')                    // half letter + stem = full letter
                .replaceAll(HALF, '्')
                .replace(/््+/g, '्')
                .replace(RE.m, (_, base, rest) => M_LETTERS[base] + rest)
                .replaceAll(M, 'm')
                .replace(new RegExp(`इ${REPH}`, 'g'), 'ई')
                .replace(RE.i, '$1ि')
                .replace(RE.reph, 'र्$1')
                .replaceAll(I, 'ि').replaceAll(REPH, 'र्')
                .replace(/([ंँ]+)([ा-ौ]+)/g, '$2$1')
                .replace(/([ा-ौंँ])\1+/g, '$1')
                .replace(/ेा/g, 'ाे').replace(/ैा/g, 'ाै')
                .replace(/ाे/g, 'ो').replace(/ाै/g, 'ौ').replace(/ाॅ/g, 'ॉ')
                .replace(/अो/g, 'ओ').replace(/अौ/g, 'औ').replace(/अॉ/g, 'ऑ').replace(/अा/g, 'आ').replace(/एे/g, 'ऐ')
                .replace(/।।/g, '॥');
            return s.replace(/ः/g, (sign, at) => {
                if (at === 0 || !/[ऀ-ॣ]/.test(s[at - 1])) return ':';
                if (/[\u0900-\u097F]/.test(s[at + 1] || '')) return sign;
                return VISARGA.test(s.slice(Math.max(0, at - 6), at + 1)) ? sign : ':';
            }).normalize('NFC');
        }

        const FULL = {
            'क': 's', 'ख': 'v', 'ग': 'u', 'घ': '3', 'ङ': 'ª', 'च': 'r', 'छ': '5', 'ज': 'h', 'झ': 'em', 'ञ': '`', 'ट': '6', 'ठ': '7',
            'ड': '8', 'ढ': '9', 'ण': '0f', 'त': 't', 'थ': 'y', 'द': 'b', 'ध': 'w', 'न': 'g', 'प': 'k', 'फ': 'km', 'ब': 'a', 'भ': 'e',
            'म': 'd', 'य': 'o', 'र': '/', 'ल': 'n', 'व': 'j', 'श': 'z', 'ष': 'if', 'स': ';', 'ह': 'x',
            'क्ष': 'If', 'त्र': 'q', 'ज्ञ': '1', 'श्र': '>', 'द्द': '2', 'द्ध': '4', 'द्य': 'B', 'द्व': 'å', 'द्म': 'ß', 'द्घ': '¢', 'द्र': '›',
            'ध्र': '„', 'ट्ट': '§', 'ट्ठ': 'Ý', 'ड्ड': '•', 'ठ्ठ': '¶', 'त्त': 'Q', 'क्त': 'Qm', 'क्र': 'qm', 'फ्र': 'k|m',
            'ङ्क': 'Í', 'ङ्ख': 'Î', 'ङ्ग': 'Ë', 'ङ्घ': '‹',
        };
        const HALVES = {
            'क': 'S', 'ख': 'V', 'ग': 'U', 'घ': '£', 'च': 'R', 'ज': 'H', 'झ': '‰', 'ञ': '~', 'ण': '0', 'त': 'T', 'थ': 'Y', 'ध': 'W',
            'न': 'G', 'प': 'K', 'फ': 'ˆ', 'ब': 'A', 'भ': 'E', 'म': 'D', 'ल': 'N', 'व': 'J', 'श': 'Z', 'ष': 'i', 'स': ':', 'ह': 'X',
            'क्ष': 'I', 'ज्ञ': '¡',
        };
        const VOWELS = {
            'अ': 'c', 'आ': 'cf', 'इ': 'O', 'ई': 'O{', 'उ': 'p', 'ऊ': 'pm', 'ऋ': 'C', 'ए': 'P', 'ऐ': 'P]', 'ओ': 'cf]', 'औ': 'cf}',
            'ऑ': 'cf‘', 'ॐ': 'ç',
        };
        const MATRAS = { 'ा': 'f', 'ी': 'L', 'ु': "'", 'ू': '"', 'ृ': '[', 'े': ']', 'ै': '}', 'ो': 'f]', 'ौ': 'f}', 'ॅ': '‘', 'ॉ': 'f‘' };
        const MODS = { 'ं': '+', 'ँ': 'F', 'ः': 'M' };
        const PUNCT = {
            '।': '.', '॥': '..', '.': '=', '?': '<', '/': '÷', '(': '-', ')': '_', ';': 'Ù', ':': 'M', '!': 'Û', '%': 'Ü', '=': 'Ö',
            '+': '±', '‘': '…', '’': 'Ú', "'": 'Ú', '“': 'æ', '”': 'Æ', '-': '–', 'ऽ': '˜', '्': '\\', '़': 'Þ',
        };
        '०१२३४५६७८९'.split('').forEach((digit, n) => { PUNCT[digit] = PUNCT[n] = ')!@#$%^&*('[n]; });
        const SYLLABLE = /((?:[क-ह]़?्\u200D?)*[क-ह]़?)(्?)([ा-ौ]?)([ंँः]*)/y;

        function body(cluster, virama) {
            const letters = cluster.split(/्\u200D?/);
            let out = '';
            for (let n = 0; n < letters.length;) {
                const pair = letters.slice(n, n + 2).join('्');
                let letter = letters[n], size = 1;
                if (n + 1 < letters.length && has(FULL, pair)) { letter = pair; size = 2; }
                const nukta = letter.endsWith('़') ? 'Þ' : '';
                const plain = letter.replace('़', '');
                n += size;
                let full = (has(FULL, letter) ? FULL[letter] : (FULL[plain] ?? plain) + nukta), next = letters[n];
                let bare = true;
                if (next === 'र' && !has(FULL, `र्${letters[n + 1]}`)) {
                    full += /[टठडढछ]$/.test(plain) ? '«' : '|';
                    n++; next = letters[n]; bare = false;
                }
                if (next === undefined && !virama) out += full;
                else if (next !== undefined && bare && has(HALVES, plain)) out += HALVES[plain] + nukta;
                else if (next === 'य') { out += full + 'Ø'; n++; if (n < letters.length || virama) out += '\\'; }
                else out += full + '\\';
            }
            return out;
        }

        function fromUnicode(text) {
            const s = String(text).normalize('NFD').replace(/(?<!्)[\u200C\u200D]|\u200C/g, '');
            let out = '';
            for (let n = 0; n < s.length;) {
                SYLLABLE.lastIndex = n;
                const m = SYLLABLE.exec(s);
                if (m) {
                    n = SYLLABLE.lastIndex;
                    let [, cluster, virama, matra, mods] = m, start = '', reph = '';
                    if (/^र्\u200D/.test(cluster)) { start = '¥'; cluster = cluster.slice(3); }
                    else if (/^र्[क-ह]/.test(cluster)) { reph = '{'; cluster = cluster.slice(2); }
                    let keys = body(cluster, virama), sign = MATRAS[matra] || '';
                    if (cluster === 'र' && matra === 'ु') { keys = '?'; sign = ''; }
                    if (cluster === 'र' && matra === 'ू') { keys = '¿'; sign = ''; }
                    if (cluster === 'ह' && matra === 'ृ') { keys = 'Å'; sign = ''; }
                    out += (matra === 'ि' ? 'l' : '') + start + keys + sign + reph + Array.from(mods, x => MODS[x]).join('');
                    continue;
                }
                const ch = s[n];
                if (ch === '"') out += n > 0 && !/[\s(\[{“‘-]/.test(s[n - 1]) ? 'Æ' : 'æ';
                else out += VOWELS[ch] ?? MATRAS[ch] ?? MODS[ch] ?? PUNCT[ch] ?? ch;
                n++;
            }
            return out;
        }
        return { toUnicode, fromUnicode };
    })();

    // ---- Bijoy / SutonnyMJ (Bengali) ----

    const bijoy = (() => {
        const HASANTA = '্', REPH = '\uE000', LA = '\uE001', RA_YA = 'র\u200D্য';
        const GLYPHS = {
            A: 'অ', B: 'ই', C: 'ঈ', D: 'উ', E: 'ঊ', F: 'ঋ', G: 'এ', H: 'ঐ', I: 'ও', J: 'ঔ',
            K: 'ক', L: 'খ', M: 'গ', N: 'ঘ', O: 'ঙ', P: 'চ', Q: 'ছ', R: 'জ', S: 'ঝ', T: 'ঞ', U: 'ট', V: 'ঠ', W: 'ড', X: 'ঢ', Y: 'ণ',
            Z: 'ত', _: 'থ', '`': 'দ', a: 'ধ', b: 'ন', c: 'প', d: 'ফ', e: 'ব', f: 'ভ', g: 'ম', h: 'য', i: 'র', j: 'ল', k: 'শ',
            l: 'ষ', m: 'স', n: 'হ', o: '\u09DC', p: '\u09DD', q: '\u09DF', r: 'ৎ', s: 'ং', t: 'ঃ', u: 'ঁ',
            0: '০', 1: '১', 2: '২', 3: '৩', 4: '৪', 5: '৫', 6: '৬', 7: '৭', 8: '৮', 9: '৯',
            v: 'া', w: 'ি', x: 'ী', y: 'ু', z: 'ু', '“': 'ু', '–': 'ু', 'æ': 'ু', '~': 'ূ', 'ƒ': 'ূ', '‚': 'ূ', '„': 'ৃ', '…': 'ৃ',
            '†': 'ে', '‡': 'ে', 'ˆ': 'ৈ', '‰': 'ৈ', 'Š': 'ৗ',
            '&': HASANTA, '©': REPH, '¨': '্য', 'ª': '্র', '«': '্র', 'Ö': '্র', '^': '্ব', 'Ÿ': '্ব', '¡': '্ব', '¦': '্ব',
            '¬': '্ল', '\u00AD': '্ল', '¥': '্ম', '§': '্ম', 'œ': '্ন', 'è': '্ন', '‹': '্ক', 'Œ': '্ক্র', '—': '্ত', 'Í': '্ত',
            '‘': '্তু', '’': '্থ', '¢': '্ভ', '£': '্ভ্র', 'ú': '্প', '¿': '্ত্র',
            '•': 'ঙ্', '”': 'চ্', '˜': 'দ্', '™': 'দ্', 'š': 'ন্', '›': 'ন্', '¤': 'ম্', '®': 'ষ্', '¯': 'স্',
            '°': 'ক্ক', '±': 'ক্ট', '²': 'ক্ষ্ণ', '³': 'ক্ত', '´': 'ক্ম', 'µ': 'ক্র', '¶': 'ক্ষ', 'ÿ': 'ক্ষ', '·': 'ক্স', '¸': 'গু',
            '¹': 'জ্ঞ', 'º': 'গ্দ', '»': 'গ্ধ', '¼': 'ঙ্ক', '½': 'ঙ্গ', '¾': 'জ্জ', 'À': 'জ্ঝ', 'Á': 'জ্ঞ', 'Â': 'ঞ্চ', 'Ã': 'ঞ্ছ',
            'Ä': 'ঞ্জ', 'Å': 'ঞ্ঝ', 'Æ': 'ট্ট', 'Ç': 'ড্ড', 'È': 'ণ্ট', 'É': 'ণ্ঠ', 'Ê': 'ণ্ড', 'Ë': 'ত্ত', 'Ì': 'ত্থ', 'Î': 'ত্র',
            'Ï': 'দ্দ', '×': 'দ্ধ', 'Ø': 'দ্ব', 'Ù': 'দ্ম', 'Ú': 'ন্ঠ', 'Û': 'ন্ড', 'Ü': 'ন্ধ', 'Ý': 'ন্স', 'Þ': 'প্ট', 'ß': 'প্ত',
            'à': 'প্প', 'á': 'প্স', 'â': 'ব্জ', 'ã': 'ব্দ', 'ä': 'ব্ধ', 'å': 'ভ্র', 'ç': 'ম্ফ', 'é': 'ল্ক', 'ê': 'ল্গ', 'ë': 'ল্ট',
            'ì': 'ল্ড', 'í': 'ল্প', 'î': 'ল্ফ', 'ï': 'শু', 'ð': 'শ্চ', 'ñ': 'শ্ছ', 'ò': 'ষ্ণ', 'ó': 'ষ্ট', 'ô': 'ষ্ঠ', 'õ': 'ষ্ফ',
            'ö': 'স্খ', '÷': 'স্ট', 'ø': LA, 'ù': 'স্ফ', 'û': 'হু', 'ü': 'হৃ', 'ý': 'হ্ন', 'þ': 'হ্ম',
            '|': '।', 'Ò': '“', 'Ó': '”', 'Ô': '‘', 'Õ': '’', 'Ð': '-', 'Ñ': '-',
        };
        const LETTER = '[ক-হ\u09DC\u09DD\u09DF]';
        const CLUSTER = `${LETTER}(?:\u200D?্${LETTER})*`;
        // Signs, reph and joined letters may come in any order after the letter.
        const SYLLABLE = new RegExp(`(?:([িেৈ])(ঁ*))?(${CLUSTER})((?:[াীুূৃৗঁংঃ${REPH}]|্${LETTER})*)`, 'g');

        function toUnicode(text) {
            return Array.from(String(text), ch => (has(GLYPHS, ch) ? GLYPHS[ch] : ch)).join('')
                .replace(/র্য/g, RA_YA)                         // i¨ is র‍্য; র্য is typed h©
                .replace(new RegExp(`(${LETTER}|্)${LA}`, 'g'), '$1্ল') // ø after a letter is ্ল
                .replaceAll(LA, 'স্ন')
                .replace(/্্+/g, HASANTA)
                .replace(SYLLABLE, (_, before = '', dot = '', cluster, rest) => {
                    const joined = rest.match(new RegExp(`্${LETTER}`, 'g')) || [];
                    let signs = rest.replace(new RegExp(`্${LETTER}|${REPH}|[ঁংঃ]`, 'g'), '');
                    const marks = dot + (rest.match(/[ঁংঃ]/g) || []).join('');
                    if (before === 'ে' && signs[0] === 'া') signs = 'ো' + signs.slice(1);
                    else if (before === 'ে' && signs.includes('ৗ')) signs = 'ৌ' + signs.replace('ৗ', '');
                    else signs = before + signs;
                    return (rest.includes(REPH) ? 'র্' : '') + cluster + joined.join('') + signs + marks;
                })
                .replaceAll(REPH, 'র্')
                .replace(/অা/g, 'আ')
                .normalize('NFC');
        }

        const CONSONANTS = Object.fromEntries('KLMNOPQRSTUVWXYZ_`abcdefghijklmnopq'.split('').map(key => [GLYPHS[key], key]));
        const JOINED = invert(Object.fromEntries('°±²³´µ·º»¼½¾ÀÁÂÃÄÅÆÇÈÉÊËÌÎÏ×ØÙÚÛÜÝÞßàáâãäåçéêëìíîðñòóôõö÷ùýþÿ'.split('').map(key => [key, GLYPHS[key]])));
        const HALVES = { 'ঙ': '•', 'চ': '”', 'দ': '˜', 'ন': 'š', 'ম': '¤', 'ষ': '®', 'স': '¯' };
        const WITH_SIGN = { 'গু': '¸', 'শু': 'ï', 'হু': 'û', 'হৃ': 'ü', 'রু': 'i“', 'রূ': 'iƒ' };
        const VOWELS = { 'আ': 'Av', ...Object.fromEntries('ABCDEFGHIJ'.split('').map(key => [GLYPHS[key], key])) };
        const OTHER = {
            'ং': 's', 'ঃ': 't', 'ঁ': 'u', 'ৎ': 'r', '্': '&', '।': '|', '॥': '||', '“': 'Ò', '”': 'Ó', '‘': 'Ô', '’': 'Õ',
            '–': '-', '—': '-', "'": 'Õ', 'া': 'v', 'ি': 'w', 'ী': 'x', 'ু': 'y', 'ূ': '~', 'ৃ': '„', 'ে': '‡', 'ৈ': '‰', 'ৗ': 'Š',
        };
        '০১২৩৪৫৬৭৮৯'.split('').forEach((digit, n) => { OTHER[digit] = String(n); });
        const FROM = new RegExp(`(র্(?=${LETTER}))?(${CLUSTER})(্?)([া-ৌ]?)([ঁংঃ]*)`, 'y');

        // The form of a letter joined under or after another. The font has several shapes for some.
        function tail(previous, letter, next, sign, joined) {
            if (letter === 'ত' && next === 'র') return ['¿', 2];
            if (letter === 'ক' && next === 'র') return ['Œ', 2];
            if (letter === 'ভ' && next === 'র') return ['£', 2];
            if (letter === 'ত' && next === undefined && sign === 'ু') return ['‘', 1, true];
            const shape = {
                'য': '¨', 'ক': '‹', 'ত': 'Í', 'থ': '’', 'প': 'ú', 'ভ': '¢', 'ন': 'œ',
                'র': /[পগশঘ]/.test(previous) ? 'Ö' : !joined && /[টডফ]/.test(previous) ? '«' : 'ª',
                'ব': /[ণনমস]/.test(previous) ? '^' : /[লশ]/.test(previous) ? '¦' : /[ধব]/.test(previous) ? 'Ÿ' : '¡',
                'ল': /[গপবলশমস]/.test(previous) ? 'ø' : '¬',
                'ম': !joined && /[মষস]/.test(previous) ? '§' : '¥',
            }[letter];
            return shape ? [shape, 1] : null;
        }

        /** Returns the keys and whether they already include the vowel sign. */
        function body(cluster, sign) {
            const letters = cluster.split(/\u200D?্/);
            const longest = n => {
                for (let size = Math.min(3, letters.length - n); size > 1; size--) {
                    const joined = letters.slice(n, n + size).join(HASANTA);
                    if (has(JOINED, joined)) return [JOINED[joined], size];
                }
                return null;
            };
            let out = '', half = false, afterJoined = false;
            for (let n = 0; n < letters.length;) {
                const joined = longest(n);
                // A half letter takes the small form of the next one: স্থ is ¯’, not ¯_.
                const small = n > 0 && !(joined && half && !(/[কতভ]/.test(letters[n]) && letters[n + 1] === 'র')) && tail(letters[n - 1], letters[n], letters[n + 1], sign, afterJoined);
                if (small) {
                    out += small[0];
                    n += small[1];
                    half = false;
                    if (small[2]) return [out, true];
                    continue;
                }
                if (n > 0 && !half) out += '&';
                half = false;
                afterJoined = !!joined;
                if (joined) { out += joined[0]; n += joined[1]; continue; }
                const letter = letters[n++], next = letters[n];
                // These joined letters hang from the whole letter: ন্য is b¨, ন্ম is b¥.
                const whole = next === undefined || /[যর]/.test(next) || (letter === 'ন' && /[নম]/.test(next)) || (letter === 'দ' && !/[গঘভ]/.test(next));
                if (!whole && has(HALVES, letter)) {
                    out += letter === 'ন' && /[টদ]/.test(next) ? '›' : letter === 'দ' && next === 'ভ' ? '™' : HALVES[letter];
                    half = true;
                } else out += CONSONANTS[letter];
            }
            return [out, false];
        }

        function fromUnicode(text) {
            const s = String(text).normalize('NFC')
                .replace(/ড়/g, '\u09DC').replace(/ঢ়/g, '\u09DD').replace(/য়/g, '\u09DF')
                .replace(/র[\u200C\u200D]্য/g, RA_YA).replace(/\u200C|(?<!র)\u200D|\u200D(?!্য)/g, '');
            let out = '';
            for (let n = 0; n < s.length;) {
                FROM.lastIndex = n;
                const m = FROM.exec(s);
                if (!m) {
                    const ch = s[n], start = n === 0 || /[\s(\[{“‘-]/.test(s[n - 1]);
                    out += ch === '"' ? (start ? 'Ò' : 'Ó') : ch === "'" && start ? 'Ô' : VOWELS[ch] ?? OTHER[ch] ?? ch;
                    n++;
                    continue;
                }
                const first = n === 0 || !/[\u0980-\u09FF\u200D]/.test(s[n - 1]);
                n = FROM.lastIndex;
                const [, ra, cluster, hasanta, sign, marks] = m;
                const reph = ra ? '©' : '';
                if (has(WITH_SIGN, cluster + sign) && !ra) { out += WITH_SIGN[cluster + sign] + Array.from(marks, x => OTHER[x]).join(''); continue; }
                const [keys, signDone] = body(cluster, sign);
                const underRa = cluster.endsWith('্র');
                const e = first ? '†' : '‡', last = cluster.at(-1), round = cluster.length === 1;
                const [left, right] = signDone ? ['', ''] : {
                    'ি': ['w', ''], 'ে': [e, ''], 'ৈ': [first ? 'ˆ' : '‰', ''], 'ো': [e, 'v'], 'ৌ': [e, 'Š'],
                    'ূ': ['', underRa ? 'ƒ' : '~'],
                    'ু': ['', underRa ? 'æ' : round && /[কতফভডট]/.test(last) ? 'z' : 'y'], 'ৃ': ['', round && /[কত]/.test(last) ? '…' : '„'],
                }[sign] || ['', OTHER[sign] || ''];
                const dot = marks.includes('ঁ') ? 'u' : '';
                out += left + keys + (hasanta && '&') + reph + dot + right + Array.from(marks.replace('ঁ', ''), x => OTHER[x]).join('');
            }
            return out;
        }
        return { toUnicode, fromUnicode };
    })();

    // ---- Nudi and Baraha (Kannada) ----

    let nudiEngine;
    const nudi = () => (nudiEngine ??= global.NudiConverter.fromJson(global.NudiMaps.toUnicode, global.NudiMaps.fromUnicode));

    // ---- The list ----

    /** Characters that would show as something else in the old font. */
    function unsupported(font, text) {
        const inScript = new RegExp(`[${font.script}]`);
        return [...new Set(String(text).normalize('NFC'))].filter(ch => {
            if (/[\s0-9\u200B-\u200D]/.test(ch) || /\p{M}/u.test(ch) || font.fromUnicode(ch) !== ch) return false;
            return /[A-Za-z]/.test(ch) || inScript.test(ch) || font.toUnicode(ch) !== ch;
        });
    }

    const add = font => ({ unsupported: text => unsupported(font, text), ...font });

    const LegacyFonts = {
        'kruti-dev': add({
            name: 'Kruti Dev', font: 'Kruti Dev 010', language: 'Hindi',
            // ॐ has no Kruti Dev key.
            script: '\\u0900-\\u094F\\u0951-\\u097F',
            // DevLys 010 has the same key layout as Kruti Dev 010.
            isFont: name => /^\s*(kruti\s*dev|dev\s*lys)/i.test(name) && !/unicode/i.test(name),
            toUnicode: text => global.KrutiDev.toUnicode(text),
            fromUnicode: text => global.KrutiDev.fromUnicode(text),
            unsupported: text => global.KrutiDev.unsupported(text),
        }),
        bamini: add({
            name: 'Bamini', font: 'Bamini', language: 'Tamil', script: '\\u0B80-\\u0BFF',
            isFont: name => /^\s*baa?mini/i.test(name) && !/uni/i.test(name),
            ...bamini,
        }),
        nudi: add({
            name: 'Nudi', font: 'Nudi 01 e', language: 'Kannada', script: '\\u0C80-\\u0CFF',
            // Baraha's Kannada fonts share Nudi's layout. Nudi Parijatha and Nudi Unicode are Unicode fonts.
            isFont: name => /^\s*(nudi|brh\s*(kannada|amerikannada|bengaluru|kasturi|kailasam|sirigannada|vijay))/i.test(name)
                && !/parijatha|uni/i.test(name),
            toUnicode: text => nudi().asciiToUnicode(text),
            // Pasted text does not say which words were in the Nudi font, so clear English is kept.
            pastedToUnicode: text => nudi().asciiToUnicode(text, { mixed: true }),
            fromUnicode: text => nudi().unicodeToAscii(text),
        }),
        bijoy: add({
            name: 'Bijoy', font: 'SutonnyMJ', language: 'Bengali', script: '\\u0980-\\u09FF\\u0964\\u0965',
            // Bijoy's old fonts end in MJ; those that end in OMJ are Unicode.
            isFont: name => /MJ\s*(bold|italic)?\s*$/i.test(name) && !/OMJ/i.test(name),
            ...bijoy,
        }),
        preeti: add({
            name: 'Preeti', font: 'Preeti', language: 'Nepali', script: '\\u0900-\\u097F',
            isFont: name => /^\s*preeti/i.test(name) && !/uni/i.test(name),
            ...preeti,
        }),
    };

    if (typeof module !== 'undefined' && module.exports) module.exports = LegacyFonts;
    else global.LegacyFonts = LegacyFonts;
})(typeof self !== 'undefined' ? self : globalThis);
