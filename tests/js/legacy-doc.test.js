// node --test tests/js/legacy-doc.test.js
// The Word converter needs a browser's XML and zip support, so the tests run it in headless Chrome or
// Edge (set CHROME to choose one). DOCX_OUT=<folder> also saves the converted files, to open in Word.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const js = path.join(__dirname, '..', '..', 'src/Bhasini.Web/wwwroot/js');
const browser = [
    process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/chromium',
    'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find(p => p && fs.existsSync(p));

function zip(files) {
    const parts = [], directory = [];
    let offset = 0;
    for (const [name, text] of Object.entries(files)) {
        const data = Buffer.from(text), raw = zlib.deflateRawSync(data), common = Buffer.alloc(26);
        common.writeUInt16LE(20, 0);
        common.writeUInt16LE(8, 4);
        common.writeUInt16LE(33, 8);
        common.writeUInt32LE(zlib.crc32(data), 10);
        common.writeUInt32LE(raw.length, 14);
        common.writeUInt32LE(data.length, 18);
        common.writeUInt16LE(name.length, 22);
        const head = Buffer.concat([Buffer.from('PK\x03\x04'), common, Buffer.from(name), raw]);
        const at = Buffer.alloc(4);
        at.writeUInt32LE(offset);
        directory.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00'), common, Buffer.alloc(10), at, Buffer.from(name)]));
        parts.push(head);
        offset += head.length;
    }
    const entries = Buffer.concat(directory), end = Buffer.alloc(22);
    end.write('PK\x05\x06');
    end.writeUInt16LE(directory.length, 8);
    end.writeUInt16LE(directory.length, 10);
    end.writeUInt32LE(entries.length, 12);
    end.writeUInt32LE(offset, 16);
    return Buffer.concat([...parts, entries, end]);
}

const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const run = (text, format = '') => `<w:r>${format && `<w:rPr>${format}</w:rPr>`}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
const font = name => `<w:rFonts w:ascii="${name}" w:hAnsi="${name}"/>`;
const para = (content, style) => `<w:p>${style ? `<w:pPr>${style}</w:pPr>` : ''}${content}</w:p>`;
const KRUTI = font('Kruti Dev 010');

function docx(paragraphs, styles = '') {
    const type = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
    const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
    return zip({
        '[Content_Types].xml': `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="${type}document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${type}styles+xml"/><Override PartName="/word/numbering.xml" ContentType="${type}numbering+xml"/></Types>`,
        '_rels/.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}officeDocument" Target="word/document.xml"/></Relationships>`,
        'word/_rels/document.xml.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}styles" Target="styles.xml"/><Relationship Id="rId2" Type="${rel}numbering" Target="numbering.xml"/></Relationships>`,
        'word/document.xml': `${XML}<w:document ${NS}><w:body>${paragraphs.join('')}</w:body></w:document>`,
        'word/styles.xml': `${XML}<w:styles ${NS}><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr>${font('Calibri')}<w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:style>${styles}</w:styles>`,
        'word/numbering.xml': `${XML}<w:numbering ${NS}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="¼%1½"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr><w:rPr>${KRUTI}</w:rPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`,
    });
}

