/*
 * Hindi typing test: keyboard layouts, key hints and scoring. No page access: used by js/typing-test.js
 * and by Node tests.
 *
 * Remington (GAIL) follows the key chart and rules in the Hindi Indic Input 3 guide: the short i is typed
 * before its consonant and reph after it. InScript is the same table as Bhasini.Core InscriptLayout.cs.
 */
(function (global) {
    'use strict';

    const REMINGTON = {
        '`': '़', '~': 'द्य', '!': '।', '@': '/', '#': 'ः', '$': '*', '%': '-', '^': '‘', '&': '’', '*': 'द्ध', '(': 'त्र', ')': 'ऋ',
        '-': ';', '_': '.', '=': 'ृ', '+': '्',
        'q': 'ु', 'Q': 'फ', 'w': 'ू', 'W': 'ॅ', 'e': 'म', 'E': 'म्', 'r': 'त', 'R': 'त्', 't': 'ज', 'T': 'ज्', 'y': 'ल', 'Y': 'ल्',
        'u': 'न', 'U': 'न्', 'i': 'प', 'I': 'प्', 'o': 'व', 'O': 'व्', 'p': 'च', 'P': 'च्', '[': 'ख्', '{': 'क्ष्', ']': ',', '}': 'द्व',
        '\\': '(', '|': ')',
        'a': 'ं', 'A': 'ा', 's': 'े', 'S': 'ै', 'd': 'क', 'D': 'क्', 'f': 'ि', 'F': 'थ्', 'g': 'ह', 'G': 'ळ', 'h': 'ी', 'H': 'भ्',
        'j': 'र', 'J': 'श्र', 'k': 'ा', 'K': 'ज्ञ', 'l': 'स', 'L': 'स्', ';': 'य', ':': 'रू', "'": 'श्', '"': 'ष्',
        'z': '्र', 'Z': 'र्', 'x': 'ग', 'X': 'ग्', 'c': 'ब', 'C': 'ब्', 'v': 'अ', 'V': 'ट', 'b': 'इ', 'B': 'ठ', 'n': 'द', 'N': 'छ',
        'm': 'उ', 'M': 'ड', ',': 'ए', '<': 'ढ', '.': 'ण्', '>': 'झ', '/': 'ध्', '?': 'घ्',
    };

    const INSCRIPT = {
        '`': 'ॊ', '~': 'ऒ',
        '!': 'ऍ', '@': 'ॅ', '#': '्र', '$': 'र्', '%': 'ज्ञ', '^': 'त्र', '&': 'क्ष', '*': 'श्र',
        '_': 'ः', '=': 'ृ', '+': 'ऋ',
        'q': 'ौ', 'Q': 'औ', 'w': 'ै', 'W': 'ऐ', 'e': 'ा', 'E': 'आ', 'r': 'ी', 'R': 'ई',
        't': 'ू', 'T': 'ऊ', 'y': 'ब', 'Y': 'भ', 'u': 'ह', 'U': 'ङ', 'i': 'ग', 'I': 'घ',
        'o': 'द', 'O': 'ध', 'p': 'ज', 'P': 'झ', '[': 'ड', '{': 'ढ', ']': '़', '}': 'ञ',
        '\\': 'ॉ', '|': 'ऑ',
        'a': 'ो', 'A': 'ओ', 's': 'े', 'S': 'ए', 'd': '्', 'D': 'अ', 'f': 'ि', 'F': 'इ',
        'g': 'ु', 'G': 'उ', 'h': 'प', 'H': 'फ', 'j': 'र', 'J': 'ऱ', 'k': 'क', 'K': 'ख',
        'l': 'त', 'L': 'थ', ';': 'च', ':': 'छ', "'": 'ट', '"': 'ठ',
        'z': 'ॆ', 'Z': 'ऎ', 'x': 'ं', 'X': 'ँ', 'c': 'म', 'C': 'ण', 'v': 'न', 'V': 'ऩ',
        'b': 'व', 'B': 'ऴ', 'n': 'ल', 'N': 'ळ', 'm': 'स', 'M': 'श', '<': 'ष',
        '>': '।', '/': 'य', '?': 'य़',
    };

    const LAYOUTS = { remington: REMINGTON, inscript: INSCRIPT };
    const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    const output = (layout, key) => (has(LAYOUTS[layout], key) ? LAYOUTS[layout][key] : key);

    // ---- Typing ----

    const C = '[\\u0915-\\u0939\\u0958-\\u095F]़?';
    const PENDING = '◌ि';       // a short i still waiting for its consonant
    const RE = {
        startsWithConsonant: new RegExp(`^${C}`),
        endsWithHalf: new RegExp(`${C}्$`),
        endsWithShortI: new RegExp(`${C}ि$`),
        syllable: new RegExp(`(?:${C}्)*${C}[ा-ौॅ]*[ँंः]*$`),
    };
    // Letters that change when the next sign is typed after them.
    const JOINS = {
        'अा': 'आ', 'आे': 'ओ', 'आै': 'औ', 'आॅ': 'ऑ', 'एे': 'ऐ', 'एॅ': 'ऍ', 'इर्': 'ई', 'उु': 'ऊ', 'उफ': 'ऊ', 'पफ': 'फ',
        'ाे': 'ो', 'ाै': 'ौ', 'ाॅ': 'ॉ', 'ॅं': 'ँ', 'ंॅ': 'ँ', 'ॉं': 'ाँ', 'ऑं': 'आँ', 'ऍं': 'एँ', '।।': '॥',
    };

    /** The text before the cursor after one key press. */
    function press(layout, before, key) {
        const s = output(layout, key);
        if (layout !== 'remington') return before + s;
        if (key === 'f') return before + PENDING;

        if (before.endsWith(PENDING)) {
            const text = before.slice(0, -PENDING.length);
            if (s === 'ा' && RE.endsWithHalf.test(text)) return text.slice(0, -1) + 'ि';
            if (RE.startsWithConsonant.test(s)) return text + s + (s.endsWith('्') ? PENDING : 'ि');
            return before + s;
        }
        if (s === 'ा' && RE.endsWithHalf.test(before)) return before.slice(0, -1);
        const join = before.slice(-1) + s;
        if (has(JOINS, join)) return before.slice(0, -1) + JOINS[join];
        if (key === 'Z') {
            const m = RE.syllable.exec(before);
            return m ? before.slice(0, m.index) + 'र्' + m[0] : before + s;
        }
        // Nukta, rakar and halant belong to the consonant, which the short i has already joined.
        if ('`z'.includes(key) && RE.endsWithShortI.test(before)) return before.slice(0, -1) + s + 'ि';
        if (key === '+' && RE.endsWithShortI.test(before)) return before.slice(0, -1) + s + PENDING;
        return before + s;
    }

    function backspace(before) {
        if (before.endsWith(PENDING)) return before.slice(0, -PENDING.length);
        return Array.from(before).slice(0, -1).join('');
    }

    // ---- Which keys type a text ----

    const isPlain = ch => /^[ -~\n]$/.test(ch);

    function reverse(layout, skip) {
        const map = {};
        for (const [key, text] of Object.entries(LAYOUTS[layout])) if (!skip.includes(key) && !has(map, text)) map[text] = key;
        return map;
    }
    const INSCRIPT_KEYS = reverse('inscript', '');
    const REMINGTON_KEYS = reverse('remington', 'fzZA');
    Object.assign(REMINGTON_KEYS, {
        'आ': 'vk', 'ओ': 'vks', 'औ': 'vkS', 'ऑ': 'vkW', 'ई': 'bZ', 'ऊ': 'mq', 'ऐ': ',s', 'ऍ': ',W',
        'ो': 'ks', 'ौ': 'kS', 'ॉ': 'kW', 'ँ': 'Wa', '॥': '!!',
    });
    // Letters whose key gives the half form: the full letter adds the aa key.
    for (const [text, key] of Object.entries(REMINGTON_KEYS)) {
        const full = text.slice(0, -1);
        if (text.length > 1 && text.endsWith('्') && !has(REMINGTON_KEYS, full)) REMINGTON_KEYS[full] = key + 'k';
    }

    function greedy(map, text) {
        let keys = '';
        for (let i = 0; i < text.length;) {
            let n = Math.min(4, text.length - i);
            while (n > 0 && !has(map, text.substr(i, n))) n--;
            if (n) { keys += map[text.substr(i, n)]; i += n; continue; }
            return null;
        }
        return keys;
    }

    const SYLLABLE = new RegExp(`(र्(?=${C}))?((?:${C}्)*${C}्?)([ा-ौॅ]?)`, 'y');

    function remingtonCluster(cluster) {
        // Rakar has its own key; त्र and श्र are single keys.
        return cluster.split(/(?<![तश])(्र)(?!्)/).map(part => (part === '्र' ? 'z' : greedy(REMINGTON_KEYS, part)))
            .reduce((a, b) => (a === null || b === null ? null : a + b), '');
    }

    /** The keys that type a text, or null when the layout has no key for one of its letters. */
    function keysFor(layout, text) {
        text = text.normalize('NFC');
        let keys = '';
        for (let i = 0; i < text.length;) {
            if (layout === 'remington') {
                SYLLABLE.lastIndex = i;
                const m = SYLLABLE.exec(text);
                if (m) {
                    const cluster = remingtonCluster(m[2]);
                    const matra = m[3] && m[3] !== 'ि' ? greedy(REMINGTON_KEYS, m[3]) : '';
                    if (cluster === null || matra === null) return null;
                    keys += (m[3] === 'ि' ? 'f' : '') + cluster + matra + (m[1] ? 'Z' : '');
                    i += m[0].length;
                    continue;
                }
            }
            const map = layout === 'remington' ? REMINGTON_KEYS : INSCRIPT_KEYS;
            let n = Math.min(3, text.length - i);
            while (n > 0 && !has(map, text.substr(i, n))) n--;
            if (n) { keys += map[text.substr(i, n)]; i += n; continue; }
            // Digits, spaces and marks the layout leaves on their usual keys.
            if (!isPlain(text[i]) || has(LAYOUTS[layout], text[i])) return null;
            keys += text[i++];
        }
        return keys;
    }

    const type = (layout, keys) => Array.from(keys).reduce((text, key) => press(layout, text, key), '');

    /** The next key for a half-typed word, or '' when it is finished or was typed another way. */
    function nextKey(layout, word, typed) {
        const keys = keysFor(layout, word);
        if (!keys) return '';
        let text = '';
        for (const key of keys) {
            if (text === typed) return key;
            text = press(layout, text, key);
        }
        return '';
    }

    // ---- Scoring ----

    // GAIL has one key for the visarga and the colon, and joiners do not show.
    const clean = s => s.normalize('NFC').replace(/[\u200B-\u200D\uFEFF◌]/g, '').replace(/ः/g, ':');
    const words = s => clean(s).split(/\s+/).filter(Boolean);
    const bare = w => w.replace(/[^\p{L}\p{M}\p{N}]/gu, '');

    /**
     * Compares typed text with the passage, word by word.
     * Full mistake: a wrong, missing or extra word. Half mistake: a punctuation mark, a missing or extra
     * space, or two words in the wrong order. Words after the last one typed are not counted.
     * Returns { full, half, correct, typed, ops: [{ kind, want, got }] }.
     */
    function compare(passage, typedText, { timeUp = false } = {}) {
        const ref = words(passage);
        const got = words(typedText);
        const n = got.length;
        // Far more words than were typed can never line up.
        const m = Math.min(ref.length, n * 2 + 20);
        // Flat arrays and prepared words keep a 15 minute test quick to score on a phone.
        const width = m + 1;
        const cost = new Float32Array((n + 1) * width).fill(Infinity);
        const from = new Uint8Array((n + 1) * width);
        const MOVES = [null, [1, 1, 'ok'], [1, 1, 'half'], [1, 1, 'partial'], [1, 1, 'wrong'], [1, 2, 'half'], [2, 1, 'half'], [2, 2, 'half'], [0, 1, 'missing'], [1, 0, 'extra']];
        const gotBare = got.map(bare), refBare = ref.map(bare);
        const gotPairs = got.map((w, i) => w + (got[i + 1] ?? '')), refPairs = ref.map((w, j) => w + (ref[j + 1] ?? ''));
        cost[0] = 0;
        const step = (i, j, add, move) => {
            const to = (i + MOVES[move][0]) * width + j + MOVES[move][1], total = cost[i * width + j] + add;
            if (total < cost[to]) { cost[to] = total; from[to] = move; }
        };
        for (let i = 0; i <= n; i++) {
            for (let j = 0; j <= m; j++) {
                if (i < n && j < m) {
                    if (got[i] === ref[j]) step(i, j, 0, 1);
                    else if (gotBare[i] && gotBare[i] === refBare[j]) step(i, j, 0.5, 2);
                    // The word being typed when the time ended.
                    else if (timeUp && i === n - 1 && ref[j].startsWith(got[i])) step(i, j, 0, 3);
                    else step(i, j, 1, 4);
                    if (j + 1 < m && got[i] === refPairs[j]) step(i, j, 0.5, 5);
                    if (i + 1 < n && gotPairs[i] === ref[j]) step(i, j, 0.5, 6);
                    if (i + 1 < n && j + 1 < m && got[i] === ref[j + 1] && got[i + 1] === ref[j] && got[i] !== got[i + 1]) step(i, j, 0.5, 7);
                }
                if (j < m) step(i, j, 1, 8);
                if (i < n) step(i, j, 1, 9);
            }
        }
        let end = 0;
        for (let j = 0; j <= m; j++) if (cost[n * width + j] <= cost[n * width + end]) end = j;
        const ops = [];
        for (let i = n, j = end; i || j;) {
            const [di, dj, kind] = MOVES[from[i * width + j]];
            i -= di; j -= dj;
            ops.push({ kind, want: ref.slice(j, j + dj).join(' '), got: got.slice(i, i + di).join(' ') });
        }
        ops.reverse();
        const count = (...kinds) => ops.filter(o => kinds.includes(o.kind)).length;
        return { full: count('wrong', 'missing', 'extra'), half: count('half'), correct: count('ok'), typed: n, ops };
    }

    /** Speeds count 5 key presses as one word. Every full mistake takes off a word, every half mistake half. */
    function score(layout, passage, typedText, seconds, options) {
        const result = compare(passage, typedText, options);
        const text = clean(typedText).trim().replace(/\s+/g, ' ');
        // Text typed on the visitor's own keyboard is counted as InScript keys.
        const count = word => (keysFor(layout, word.replace(/:/g, 'ः')) || word).length;
        const keys = text ? text.split(' ').reduce((sum, word) => sum + count(word) + 1, -1) : 0;
        const minutes = Math.max(seconds, 1) / 60;
        const mistakes = result.full + result.half / 2;
        return {
            ...result, keys, mistakes, seconds,
            gross: keys / 5 / minutes,
            net: Math.max(0, (keys / 5 - mistakes) / minutes),
            accuracy: result.typed ? Math.max(0, 100 * (1 - mistakes / result.typed)) : 0,
        };
    }

    const api = { LAYOUTS, PENDING, output, press, backspace, type, keysFor, nextKey, compare, score };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else global.TypingEngine = api;
})(typeof self !== 'undefined' ? self : globalThis);
