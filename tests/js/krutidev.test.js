// node --test tests/js/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.join(__dirname, '..', '..');
const KrutiDev = require(path.join(root, 'src/Bhasini.Web/wwwroot/js/krutidev.js'));
const examples = require(path.join(root, 'tools/Bhasini.SiteGen/krutidev-examples.json'));
const nfc = s => s.normalize('NFC');

test('examples shown on the landing pages convert both ways', () => {
    for (const [legacy, unicode] of [...examples.words, ...examples.letters]) {
        assert.equal(KrutiDev.toUnicode(legacy), nfc(unicode), legacy);
        assert.equal(KrutiDev.fromUnicode(unicode), legacy, unicode);
    }
});

test('Kruti Dev to Unicode: reordering and joining', () => {
    const cases = {
        'fLFkfr': 'स्थिति', 'fL=k;ksa': 'स्त्रियों', 'fp=': 'चित्र', 'fp=k': 'चित्रा', 'f=k': 'त्रि', 'ek=kk': 'मात्रा', 'ek=kkvksa': 'मात्राओं',
        'deZ': 'कर्म', '/keZ': 'धर्म', 'ekxksZa': 'मार्गों', 'ekxkZsa': 'मार्गों', 'iwoZ': 'पूर्व', 'o"kZ': 'वर्ष', 'dk;ks±': 'कार्यों',
        'Çgnh': 'हिंदी', 'bZ': 'ई', 'yM+dk': 'लड़का', 'lM+d': 'सड़क', '[+kcj': 'ख़बर', 'Dyc': 'क्लब', 'D;k': 'क्या', 'eSa': 'मैं',
        'gSa': 'हैं', 'Vªsu': 'ट्रेन', 'M‚DVj': 'डॉक्टर', 'v‚fQl': 'ऑफिस', '—f"k': 'कृषि', '–\';': 'दृश्य', 'ân;': 'हृदय', 'eè;': 'मध्य',
        '#i;s': 'रुपये', ':i': 'रूप', 'J)k': 'श्रद्धा', 'vFkkZr~': 'अर्थात्', 'Hks': 'भे', '/kks': 'धो', 'èkjrh': 'धरती', ',sls': 'ऐसे',
    };
    for (const [legacy, unicode] of Object.entries(cases)) assert.equal(KrutiDev.toUnicode(legacy), nfc(unicode), legacy);
});

test('Kruti Dev to Unicode: punctuation, dashes and visarga', () => {
    assert.equal(KrutiDev.toUnicode('D;k gS\\ gk¡] ;g gSA'), 'क्या है? हाँ, यह है।');
    assert.equal(KrutiDev.toUnicode('uke% jke'), 'नाम: राम');
    assert.equal(KrutiDev.toUnicode('nq%[k vr% çk;% iqu%'), 'दुःख अतः प्रायः पुनः');
    assert.equal(KrutiDev.toUnicode('fnYyh – vkxjk'), 'दिल्ली - आगरा');
    assert.equal(KrutiDev.toUnicode('¼2026½\r\n12-5'), '(2026)\r\n12.5');
});

test('text that is already Unicode is left alone', () => {
    assert.equal(KrutiDev.toUnicode('नमस्ते भारत।'), 'नमस्ते भारत।');
});

test('Unicode survives a round trip', () => {
    const text = `भारत का संविधान, 1950: हम, भारत के लोग, भारत को एक सम्पूर्ण प्रभुत्व-सम्पन्न समाजवादी पंथनिरपेक्ष लोकतंत्रात्मक गणराज्य बनाने के लिए,
तथा उसके समस्त नागरिकों को सामाजिक, आर्थिक और राजनीतिक न्याय; विचार, अभिव्यक्ति, विश्वास, धर्म और उपासना की स्वतंत्रता;
प्रतिष्ठा और अवसर की समता प्राप्त कराने के लिए दृढ़संकल्प होकर अंगीकृत, अधिनियमित और आत्मार्पित करते हैं।
कृपया ड्राइवर, ट्रक, राष्ट्र, पाठ्यक्रम, ड्योढ़ी, चिह्न, ब्राह्मण, ह्रास, हृदय, उज्ज्वल, बुद्धि, विद्या, द्वार, उद्देश्य, पत्ता, अन्न, मिट्टी, चिट्ठी, अड्डा, बुड्ढा।
वर्षों, निर्णय, स्फूर्ति, मूर्च्छा, ईर्ष्या, आशीर्वाद, सर्वेक्षण, ऑनलाइन, कॉलेज, क़ानून, ज़रूरत, फ़ैसला, बाज़ार, ज़्यादा, लफ़्ज़, ऋषि, ज्ञान, ज्ञानेश्वर, क्षेत्र, लक्ष्मी, लक्ष्य, मंत्र्यालय, गाँव, दुःख, क्यों? "हाँ" (२०२६) {क} = १/२`;
    for (const word of text.split(/\s+/)) {
        assert.equal(KrutiDev.toUnicode(KrutiDev.fromUnicode(word)), nfc(word).replace(/^"(.*)"$/, '“$1”'), word);
    }
});

test('every conjunct of two consonants survives, with each sign and with reph', () => {
    const letters = Array.from('कखगघचछजझटठडढणतथदधनपफबभमयरलवशषसह');
    const failures = [];
    for (const a of letters) for (const b of letters) for (const sign of ['', 'ा', 'ि', 'ी', 'ु', 'े', 'ो', 'ों']) for (const reph of ['', 'र्']) {
        const word = nfc(reph + a + '्' + b + sign);
        const back = KrutiDev.toUnicode(KrutiDev.fromUnicode(word));
        if (back !== word) failures.push(`${word}→${KrutiDev.fromUnicode(word)}→${back}`);
    }
    assert.deepEqual(failures.slice(0, 20), [], `${failures.length} failures`);
});

test('unsupported characters are reported', () => {
    assert.deepEqual(KrutiDev.unsupported('भारत 50% ABC, ज़रूर।'), ['%', 'A', 'B', 'C']);
});