const HINDI_STYLE = `<w:style w:type="paragraph" w:styleId="Hindi"><w:name w:val="Hindi"/><w:basedOn w:val="Normal"/><w:rPr>${KRUTI}<w:b/><w:sz w:val="32"/></w:rPr></w:style>`;
const files = {
    legacy: [docx([
        para(run('fgUnh', KRUTI) + run(' means Hindi.')),
        para(run('Hkkjr ljdkj'), '<w:pStyle w:val="Hindi"/>'),
        // Word splits words anywhere: after an edit, at a spelling mark, or where formatting changes.
        para(run('jk"Vª', KRUTI) + '<w:proofErr w:type="spellStart"/>' + run('h; vkf', KRUTI) + run('FkZd uhfr', `${KRUTI}<w:color w:val="FF0000"/>`)),
        para(run('uke ', KRUTI) + run('jke', `${KRUTI}<w:b/>`) + run(' gSA', KRUTI)),
        para(`<w:r><w:rPr>${KRUTI}</w:rPr><w:t>in` + '</w:t><w:tab/><w:t>osru</w:t><w:br/><w:t>dqy</w:t></w:r>'),
        para(`<w:r><w:rPr>${KRUTI}</w:rPr><w:sym w:font="Kruti Dev 010" w:char="F0E7"/></w:r>` + run('dkj', KRUTI)),
        para(run('fu;e', KRUTI), '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>'),
        `<w:tbl><w:tblPr/><w:tblGrid><w:gridCol w:w="3000"/></w:tblGrid><w:tr><w:tc><w:tcPr/>${para(run('dqy ;ksx', KRUTI))}</w:tc></w:tr></w:tbl>`,
        para(`<w:ins w:id="1" w:author="a">${run('u;k', KRUTI)}</w:ins><w:del w:id="2" w:author="a"><w:r><w:rPr>${KRUTI}</w:rPr><w:delText>iqjkuk</w:delText></w:r></w:del>`),
    ], HINDI_STYLE), true],
    unicode: [docx([
        para(run('नियम 5 (Rule) के तहत, राष्ट्रीय नीति।', '<w:b w:val="0"/><w:bCs/><w:szCs w:val="28"/><w:cs/>')),
        para(run('प्रधान') + '<w:proofErr w:type="spellEnd"/>' + run('मंत्री')),
        para(run('Only English')),
    ]), false],
    nothing: [docx([para(run('fgUnh'))]), true],
    // Words split between runs, and English in another font.
    bamini: [docx([para(run('jk', font('Bamini')) + run('po; ng', `${font('Bamini')}<w:b/>`) + run('hpa', font('Bamini')) + run(' Tamil'))]), true, 'bamini'],
    nudi: [docx([para(run('PÀ£Á', font('Nudi 01 e')) + run('ðlPÀ', `${font('Nudi 01 e')}<w:b/>`) + run(' state'))]), true, 'nudi'],
    bijoy: [docx([para(run('evsjv‡', font('SutonnyMJ')) + run('`k', `${font('SutonnyMJ')}<w:b/>`) + run(' country'))]), true, 'bijoy'],
    preeti: [docx([para(run('sfof', font('Preeti')) + run('{no', `${font('Preeti')}<w:b/>`) + run(' office'))]), true, 'preeti'],
    toBamini: [docx([para(run('பெரிய, நாடு (big)'))]), false, 'bamini'],
    toNudi: [docx([para(run('ಕರ್ನಾಟಕ (state)'))]), false, 'nudi'],
    toBijoy: [docx([para(run('বাংলাদেশ। (country)'))]), false, 'bijoy'],
    toPreeti: [docx([para(run('कार्यालय (office)'))]), false, 'preeti'],
    notWord: [Buffer.from('not a zip file, but long enough to look for one'), true],
};

const results = browser ? runInBrowser() : {};

