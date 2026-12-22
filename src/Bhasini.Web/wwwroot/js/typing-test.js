/*
 * The Hindi typing test at /hindi/typing-test/ (tools/Bhasini.SiteGen/TypingPages.cs).
 * Layouts and scoring are in js/typing-engine.js. Results stay in this browser.
 */
(function () {
    'use strict';

    const T = window.TypingEngine;
    const SETTINGS = 'bhasini.typing.settings';
    const HISTORY = 'bhasini.typing.history';
    const ROWS = [['`1234567890-=', '~!@#$%^&*()_+'], ['qwertyuiop[]\\', 'QWERTYUIOP{}|'], ["asdfghjkl;'", 'ASDFGHJKL:"'], ['zxcvbnm,./', 'ZXCVBNM<>?']];

    // Storage can be blocked; the test works without it.
    const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
    const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* not saved */ } };
    const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const el = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    };

    function init(tool) {
        const $ = s => tool.querySelector(s);
        const passages = JSON.parse($('[data-passages]').textContent);
        const view = $('[data-passage]'), input = $('[data-input]'), board = $('[data-keyboard]'), results = $('[data-results]');
        const layout = $('[data-layout]'), exam = $('[data-exam]'), minutes = $('select[data-minutes]'), topic = $('[data-topic]'), custom = $('[data-custom]');
        const showKeys = $('[data-show-keys]'), showErrors = $('[data-show-errors]'), noBackspace = $('[data-no-backspace]');
        const engine = () => (layout.value === 'own' ? null : layout.value);

        let passage = '', want = [], spans = [], startedAt = 0, timer = 0, state = 'ready', current = -1;

        // -------------------------------------------------------------- settings
        const options = { layout, exam, minutes, topic, showKeys, showErrors, noBackspace };
        const saved = load(SETTINGS, {});
        for (const [name, control] of Object.entries(options)) {
            if (!(name in saved)) continue;
            if (control.type === 'checkbox') control.checked = saved[name];
            else if ([...control.options].some(o => o.value === saved[name] && o.value !== 'custom')) control.value = saved[name];
        }
        // Phone keyboards do not report single keys, so the page cannot apply a layout to them.
        if (!('layout' in saved) && matchMedia('(pointer: coarse)').matches) layout.value = 'own';
        const remember = () => save(SETTINGS, Object.fromEntries(Object.entries(options).map(([k, c]) => [k, c.type === 'checkbox' ? c.checked : c.value])));

        function applyExam() {
            const option = exam.selectedOptions[0];
            if (option.dataset.minutes) minutes.value = option.dataset.minutes;
            minutes.disabled = Boolean(option.dataset.minutes);
            $('[data-exam-note]').textContent = option.dataset.note || '';
        }

        // -------------------------------------------------------------- passage
        /** The chosen passage, followed by the others until there is enough for the whole time. */
        function buildPassage() {
            if (topic.value === 'custom') {
                const text = custom.value.trim().replace(/\s+/g, ' ');
                return text ? Array(Math.min(50, Math.max(1, Math.ceil(minutes.value * 70 / text.split(' ').length)))).fill(text).join(' ') : '';
            }
            const first = Number(topic.value);
            const parts = [];
            for (let n = 0, count = 0; count < minutes.value * 70; n++) {
                const { text } = passages[(first + n) % passages.length];
                parts.push(text);
                count += text.split(' ').length;
            }
            return parts.join(' ');
        }

        function reset() {
            clearInterval(timer);
            state = 'ready';
            startedAt = 0;
            current = -1;
            passage = buildPassage();
            want = passage.split(' ').filter(Boolean);
            view.replaceChildren();
            spans = want.map(word => {
                const span = el('span', '', word);
                view.append(span, ' ');
                return span;
            });
            view.scrollTop = 0;
            input.value = '';
            input.disabled = !passage;
            results.hidden = true;
            results.replaceChildren();
            $('[data-custom-box]').hidden = topic.value !== 'custom';
            $('[data-action="finish"]').disabled = true;
            setStatus(passage ? 'The clock starts with your first key.' : 'Paste your own Hindi text first.');
            showTime();
            board.hidden = !engine() || !showKeys.checked;
            drawKeyboard();
            update();
        }

        const setStatus = text => { $('[data-status]').textContent = text; };
        const elapsed = () => (startedAt ? (performance.now() - startedAt) / 1000 : 0);

        function showTime() {
            const left = Math.max(0, minutes.value * 60 - elapsed());
            $('[data-time]').textContent = clock(Math.ceil(left));
            return left;
        }

        /** Marks the current word, and finished words when mistakes are shown. */
        function update() {
            const typed = input.value.split(/\s+/);
            if (typed[0] === '') typed.shift();
            const at = Math.max(0, typed.length - 1);
            for (let i = Math.max(0, Math.min(at, current) - 2); i <= Math.min(spans.length - 1, Math.max(at, current)); i++) {
                spans[i].className = i === at ? 'now'
                    : i < at ? (showErrors.checked && typed[i].normalize('NFC') !== want[i].normalize('NFC') ? 'bad' : 'done') : '';
            }
            if (at !== current && spans[at]) {
                const top = spans[at].offsetTop - view.offsetTop;
                if (top < view.scrollTop || top > view.scrollTop + view.clientHeight - 90) view.scrollTop = Math.max(0, top - 45);
            }
            current = at;
            if (!board.hidden) hint(want[at] || '', typed[at] || '');
        }

        // -------------------------------------------------------------- keyboard
        const keyCaps = new Map();
        function drawKeyboard() {
            board.replaceChildren();
            keyCaps.clear();
            if (board.hidden) return;
            const caps = (row, n, text, shift) => {
                const cap = el('span', 'kb-key');
                const upper = T.output(engine(), shift), lower = T.output(engine(), text);
                cap.append(el('span', 'key-shift', show(upper)), el('span', 'key-main', show(lower)), el('span', 'key-latin', text.toUpperCase()));
                row.append(cap);
                keyCaps.set(text, cap).set(shift, cap);
            };
            // Signs need a letter to sit on.
            const show = s => (/^[\u0900-\u0903\u093C-\u094D]/.test(s) ? '◌' + s : s);
            ROWS.forEach(([keys, shifts], r) => {
                const row = el('div', `key-row key-row-${r}`);
                if (r === 3) row.append(shiftCap());
                for (let n = 0; n < keys.length; n++) caps(row, n, keys[n], shifts[n]);
                if (r === 3) row.append(shiftCap());
                board.append(row);
            });
            const space = el('div', 'key-row');
            const cap = el('span', 'kb-key key-space', 'Space');
            keyCaps.set(' ', cap);
            space.append(cap);
            board.append(space);
        }
        const shiftCap = () => el('span', 'kb-key key-shift-cap', 'Shift');

        function hint(word, typed) {
            board.querySelectorAll('.next').forEach(k => k.classList.remove('next'));
            const nfc = s => s.normalize('NFC');
            const key = nfc(word) === nfc(typed) && word ? ' ' : T.nextKey(engine(), word, typed);
            const cap = keyCaps.get(key);
            if (!cap) return;
            cap.classList.add('next');
            if (ROWS.some(([, shifts]) => shifts.includes(key))) board.querySelectorAll('.key-shift-cap').forEach(k => k.classList.add('next'));
        }

        // -------------------------------------------------------------- typing
        function start() {
            if (state !== 'ready') return;
            state = 'running';
            startedAt = performance.now();
            $('[data-action="finish"]').disabled = false;
            setStatus('');
            timer = setInterval(() => { if (showTime() <= 0) finish(true); }, 200);
        }

        function replaceBefore(change) {
            const { selectionStart, selectionEnd, value } = input;
            const before = change(value.slice(0, selectionStart), selectionStart !== selectionEnd);
            input.value = before + value.slice(selectionEnd);
            input.setSelectionRange(before.length, before.length);
            input.scrollTop = input.scrollHeight;
            update();
        }

        input.addEventListener('keydown', e => {
            if (state === 'done' || e.isComposing) return;
            if (noBackspace.checked && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); return; }
            if (e.key === 'Enter') { e.preventDefault(); return; }
            if (engine() && e.key === 'Backspace' && !e.ctrlKey && !e.altKey && !e.metaKey) {
                e.preventDefault();
                replaceBefore((before, selected) => (selected ? before : T.backspace(before)));
            }
        });
        // Every kind of keyboard, on-screen ones included, ends up here.
        input.addEventListener('beforeinput', e => {
            const erase = e.inputType.startsWith('delete');
            if (/^insertFrom(Paste|Drop)/.test(e.inputType) || (noBackspace.checked && erase && !e.isComposing)) { e.preventDefault(); return; }
            if (!erase) start();
            if (engine() && e.inputType === 'insertText' && /^[ -~]+$/.test(e.data || '')) {
                e.preventDefault();
                replaceBefore(before => Array.from(e.data).reduce((text, key) => T.press(engine(), text, key), before));
            }
        });
        input.addEventListener('input', update);

        // -------------------------------------------------------------- results
        function finish(timeUp) {
            if (state !== 'running') return;
            clearInterval(timer);
            state = 'done';
            const seconds = Math.min(elapsed(), minutes.value * 60);
            input.disabled = true;
            $('[data-action="finish"]').disabled = true;
            const r = T.score(engine() || 'inscript', passage, input.value, seconds, { timeUp });
            const option = exam.selectedOptions[0];
            const past = load(HISTORY, []);
            const entry = { date: new Date().toISOString(), layout: layout.value, seconds: Math.round(seconds), net: +r.net.toFixed(1), accuracy: +r.accuracy.toFixed(1) };
            // A few seconds of typing says nothing about speed.
            const counts = seconds >= 30 && r.typed >= 5;
            if (counts) save(HISTORY, [entry, ...past].slice(0, 20));
            showResults(r, option, counts ? [entry, ...past].slice(0, 20) : past);
            setStatus(timeUp ? 'Time is up.' : 'Finished.');
            results.focus();
        }

        function table(head, rows, className) {
            const t = el('table', className);
            const tr = t.createTHead().insertRow();
            head.forEach(h => tr.append(el('th', '', h)));
            const body = t.createTBody();
            for (const cells of rows) {
                const row = body.insertRow();
                cells.forEach(c => row.insertCell().append(c));
            }
            return t;
        }

        function showResults(r, option, history) {
            results.replaceChildren(el('h2', '', 'Your result'));
            const tiles = el('div', 'tiles');
            for (const [value, label] of [
                [r.net.toFixed(1), 'net words a minute'], [r.gross.toFixed(1), 'gross words a minute'], [`${r.accuracy.toFixed(1)}%`, 'accuracy'],
                [r.full, 'full mistakes'], [r.half, 'half mistakes'], [clock(r.seconds), 'time typed'],
                [Math.round(r.keys * 3600 / Math.max(1, r.seconds)).toLocaleString('en-IN'), 'key presses an hour'],
            ]) {
                const tile = el('div', 'tile');
                tile.append(el('strong', '', value), el('span', '', label));
                tiles.append(tile);
            }
            results.append(tiles);

            const target = Number(option.dataset.target);
            if (target) {
                const speed = option.dataset.measure === 'net' ? r.net : r.gross;
                const full = r.seconds >= minutes.value * 60 - 1;
                results.append(el('p', 'verdict', `${speed >= target ? 'At or above' : 'Below'} the ${target} ${option.dataset.measure} words a minute target for ${option.textContent.trim()}${full ? '' : ' (you stopped before the time was up)'}. This is practice, not an official score.`));
            }

            const wrong = r.ops.filter(o => !['ok', 'partial'].includes(o.kind));
            if (wrong.length) {
                const names = { wrong: 'Full: wrong word', missing: 'Full: missing word', extra: 'Full: extra word', half: 'Half: punctuation, space or order' };
                const hindi = text => { const s = el('span', 'native', text || '—'); s.lang = 'hi'; return s; };
                const limit = 100;
                results.append(el('h3', '', 'Mistakes'), table(['In the passage', 'You typed', 'Counted as'], wrong.slice(0, limit).map(o => [hindi(o.want), hindi(o.got), names[o.kind]])));
                if (wrong.length > limit) results.append(el('p', 'muted', `And ${wrong.length - limit} more.`));
            } else if (r.typed) results.append(el('p', '', 'No mistakes.'));

            if (history.length) {
                const layouts = Object.fromEntries([...layout.options].map(o => [o.value, o.textContent]));
                results.append(el('h3', '', 'Your last tests'), table(['Date', 'Keyboard', 'Time', 'Net speed', 'Accuracy'],
                    history.map(h => [new Date(h.date).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }), layouts[h.layout] || '', clock(h.seconds), h.net.toFixed(1), `${h.accuracy.toFixed(1)}%`])));
            }
            const row = el('div', 'row');
            const button = (text, className, action) => { const b = el('button', className, text); b.type = 'button'; b.addEventListener('click', action); row.append(b); return b; };
            button('Try again', '', () => { reset(); input.focus(); });
            button('Print result', 'secondary', () => window.print());
            if (history.length) button('Delete my history', 'secondary', e => { save(HISTORY, []); e.target.disabled = true; e.target.textContent = 'History deleted'; });
            results.append(row);
            results.hidden = false;
        }

        // -------------------------------------------------------------- controls
        tool.addEventListener('change', e => {
            if (e.target === exam) applyExam();
            if (e.target === input) return;
            remember();
            // Display choices do not restart a running test.
            if (e.target === showErrors || e.target === noBackspace) { spans.forEach(s => { s.className = ''; }); current = spans.length; update(); return; }
            if (e.target === showKeys) { board.hidden = !engine() || !showKeys.checked; drawKeyboard(); update(); return; }
            reset();
        });
        custom.addEventListener('input', reset);
        $('[data-action="restart"]').addEventListener('click', () => { reset(); input.focus(); });
        $('[data-action="finish"]').addEventListener('click', () => finish(false));

        applyExam();
        reset();
    }

    document.querySelectorAll('.typing-test').forEach(init);
})();
