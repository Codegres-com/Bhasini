/*
 * Text and Word file converter widget on the tool pages: <section class="converter" data-font="bamini"
 * data-direction="to-unicode | from-unicode">. Uses js/legacy-fonts.js and js/legacy-doc.js. Text and files stay on the device.
 */
(function () {
    'use strict';

    // Old files are saved as ANSI (Windows-1252); newer ones may be UTF-8 or UTF-16.
    function decode(buffer) {
        const bytes = new Uint8Array(buffer);
        if (bytes[0] === 0xFF && bytes[1] === 0xFE) return new TextDecoder('utf-16le').decode(buffer);
        if (bytes[0] === 0xFE && bytes[1] === 0xFF) return new TextDecoder('utf-16be').decode(buffer);
        try { return new TextDecoder('utf-8', { fatal: true }).decode(buffer); }
        catch { return new TextDecoder('windows-1252').decode(buffer); }
    }

    // Tools that expect an old font read ANSI. Null when the text has a character ANSI lacks.
    function encodeAnsi(text) {
        const table = new Map(Array.from(new TextDecoder('windows-1252').decode(Uint8Array.from({ length: 256 }, (_, n) => n)), (ch, n) => [ch, n]));
        const bytes = Array.from(text, ch => table.get(ch));
        return bytes.includes(undefined) ? null : Uint8Array.from(bytes);
    }

    function download(blob, name) {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    }

    function init(tool) {
        const toUnicode = tool.dataset.direction === 'to-unicode';
        const font = LegacyFonts[tool.dataset.font];
        const slug = tool.dataset.font, script = new RegExp(`[${font.script}]`, 'g');
        const $ = name => tool.querySelector(`[data-${name}]`);
        const input = $('in'), output = $('out'), status = $('status');

        function convert() {
            const text = input.value;
            output.value = toUnicode ? (font.pastedToUnicode || font.toUnicode)(text) : font.fromUnicode(text);
            $('copy').disabled = $('save').disabled = !text;
            status.textContent = '';
            if (!text) return;
            if (toUnicode && (text.match(script) || []).length > text.length / 3) {
                status.textContent = `This text is already Unicode ${font.language}, so it does not need converting.`;
            } else if (!toUnicode) {
                const odd = font.unsupported(text);
                if (odd.length) status.textContent = `${font.name} has no key for: ${odd.slice(0, 12).join(' ')}${odd.length > 12 ? ' …' : ''}. Set these in another font.`;
            }
        }

        input.addEventListener('input', convert);
        $('clear').addEventListener('click', () => { input.value = ''; convert(); input.focus(); });
        $('sample').addEventListener('click', () => { input.value = tool.dataset.sample; convert(); });

        $('copy').addEventListener('click', async () => {
            try { await navigator.clipboard.writeText(output.value); }
            catch { output.select(); document.execCommand('copy'); }
            status.textContent = toUnicode ? 'Copied.' : `Copied. Paste it, then choose the ${font.font} font.`;
        });

        $('save').addEventListener('click', () => {
            const body = (!toUnicode && encodeAnsi(output.value)) || output.value;
            download(new Blob([body], { type: 'text/plain' }), toUnicode ? `unicode-${font.language.toLowerCase()}.txt` : `${slug}.txt`);
        });

        // ---- Files ----

        const fileStatus = $('file-status'), saveDocx = $('save-docx');
        let converted = null;

        async function open(file) {
            converted = null;
            saveDocx.hidden = true;
            if (/\.txt$/i.test(file.name)) {
                input.value = decode(await file.arrayBuffer());
                convert();
                fileStatus.textContent = `${file.name} is open in the boxes below.`;
                return;
            }
            if (!/\.docx$/i.test(file.name)) {
                fileStatus.textContent = /\.doc$/i.test(file.name)
                    ? 'This is an old .doc file. Open it in Word, save it as .docx, then choose it again.'
                    : 'Please choose a Word (.docx) or text (.txt) file.';
                return;
            }
            fileStatus.textContent = `Converting ${file.name}…`;
            try {
                const { blob, count } = await LegacyDoc.convertDocx(await file.arrayBuffer(), toUnicode, font);
                if (!count) {
                    fileStatus.textContent = toUnicode
                        ? `No text in a ${font.name} font was found in this file, so there is nothing to convert.`
                        : `No ${font.language} (Unicode) text was found in this file, so there is nothing to convert.`;
                    return;
                }
                converted = { blob, name: file.name.replace(/\.docx$/i, toUnicode ? ' (Unicode).docx' : ` (${font.name}).docx`) };
                fileStatus.textContent = `${file.name} is converted. Check the new file before you delete the old one.`;
                saveDocx.hidden = false;
            } catch (error) {
                fileStatus.textContent = error.message;
            }
        }

        saveDocx.addEventListener('click', () => download(converted.blob, converted.name));

        $('file').addEventListener('change', async e => {
            const file = e.target.files[0];
            if (file) await open(file);
            e.target.value = '';
        });
        const drop = $('drop');
        drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
        drop.addEventListener('dragleave', () => drop.classList.remove('over'));
        drop.addEventListener('drop', e => {
            e.preventDefault();
            drop.classList.remove('over');
            if (e.dataTransfer.files[0]) open(e.dataTransfer.files[0]);
        });

        convert();
    }

    document.querySelectorAll('.converter').forEach(init);
})();
