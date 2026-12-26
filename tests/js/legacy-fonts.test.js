// node --test tests/js/legacy-fonts.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const js = '../../src/Bhasini.Web/wwwroot/js/';
globalThis.KrutiDev = require(js + 'krutidev.js');
globalThis.NudiConverter = require(js + 'nudi-converter.js');
globalThis.NudiMaps = require(js + 'nudi-maps.js');
const fonts = require(js + 'legacy-fonts.js');
const examples = require('../../tools/Bhasini.SiteGen/legacy-font-examples.json');

const nfc = s => s.normalize('NFC');

// Old text and its Unicode. Each pair must convert both ways.
const PAIRS = {
    bamini: [
        ['jkpo; ehL', 'தமிழ் நாடு'], ['nghpa', 'பெரிய'], ['xsp', 'ஒளி'], ['xsitahH', 'ஔவையார்'], ['Nfhtpy;', 'கோவில்'],
        ['ntspaPL', 'வெளியீடு'], ['nfsutk;', 'கௌரவம்'], ['nkshpa', 'மௌரிய'], ['E}y;', 'நூல்'], ['G+', 'பூ'], ['fhhp', 'காரி'],
        ['gf;\\p', 'பக்ஷி'], ['tp\\{', 'விஷு'], ['=', 'ஸ்ரீ'], ['b> B', 'டி, டீ'],
    ],
    nudi: [['PÀ£ÁðlPÀ ¸ÀPÁðgÀ', 'ಕರ್ನಾಟಕ ಸರ್ಕಾರ'], ['PÉÃëvÀæ', 'ಕ್ಷೇತ್ರ'], ['¹ÃÛæ', 'ಸ್ತ್ರೀ']],
    bijoy: [
        ['evsjv‡`k', 'বাংলাদেশ'], ['Avgvi †mvbvi evsjv', 'আমার সোনার বাংলা'], ['cÖavbgš¿x', 'প্রধানমন্ত্রী'], ['wek¦we`¨vjq', 'বিশ্ববিদ্যালয়'],
        ['ivóª', 'রাষ্ট্র'], ['gyw³hy×', 'মুক্তিযুদ্ধ'], ['Kvh©vjq', 'কার্যালয়'], ['w¯’wZ', 'স্থিতি'], ['i¨ve', 'র\u200D্যাব'], ['`ªæZ', 'দ্রুত'],
        ['cuvP', 'পাঁচ'], ['AvuKv', 'আঁকা'], ['Avjøvn', 'আল্লাহ'], ['wKš‘', 'কিন্তু'], ['¯œvb', 'স্নান'], ['weÁvb', 'বিজ্ঞান'], ['†`Šo', 'দৌড়'],
    ],
    preeti: [
        ['g]kfn', 'नेपाल'], ['sfof{no', 'कार्यालय'], ['k|wfgdGqL', 'प्रधानमन्त्री'], ['ljZjljBfno', 'विश्वविद्यालय'], ['sf7df8f}+', 'काठमाडौं'],
        ['kmnkm"n', 'फलफूल'], ['emf]nf', 'झोला'], ['qmflGt', 'क्रान्ति'], ['>Ldfg\\', 'श्रीमान्'], ['ldltM @)&*.)!.!%', 'मिति: २०७८।०१।१५'],
        ['k|foM', 'प्रायः'], ['pmhf{ O{Zj/', 'ऊर्जा ईश्वर'], ['b\'Mv', 'दुःख'], ['lIflthsf]', 'क्षितिजको'],
    ],
};

for (const [key, pairs] of Object.entries(PAIRS)) {
    test(`${fonts[key].name}: words convert both ways`, () => {
        for (const [old, unicode] of pairs) {
            assert.equal(fonts[key].toUnicode(old), nfc(unicode), old);
            assert.equal(fonts[key].fromUnicode(unicode), old, unicode);
        }
    });

    test(`${fonts[key].name}: page examples are what the converter gives`, () => {
        for (const [old, unicode] of [...examples[key].words, ...examples[key].letters]) {
            assert.equal(fonts[key].fromUnicode(unicode), old, unicode);
            assert.equal(fonts[key].toUnicode(old), nfc(unicode), old);
        }
    });

    test(`${fonts[key].name}: empty text, line breaks and numbers`, () => {
        assert.equal(fonts[key].toUnicode(''), '');
        assert.equal(fonts[key].fromUnicode(''), '');
        assert.equal(fonts[key].toUnicode('\n\t \n'), '\n\t \n');
    });
}

test('other spellings that people type', () => {
    assert.equal(fonts.bamini.toUnicode('Jhuk; J}uk;'), 'தூரம் தூரம்');
    assert.equal(fonts.bamini.toUnicode('chpik cupik'), 'உரிமை உரிமை');
    assert.equal(fonts.bijoy.toUnicode('ag© Kg©KZ©v'), 'ধর্ম কর্মকর্তা');
    assert.equal(fonts.bijoy.toUnicode('ZviæY¨'), nfc('তারুণ্য'));
    assert.equal(fonts.preeti.toUnicode('´f]nf'), 'झोला');
});

test('pasted Nudi text keeps English words', () => {
    assert.equal(fonts.nudi.pastedToUnicode('PÀ£ÀßqÀ software'), 'ಕನ್ನಡ software');
});

test('characters that the old font cannot show are listed', () => {
    assert.deepEqual(fonts.bamini.unsupported('தமிழ், A ௧ 12?'), ['A', '௧']);
    assert.deepEqual(fonts.bijoy.unsupported('বাংলা। A ৳ 12?'), ['A', '৳']);
    assert.deepEqual(fonts.preeti.unsupported('नेपाली। A ळ 12?'), ['A', 'ळ']);
    assert.deepEqual(fonts.nudi.unsupported('ಕನ್ನಡ A 12?'), ['A']);
});

test('font names', () => {
    const cases = {
        'kruti-dev': [['Kruti Dev 010', 'DevLys 010'], ['Kruti Dev Unicode', 'Mangal']],
        bamini: [['Bamini', 'Baamini', 'bamini'], ['Latha', 'Nirmala UI']],
        nudi: [['Nudi 01 e', 'Nudi 05 k', 'BRH Kannada'], ['NudiParijatha', 'Nudi Parijatha', 'BRH Devanagari', 'SmartNudi 1', 'Tunga']],
        bijoy: [['SutonnyMJ', 'KarnaphuliMJ', 'SutonnyMJ Bold'], ['SutonnyOMJ', 'Nikosh', 'Vrinda']],
        preeti: [['Preeti', 'preeti'], ['Kantipur', 'Kalimati', 'Preeti Unicode']],
    };
    for (const [key, [old, other]] of Object.entries(cases)) {
        for (const name of old) assert.equal(fonts[key].isFont(name), true, name);
        for (const name of other) assert.equal(fonts[key].isFont(name), false, name);
    }
});
