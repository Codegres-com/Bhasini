/*
 * Converts Word documents (.docx) between an old font (js/legacy-fonts.js) and Unicode in the browser, keeping formatting.
 *
 *   LegacyDoc.convertDocx(arrayBuffer, toUnicode, LegacyFonts.bamini) -> Promise<{ blob, count }>
 *
 * - To Unicode: only text shown in the old font changes, so English in other fonts is untouched.
 * - From Unicode: only the language's own letters change, and they get the old font.
 * `count` is the number of passages converted; 0 means the document had nothing to convert.
 * Grew out of js/nudiDocConverter.js in Kannada Nudi Editor.
 */
(function (global) {
    'use strict';

    const UNICODE_FONT = 'Nirmala UI';
    // The entry of js/legacy-fonts.js in use. Set by convertDocx.
    let legacy = null;
    const isLegacyFont = font => !!font && legacy.isFont(font);

    const MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const XML_NS = 'http://www.w3.org/XML/1998/namespace';
    const PARTS = /^word\/(document|footnotes|endnotes|comments|header|footer)\d*\.xml$/i;

    // ---- Zip, with the browser's own deflate ----

    const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
        for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1;
        return n >>> 0;
    });

    function crc32(bytes) {
        let c = 0xFFFFFFFF;
        for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
        return (c ^ 0xFFFFFFFF) >>> 0;
    }

    async function pipe(bytes, stream) {
        return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
    }

    class Zip {
        constructor(buffer) {
            const bytes = new Uint8Array(buffer), view = new DataView(buffer);
            let end = bytes.length - 22;
            while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
            if (end < 0) throw new Error('This is not a .docx file. An old .doc file, or one with a password, must first be saved in Word as a normal .docx.');
            this.entries = new Map();
            let at = view.getUint32(end + 16, true);
            for (let n = view.getUint16(end + 10, true); n > 0; n--) {
                if (view.getUint32(at, true) !== 0x02014b50) throw new Error('This Word file is damaged.');
                const nameLength = view.getUint16(at + 28, true);
                const local = view.getUint32(at + 42, true);
                const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
                this.entries.set(new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength)), {
                    method: view.getUint16(at + 10, true), time: view.getUint16(at + 12, true), date: view.getUint16(at + 14, true),
                    crc: view.getUint32(at + 16, true), size: view.getUint32(at + 24, true),
                    raw: bytes.subarray(start, start + view.getUint32(at + 20, true)),
                });
                at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
            }
        }

        async text(name) {
            const e = this.entries.get(name);
            if (!e) return null;
            if (e.method !== 0 && e.method !== 8) throw new Error('This Word file uses a compression this page cannot read.');
            return new TextDecoder().decode(e.method === 0 ? e.raw : await pipe(e.raw, new DecompressionStream('deflate-raw')));
        }

        async setText(name, text) {
            const bytes = new TextEncoder().encode(text);
            Object.assign(this.entries.get(name), {
                method: 8, crc: crc32(bytes), size: bytes.length, raw: await pipe(bytes, new CompressionStream('deflate-raw')),
            });
        }

        blob() {
            const files = [], directory = [];
            let offset = 0, directorySize = 0;
            for (const [entryName, e] of this.entries) {
                const name = new TextEncoder().encode(entryName);
                // The fields shared by the local header (at 4) and the directory entry (at 6).
                const common = (view, at) => {
                    view.setUint16(at, 20, true);
                    view.setUint16(at + 2, 0x0800, true);
                    view.setUint16(at + 4, e.method, true);
                    view.setUint16(at + 6, e.time, true);
                    view.setUint16(at + 8, e.date, true);
                    view.setUint32(at + 10, e.crc, true);
                    view.setUint32(at + 14, e.raw.length, true);
                    view.setUint32(at + 18, e.size, true);
                    view.setUint16(at + 22, name.length, true);
                };
                const head = new DataView(new ArrayBuffer(30));
                head.setUint32(0, 0x04034b50, true);
                common(head, 4);
                files.push(head, name, e.raw);
                const entry = new DataView(new ArrayBuffer(46));
                entry.setUint32(0, 0x02014b50, true);
                entry.setUint16(4, 20, true);
                common(entry, 6);
                entry.setUint32(42, offset, true);
                directory.push(entry, name);
                offset += 30 + name.length + e.raw.length;
                directorySize += 46 + name.length;
            }
            const end = new DataView(new ArrayBuffer(22));
            end.setUint32(0, 0x06054b50, true);
            end.setUint16(8, this.entries.size, true);
            end.setUint16(10, this.entries.size, true);
            end.setUint32(12, directorySize, true);
            end.setUint32(16, offset, true);
            return new Blob([...files, ...directory, end], { type: MIME });
        }
    }

    // ---- XML ----

    function parseXml(text) {
        const doc = new DOMParser().parseFromString(text, 'application/xml');
        if (doc.getElementsByTagName('parsererror').length) throw new Error('This Word file is damaged.');
        return doc;
    }

    function serialize(doc) {
        const s = new XMLSerializer().serializeToString(doc);
        return s.startsWith('<?xml') ? s : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n' + s;
    }

    const all = (node, name) => Array.from(node.getElementsByTagNameNS(W, name));
    const isW = (el, name) => el.namespaceURI === W && el.localName === name;
    const kid = (el, name) => (el ? Array.from(el.children).find(c => isW(c, name)) || null : null);
    const attr = (el, name) => (el ? el.getAttributeNS(W, name) || null : null);
    const make = (doc, name) => doc.createElementNS(W, 'w:' + name);

    // Text inside a tracked deletion is w:delText; it is converted too, so rejecting the change works.
    const texts = r => Array.from(r.children).filter(c => isW(c, 't') || isW(c, 'delText'));
    const runText = r => texts(r).map(t => t.textContent).join('');
    const isPlain = r => Array.from(r.children).every(c => isW(c, 'rPr') || isW(c, 't') || isW(c, 'delText'));

    function setText(t, text) {
        t.textContent = text;
        t.setAttributeNS(XML_NS, 'xml:space', 'preserve');
    }

    function paragraphOf(node) {
        for (let n = node.parentElement; n; n = n.parentElement) if (isW(n, 'p')) return n;
        return null;
    }

    // Runs of this paragraph, not of paragraphs in text boxes inside it.
    const runsOf = p => all(p, 'r').filter(r => paragraphOf(r) === p);

    // ---- Run formatting ----

    // Word needs the children of rPr in this order.
    const ORDER = ['rStyle', 'rFonts', 'b', 'bCs', 'i', 'iCs', 'caps', 'smallCaps', 'strike', 'dstrike', 'outline', 'shadow', 'emboss',
        'imprint', 'noProof', 'snapToGrid', 'vanish', 'webHidden', 'color', 'spacing', 'w', 'kern', 'position', 'sz', 'szCs', 'highlight', 'u',
        'effect', 'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang', 'eastAsianLayout', 'specVanish', 'oMath'];

    function put(rPr, name) {
        let el = kid(rPr, name);
        if (!el) {
            el = make(rPr.ownerDocument, name);
            const next = Array.from(rPr.children).find(c => ORDER.indexOf(c.localName) > ORDER.indexOf(name));
            rPr.insertBefore(el, next || null);
        }
        return el;
    }

    function ensureRPr(r) {
        let rPr = kid(r, 'rPr');
        if (!rPr) rPr = r.insertBefore(make(r.ownerDocument, 'rPr'), r.firstChild);
        return rPr;
    }

    function setFonts(rFonts, font) {
        for (const a of Array.from(rFonts.attributes)) if (/Theme$|^hint$/i.test(a.localName)) rFonts.removeAttributeNode(a);
        for (const a of ['ascii', 'hAnsi', 'eastAsia', 'cs']) rFonts.setAttributeNS(W, 'w:' + a, font);
    }

    /** Looks up formatting the way Word does: the run, its character style, the paragraph style, the defaults. */
    class Styles {
        constructor(stylesXml, themeXml) {
            this.doc = stylesXml ? parseXml(stylesXml) : null;
            this.byId = new Map();
            this.theme = {};
            for (const kind of ['major', 'minor']) {
                const m = new RegExp(`<a:${kind}Font>\\s*<a:latin typeface="([^"]*)"`).exec(themeXml || '');
                this.theme[kind] = m ? m[1] : '';
            }
            if (!this.doc) return;
            this.defaults = kid(kid(all(this.doc, 'docDefaults')[0], 'rPrDefault'), 'rPr');
            for (const s of all(this.doc, 'style')) {
                const id = attr(s, 'styleId');
                this.byId.set(id, { rPr: kid(s, 'rPr'), basedOn: attr(kid(s, 'basedOn'), 'val') });
                if (attr(s, 'type') === 'paragraph' && /^(1|true|on)$/.test(attr(s, 'default') || '')) this.normal = id;
            }
        }

        *chain(rPr, paragraphStyle) {
            if (rPr) yield rPr;
            for (let id of [attr(kid(rPr, 'rStyle'), 'val'), paragraphStyle || this.normal]) {
                const seen = new Set();
                while (id && !seen.has(id) && this.byId.has(id)) {
                    seen.add(id);
                    const style = this.byId.get(id);
                    if (style.rPr) yield style.rPr;
                    id = style.basedOn;
                }
            }
            if (this.defaults) yield this.defaults;
        }

        font(rPr, paragraphStyle) {
            for (const x of this.chain(rPr, paragraphStyle)) {
                const f = kid(x, 'rFonts');
                const theme = attr(f, 'asciiTheme');
                if (theme) return this.theme[/^major/.test(theme) ? 'major' : 'minor'];
                const font = attr(f, 'ascii') || attr(f, 'hAnsi');
                if (font) return font;
            }
            return '';
        }

        value(rPr, paragraphStyle, name) {
            for (const x of this.chain(rPr, paragraphStyle)) {
                const el = kid(x, name);
                if (el) return (attr(el, 'val') || '1').replace(/^(true|on)$/, '1').replace(/^(false|off)$/, '0');
            }
            return name.startsWith('sz') ? '20' : '0';
        }

        // Word keeps separate bold, italic and size for Hindi (complex script) and for the Latin
        // characters that old fonts are made of. The text changes sides, so its formatting must too.
        switchScript(rPr, paragraphStyle, toUnicode) {
            for (const [latin, complex] of [['b', 'bCs'], ['i', 'iCs'], ['sz', 'szCs']]) {
                const [from, to] = toUnicode ? [latin, complex] : [complex, latin];
                const value = this.value(rPr, paragraphStyle, from);
                if (value !== this.value(rPr, paragraphStyle, to)) put(rPr, to).setAttributeNS(W, 'w:val', value);
            }
            if (!toUnicode) for (const name of ['cs', 'rtl']) kid(rPr, name)?.remove();
        }
    }

    const paragraphStyle = p => attr(kid(kid(p, 'pPr'), 'pStyle'), 'val');

    /** Drops spelling and page-break hints and joins runs with the same formatting, so words are whole. */
    function tidy(p) {
        for (const name of ['proofErr', 'lastRenderedPageBreak']) all(p, name).forEach(e => e.remove());
        const key = r => { const rPr = kid(r, 'rPr'); return rPr ? new XMLSerializer().serializeToString(rPr) : ''; };
        for (const r of runsOf(p)) {
            const previous = r.previousElementSibling;
            if (!previous || !isW(previous, 'r') || !isPlain(r) || !isPlain(previous)) continue;
            const a = texts(previous), b = texts(r);
            if (!a.length || !b.length || a[0].localName !== b[0].localName || key(previous) !== key(r)) continue;
            const joined = runText(previous) + runText(r);
            a.slice(1).forEach(t => t.remove());
            setText(a[0], joined);
            r.remove();
        }
    }

    // ---- Old font -> Unicode ----

    const ansi = code => new TextDecoder('windows-1252').decode(Uint8Array.of(code & 0xFF));
    // Word can store characters of an old font at U+F020 to U+F0FF.
    const legacyText = s => s.replace(/[\uF020-\uF0FF]/g, ch => ansi(ch.charCodeAt(0)));
    const convert = s => legacy.toUnicode(legacyText(s));

    // Insert > Symbol writes w:sym instead of text.
    function symbolsToText(root) {
        for (const sym of all(root, 'sym')) {
            if (!isLegacyFont(attr(sym, 'font'))) continue;
            const t = make(root.ownerDocument || root, 't');
            setText(t, ansi(parseInt(attr(sym, 'char'), 16)));
            const r = sym.parentElement;
            // The symbol's font may differ from its run's font.
            setFonts(put(ensureRPr(r), 'rFonts'), legacy.font);
            sym.replaceWith(t);
        }
    }

    // True when the text can be cut between a and b: converting the halves gives the same as the
    // whole, and the second half does not begin inside a letter group.
    function canCut(before, after) {
        const a = /\S*$/.exec(before)[0], b = /^\S*/.exec(after)[0];
        if (!a || !b) return true;
        const left = convert(a), right = convert(b);
        return convert(a + b) === left + right && !/^[\p{M}\u200C\u200D]/u.test(right) && !/[्্்್][\u200C\u200D]?$/.test(left);
    }

    // Converts neighbouring runs. A word split between runs goes whole into the first of them; the
    // rest of the text keeps its own run and formatting.
    function convertRuns(runs) {
        const pieces = runs.map(runText);
        for (let n = 0; n < runs.length; n++) {
            for (let next = n + 1; next < runs.length && pieces[n]; next++) {
                if (!pieces[next]) continue;
                if (canCut(pieces[n], pieces.slice(next).join(''))) break;
                const start = /^\S*/.exec(pieces[next])[0];
                pieces[n] += start;
                pieces[next] = pieces[next].slice(start.length);
                if (pieces[next]) break;
            }
        }
        return runs.filter((r, n) => {
            if (!pieces[n]) { r.remove(); return false; }
            const [first, ...others] = texts(r);
            others.forEach(t => t.remove());
            setText(first, convert(pieces[n]));
            return true;
        });
    }

    function partToUnicode(doc, styles) {
        let count = 0;
        symbolsToText(doc);
        for (const p of all(doc, 'p')) {
            tidy(p);
            const style = paragraphStyle(p);
            const finish = r => {
                const rPr = ensureRPr(r);
                styles.switchScript(rPr, style, true);
                setFonts(put(rPr, 'rFonts'), UNICODE_FONT);
                count++;
            };
            let group = [];
            const flush = () => { convertRuns(group).forEach(finish); group = []; };
            for (const r of runsOf(p)) {
                const isOld = isLegacyFont(styles.font(kid(r, 'rPr'), style));
                const hasText = texts(r).length > 0;
                if (isOld && hasText && isPlain(r) && (!group.length || texts(group[0])[0].localName === texts(r)[0].localName)) {
                    group.push(r);
                    continue;
                }
                flush();
                if (!isOld || !hasText) continue;
                if (isPlain(r)) { group.push(r); continue; }
                // Text mixed with tabs, line breaks or pictures: they already separate it.
                texts(r).forEach(t => setText(t, convert(t.textContent)));
                finish(r);
            }
            flush();
        }
        return count;
    }

    // List numbers such as "1-" (shown as "1." in Kruti Dev).
    function numberingToUnicode(doc, styles) {
        for (const level of all(doc, 'lvl')) {
            const text = kid(level, 'lvlText');
            if (!text || attr(kid(level, 'numFmt'), 'val') === 'bullet') continue;
            if (!isLegacyFont(styles.font(kid(level, 'rPr'), attr(kid(level, 'pStyle'), 'val')))) continue;
            const value = (attr(text, 'val') || '').split(/(%\d)/).map((s, n) => (n % 2 ? s : convert(s))).join('');
            text.setAttributeNS(W, 'w:val', value);
        }
    }

    // Styles and paragraph marks that name the old font, so that new typing and lists use Unicode.
    function replaceLegacyFonts(doc) {
        for (const f of all(doc, 'rFonts')) {
            if (['ascii', 'hAnsi', 'cs', 'eastAsia'].some(a => isLegacyFont(attr(f, a)))) setFonts(f, UNICODE_FONT);
        }
    }

    // ---- Unicode -> old font ----

    // A stretch of the language's letters with the spaces and punctuation between its words.
    function stretch() {
        const letters = `[${legacy.script}\\u200C\\u200D]`;
        return new RegExp(`(${letters}+(?:[ \\u00A0.,;:?!()/'"‘’“”–-]+${letters}+)*)`);
    }

    function partFromUnicode(doc, styles) {
        const STRETCH = stretch();
        let count = 0;
        for (const p of all(doc, 'p')) {
            tidy(p);
            const style = paragraphStyle(p);
            for (const r of runsOf(p)) {
                if (!STRETCH.test(runText(r))) continue;
                const rPr = kid(r, 'rPr');
                const add = node => {
                    const run = r.cloneNode(false);
                    if (rPr) run.appendChild(rPr.cloneNode(true));
                    run.appendChild(node);
                    r.parentNode.insertBefore(run, r);
                    return run;
                };
                for (const child of Array.from(r.children)) {
                    if (child === rPr) continue;
                    if (!isW(child, 't') && !isW(child, 'delText')) { add(child); continue; }
                    // split() with a capturing group puts the stretches at odd positions.
                    child.textContent.split(STRETCH).forEach((piece, n) => {
                        if (!piece) return;
                        const t = make(doc, child.localName);
                        setText(t, n % 2 ? legacy.fromUnicode(piece) : piece);
                        const run = add(t);
                        if (n % 2 === 0) return;
                        const format = ensureRPr(run);
                        styles.switchScript(format, style, false);
                        setFonts(put(format, 'rFonts'), legacy.font);
                        count++;
                    });
                }
                r.remove();
            }
        }
        return count;
    }

    // ---- Document ----

    async function convertDocx(buffer, toUnicode, font) {
        const zip = new Zip(buffer);
        const names = Array.from(zip.entries.keys());
        const parts = names.filter(n => PARTS.test(n));
        if (!parts.length) throw new Error('This does not look like a Word document.');
        const theme = names.find(n => /^word\/theme\/theme\d*\.xml$/i.test(n));
        const styles = new Styles(await zip.text('word/styles.xml'), theme && await zip.text(theme));

        const docs = new Map();
        for (const name of parts) docs.set(name, parseXml(await zip.text(name)));
        const numbering = names.includes('word/numbering.xml') && parseXml(await zip.text('word/numbering.xml'));

        // No await until the text is converted: `legacy` is shared.
        legacy = font;
        let count = 0;
        for (const doc of docs.values()) {
            count += toUnicode ? partToUnicode(doc, styles) : partFromUnicode(doc, styles);
        }
        if (!count) return { blob: null, count };

        if (toUnicode) {
            if (numbering) {
                numberingToUnicode(numbering, styles);
                docs.set('word/numbering.xml', numbering);
            }
            if (styles.doc) docs.set('word/styles.xml', styles.doc);
            docs.forEach(replaceLegacyFonts);
        }
        for (const [name, doc] of docs) await zip.setText(name, serialize(doc));
        return { blob: zip.blob(), count };
    }

    global.LegacyDoc = { convertDocx };
})(typeof self !== 'undefined' ? self : globalThis);
