// node --test tests/js/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..', '..');
const T = require(path.join(root, 'src/Bhasini.Web/wwwroot/js/typing-engine.js'));
const examples = require(path.join(root, 'tools/Bhasini.SiteGen/typing-examples.json'));
const nfc = s => s.normalize('NFC');

test('InScript has the same keys as the typing editor', () => {
    const source = fs.readFileSync(path.join(root, 'src/Bhasini.Core/Input/InscriptLayout.cs'), 'utf8');
    const keys = {};
    for (const m of source.matchAll(/\['(\\?.)'\] = "([^"]+)"/g)) keys[m[1].slice(-1)] = m[2];
    assert.ok(Object.keys(keys).length > 60);
    assert.deepEqual(T.LAYOUTS.inscript, keys);
});

test('every passage and example can be typed on both layouts', () => {
    for (const layout of ['remington', 'inscript']) {
        for (const text of [...examples.passages.map(p => p.text), ...examples.words]) {
            for (const word of text.split(' ')) {
                const keys = T.keysFor(layout, word);
                assert.ok(keys, `${layout}: no keys for ${word}`);
                assert.equal(nfc(T.type(layout, keys)), nfc(word), `${layout}: ${keys}`);
            }
        }
    }
});

test('Remington GAIL: rules in the Indic Input 3 guide', () => {
    const cases = {
        // short i before the consonant or conjunct
        'fd': 'कि', 'fEd': 'म्कि', 'fU(': 'न्त्रि', 'f[k': 'खि', 'fdz': 'क्रि', 'fM`': 'ड़ि', 'fg+U': 'ह्न्◌ि',
        // reph after it, before or after the vowel sign
        'dZ': 'र्क', 'ddZ': 'कर्क', '/keZ': 'धर्म', 'dk;Z': 'कार्य', 'vkfFkZd': 'आर्थिक', 'ekxksZa': 'मार्गों', 'ekxZksa': 'मार्गों',
        // built letters
        'vk': 'आ', 'vks': 'ओ', 'vkS': 'औ', 'vkW': 'ऑ', ',W': 'ऍ', ',s': 'ऐ', 'mQ': 'ऊ', 'mq': 'ऊ', 'iQ': 'फ', 'bZ': 'ई',
        'lks': 'सो', 'lkS': 'सौ', 'lkW': 'सॉ', 'dWa': 'कँ', 'gkWa': 'हाँ', 'vkWa': 'आँ', ',Wa': 'एँ', 'rjQ': 'तरफ', '!!': '॥',
        '{ks(': 'क्षेत्र', 'jk"Vzh;': 'राष्ट्रीय',
    };
    for (const [keys, text] of Object.entries(cases)) assert.equal(T.type('remington', keys), nfc(text), keys);
});

test('backspace removes a waiting short i in one go', () => {
    assert.equal(T.backspace(T.type('remington', 'df')), 'क');
    assert.equal(T.backspace('कि'), 'क');
});

test('next key', () => {
    assert.equal(T.nextKey('remington', 'कि', ''), 'f');
    assert.equal(T.nextKey('remington', 'कि', T.PENDING), 'd');
    assert.equal(T.nextKey('remington', 'कि', 'कि'), '');
    assert.equal(T.nextKey('inscript', 'कि', 'क'), 'f');
    assert.equal(T.nextKey('inscript', 'कि', 'ख'), '');
});

const P = 'राम घर जाता है, सीता खाना बनाती है। मोहन बाजार से फल लाता है।';
const marks = (typed, options) => { const r = T.compare(P, typed, options); return [r.full, r.half]; };

test('mistakes', () => {
    assert.deepEqual(marks(P), [0, 0]);
    assert.deepEqual(marks(''), [0, 0]);
    assert.deepEqual(marks('राम घर जाता है, सीता'), [0, 0], 'stopping early is no mistake');
    assert.deepEqual(marks('राम गर जाता है, सीता'), [1, 0], 'wrong word');
    assert.deepEqual(marks('राम जाता है, सीता खाना'), [1, 0], 'missing word');
    assert.deepEqual(marks('राम घर घर जाता है, सीता'), [1, 0], 'extra word');
    assert.deepEqual(marks('राम घर जाता है सीता खाना'), [0, 1], 'punctuation');
    assert.deepEqual(marks('रामघर जाता है, सीता खाना'), [0, 1], 'joined words');
    assert.deepEqual(marks('राम घर जा ता है, सीता खाना'), [0, 1], 'split word');
    assert.deepEqual(marks('घर राम जाता है, सीता खाना'), [0, 1], 'swapped words');
    assert.deepEqual(marks('राम घर जाता है, सी', { timeUp: true }), [0, 0], 'unfinished last word');
    assert.deepEqual(marks('राम घर जाता है, सी'), [1, 0]);
});

test('speed', () => {
    const text = examples.passages[0].text;
    const keys = text.split(' ').map(w => T.keysFor('inscript', w)).join(' ').length;
    const r = T.score('inscript', text, text, 120);
    assert.equal(r.keys, keys);
    assert.equal(r.gross, keys / 10);
    assert.equal(r.net, r.gross);
    assert.equal(r.accuracy, 100);
    const wrong = T.score('inscript', text, text.replace('ज्ञान', 'गान'), 60);
    assert.equal(wrong.full, 1);
    assert.ok(Math.abs(wrong.gross - wrong.net - 1) < 1e-9);
    assert.equal(T.score('inscript', text, '', 60).net, 0);
});

test('a 15 minute test is scored quickly', () => {
    const text = examples.passages.map(p => p.text).join(' ').repeat(2);
    const start = Date.now();
    assert.equal(T.score('remington', text, text, 900).full, 0);
    assert.ok(Date.now() - start < 2000);
});