function runInBrowser() {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bhasini-docx-'));
    try {
        const inputs = Object.fromEntries(Object.entries(files).map(([k, [data, toUnicode, font = 'kruti-dev']]) => [k, [data.toString('base64'), toUnicode, font]]));
        const page = path.join(folder, 'test.html');
        fs.writeFileSync(page, `<!DOCTYPE html><meta charset="utf-8">${['krutidev.js', 'nudi-converter.js', 'nudi-maps.js', 'legacy-fonts.js'].map(f => `<script>${fs.readFileSync(path.join(js, f), 'utf8')}</script>`).join('')}<script>${fs.readFileSync(path.join(js, 'legacy-doc.js'), 'utf8')}</script><pre></pre><script>
            (async () => {
                const out = {};
                for (const [name, [data, toUnicode, font]] of Object.entries(${JSON.stringify(inputs)})) {
                    try {
                        const { blob, count } = await LegacyDoc.convertDocx(Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer, toUnicode, LegacyFonts[font]);
                        const bytes = blob ? new Uint8Array(await blob.arrayBuffer()) : [];
                        out[name] = { count, file: btoa(Array.from(bytes, b => String.fromCharCode(b)).join('')) };
                    } catch (e) { out[name] = { error: e.message }; }
                }
                document.querySelector('pre').textContent = 'RESULT' + btoa(unescape(encodeURIComponent(JSON.stringify(out)))) + 'END';
            })();
        </script>`);
        const dom = execFileSync(browser, ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', `--user-data-dir=${path.join(folder, 'profile')}`,
            '--virtual-time-budget=200000', '--dump-dom', pathToFileURL(page).href], { encoding: 'utf8', timeout: 60000, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
        const match = /RESULT([A-Za-z0-9+/=]+)END/.exec(dom);
        assert.ok(match, 'the browser page did not finish');
        return JSON.parse(Buffer.from(match[1], 'base64').toString());
    } finally {
        fs.rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }
}

// Reads back a part of a converted file.
function part(name, file) {
    const data = Buffer.from(results[name].file, 'base64');
    let at = data.readUInt32LE(data.length - 6);
    for (let n = data.readUInt16LE(data.length - 12); n > 0; n--) {
        const length = data.readUInt16LE(at + 28), local = data.readUInt32LE(at + 42);
        if (data.toString('utf8', at + 46, at + 46 + length) === file) {
            const start = local + 30 + data.readUInt16LE(local + 26) + data.readUInt16LE(local + 28);
            const text = zlib.inflateRawSync(data.subarray(start, start + data.readUInt32LE(at + 20)));
            assert.equal(zlib.crc32(text), data.readUInt32LE(at + 16), 'checksum');
            return text.toString();
        }
        at += 46 + length + data.readUInt16LE(at + 30) + data.readUInt16LE(at + 32);
    }
    throw new Error(`${file} is missing`);
}
const paragraphs = name => part(name, 'word/document.xml').match(/<w:p>.*?<\/w:p>/gs);
const textOf = xml => [...xml.matchAll(/<w:(?:t|delText)\b[^>]*>([^<]*)</g)].map(m => m[1]).join('').normalize('NFD');
const nfd = s => s.normalize('NFD');

test('Word files', { skip: browser ? false : 'no Chrome or Edge found' }, async t => {
    if (process.env.DOCX_OUT) {
        for (const [name, r] of Object.entries(results)) if (r.file) fs.writeFileSync(path.join(process.env.DOCX_OUT, `${name}.docx`), Buffer.from(r.file, 'base64'));
    }

    await t.test('Kruti Dev text converts; other fonts stay', () => {
        assert.deepEqual(paragraphs('legacy').map(textOf), [
            'हिन्दी means Hindi.', 'भारत सरकार', 'राष्ट्रीय आर्थिक नीति', 'नाम राम है।', 'पदवेतनकुल', 'प्रकार', 'नियम', 'कुल योग', 'नयापुराना',
        ].map(nfd));
    });

    await t.test('Other old fonts convert both ways', () => {
        const text = name => textOf(paragraphs(name)[0]);
        assert.equal(text('bamini'), nfd('தமிழ் பெரிய Tamil'));
        assert.equal(text('nudi'), nfd('ಕರ್ನಾಟಕ state'));
        assert.equal(text('bijoy'), nfd('বাংলাদেশ country'));
        assert.equal(text('preeti'), nfd('कार्यालय office'));
        for (const [name, old, rest] of [['toBamini', 'nghpa> ehL', ' (big)'], ['toNudi', 'PÀ£ÁðlPÀ', ' (state)'], ['toBijoy', 'evsjv‡`k|', ' (country)'], ['toPreeti', 'sfof{no', ' (office)']]) {
            assert.equal(text(name).replace(/&gt;/g, '>'), nfd(old + rest));
            assert.match(paragraphs(name)[0], /w:ascii="(Bamini|Nudi 01 e|SutonnyMJ|Preeti)"/);
        }
        for (const name of ['bamini', 'nudi', 'bijoy', 'preeti']) assert.doesNotMatch(part(name, 'word/document.xml'), /Bamini|Nudi 01|SutonnyMJ|Preeti/);
    });

    await t.test('formatting is kept', () => {
        const p = paragraphs('legacy');
        assert.match(p[0], /<w:r><w:t[^>]*> means Hindi\.<\/w:t><\/w:r>/);
        assert.match(p[1], /<w:bCs w:val="1"\/>.*<w:szCs w:val="32"\/>/, 'bold and size from the style move to the Hindi side');
        assert.match(p[2], /<w:color w:val="FF0000"\/><\/w:rPr><w:t[^>]*> ?नीति/);
        assert.equal(p[3].match(/<w:bCs/g).length, 1, 'only one word is bold');
        assert.match(p[4], /<w:tab\/>.*<w:br\/>/);
        assert.match(p[8], /<w:delText[^>]*>पुराना/);
    });

    await t.test('no Kruti Dev font is left, and list numbers convert', () => {
        for (const file of ['word/document.xml', 'word/styles.xml', 'word/numbering.xml']) assert.doesNotMatch(part('legacy', file), /Kruti/);
        assert.match(part('legacy', 'word/numbering.xml'), /w:lvlText w:val="\(%1\)"/);
    });

    await t.test('Unicode converts to Kruti Dev and English stays', () => {
        const p = paragraphs('unicode');
        const pieces = [...p[0].matchAll(/<w:r>(.*?)<\/w:r>/g)].map(m => [/Kruti Dev 010/.test(m[1]), textOf(m[1])]);
        assert.deepEqual(pieces, [[true, 'fu;e'], [false, ' 5 (Rule) '], [true, 'ds rgr] jk"Vªh; uhfrA']]);
        assert.match(p[0], /<w:b w:val="1"\/>.*<w:sz w:val="28"\/>/);
        assert.doesNotMatch(p[0].split('</w:r>')[0], /<w:cs\/>/);
        assert.equal(textOf(p[1]), nfd('ç/kkuea=h'));
        assert.equal(textOf(p[2]), 'Only English');
    });

    await t.test('files with nothing to convert, and other files', () => {
        assert.equal(results.nothing.count, 0);
        assert.match(results.notWord.error, /not a \.docx/);
    });
});
