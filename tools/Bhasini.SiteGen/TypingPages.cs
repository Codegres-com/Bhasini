using System.Text.Json;
using Bhasini.Core.Languages;

namespace Bhasini.SiteGen
{
    // The typing test at /hindi/typing-test/, run by js/typing-test.js. The passages and example words are in
    // typing-examples.json; tests/js/typing-engine.test.js checks that both layouts can type them.
    internal static class TypingPages
    {
        private sealed record Passage(string Title, string Text);
        private sealed record Examples(Passage[] Passages, string[] Words);

        private static readonly Examples Data = LoadExamples();
        private static readonly IndicLanguage Hindi = LanguageCatalog.Get("hi");

        public static IEnumerable<ToolPage> All => new[]
        {
            new ToolPage(Hindi, "typing-test", "Hindi typing test",
                "Hindi Typing Test Online — Remington GAIL & InScript | Bhasini",
                "Free Hindi typing test in Unicode (Mangal) with Remington GAIL and InScript keyboards. Practise for CPCT and SSC, and see your speed and mistakes.")
            {
                Body = Body,
                Scripts = new[] { "js/typing-engine.js", "js/typing-test.js" },
                Faq = new[]
                {
                    ("Do I need to install a Hindi keyboard?", "No. On a computer, choose Remington GAIL or InScript and type on your normal English (US) keyboard. The page turns each key into the Hindi letter. If you already use a Hindi keyboard, choose \"My own Hindi keyboard\"."),
                    ("How is the typing speed worked out?", "Five key presses count as one word. Gross speed is the words typed per minute. Net speed takes off one word for every full mistake and half a word for every half mistake. Exams can use a different formula, so check your notice."),
                    ("What are full and half mistakes?", "Here, a wrong, missing or extra word is a full mistake. A wrong punctuation mark, a missing or extra space, or two words in the wrong order is a half mistake."),
                    ("What speed does CPCT need for Hindi?", "The CPCT rule book sets 20 net words a minute as the minimum for Hindi, in a 15 minute test on a Remington (GAIL) or InScript keyboard. Check the current rule book before your exam."),
                    ("Is this the same as Kruti Dev typing?", "Remington GAIL places most letters on the same keys as Kruti Dev, but it types Unicode text and a few keys differ. This page does not test typing in the Kruti Dev font."),
                    ("Can I practise on a phone?", "Yes, with a Hindi keyboard on the phone. The Remington and InScript layouts need a computer keyboard."),
                    ("Are my results saved?", "Your last 20 results are kept in this browser only. Nothing you type is uploaded."),
                },
            },
        };

        private static string H(string s) => Pages.H(s);

        private static Examples LoadExamples()
        {
            using var stream = typeof(TypingPages).Assembly.GetManifestResourceStream("typing-examples.json")!;
            return JsonSerializer.Deserialize<Examples>(stream, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
        }

        private static string Body()
        {
            var topics = string.Join("", Data.Passages.Select((p, n) => $"<option value=\"{n}\">{H(p.Title)}</option>"));
            // The default serializer escapes <, > and &, so the text cannot close the script element.
            var passages = JsonSerializer.Serialize(Data.Passages, new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase });
            var words = string.Join("", Data.Words.Select(w => $"<li>{Pages.Native(Hindi, w)}</li>"));
            return $"""
                <p class="lead">Test your Hindi typing speed on a Remington GAIL or InScript keyboard. Nothing to install, and your results stay on your device.</p>
                <section class="converter typing-test" aria-label="Hindi typing test">
                <div class="typing-options">
                <label>Keyboard <select data-layout><option value="remington">Remington GAIL</option><option value="inscript">InScript</option><option value="own">My own Hindi keyboard</option></select></label>
                <label>Test <select data-exam>
                <option value="practice">Practice</option>
                <option value="cpct" data-minutes="15" data-target="20" data-measure="net" data-note="15 minutes, with a minimum of 20 net words a minute, as in the CPCT rule book.">CPCT Hindi</option>
                <option value="ssc" data-minutes="10" data-target="30" data-measure="gross" data-note="10 minutes at 30 words a minute (9,000 key presses an hour). Error limits are set in each year's notice.">SSC LDC / JSA</option>
                </select></label>
                <label>Time <select data-minutes><option value="1">1 minute</option><option value="2">2 minutes</option><option value="5" selected>5 minutes</option><option value="10">10 minutes</option><option value="15">15 minutes</option></select></label>
                <label>Passage <select data-topic lang="hi">{topics}<option value="custom" lang="en">My own text</option></select></label>
                </div>
                <p class="muted" data-exam-note></p>
                <div data-custom-box hidden><label for="own-text">Your own Hindi text</label><textarea id="own-text" class="native own-text" data-custom lang="hi" spellcheck="false" placeholder="Paste Unicode Hindi text here"></textarea></div>
                <div class="typing-bar"><span class="typing-time" data-time role="timer" aria-label="Time left">5:00</span><span class="status" data-status role="status"></span></div>
                <div class="typing-passage native" data-passage lang="hi" tabindex="0" aria-label="Text to type">{H(Data.Passages[0].Text)}</div>
                <label for="typing-input">Type here</label>
                <textarea id="typing-input" class="native typing-input" data-input lang="hi" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off"></textarea>
                <div class="typing-keyboard" data-keyboard aria-hidden="true" hidden></div>
                <div class="typing-options">
                <label><input type="checkbox" data-show-keys checked /> Show keyboard and next key</label>
                <label><input type="checkbox" data-show-errors checked /> Mark mistakes while typing</label>
                <label><input type="checkbox" data-no-backspace /> Turn off Backspace</label>
                </div>
                <div class="row"><button type="button" data-action="finish" disabled>Finish now</button><button type="button" class="secondary" data-action="restart">Start again</button></div>
                <div class="typing-results" data-results tabindex="-1" hidden></div>
                <script type="application/json" data-passages>{passages}</script>
                <noscript><p>The typing test needs JavaScript.</p></noscript>
                </section>
                <h2>How to take the Hindi typing test</h2>
                <ol><li>Choose the keyboard your exam uses, then the test or time.</li><li>Start typing the passage. The clock starts with your first key.</li><li>The passage carries on with new text, so you can type for the whole time.</li><li>See your speed, accuracy and every mistake, and print the result if you need it.</li></ol>
                <h2>Remington GAIL or InScript?</h2>
                <p><strong>Remington GAIL</strong> follows the old Hindi typewriter, so it suits people who learned Kruti Dev. <strong>InScript</strong> is the government standard, with vowels on the left and consonants on the right, and it is the same for every Indian script. Learn the one your exam allows.</p>
                <h2>Remington GAIL typing rules</h2>
                <ul>
                <li>Type the short i before its letter: <code>f</code> then <code>d</code> gives {Pages.Native(Hindi, "कि")}.</li>
                <li>Type reph after its letter: <code>d</code>, <code>e</code>, then <code>Z</code> gives {Pages.Native(Hindi, "कर्म")}.</li>
                <li>Some keys give half letters. Add <code>k</code> for the full letter: <code>[</code> then <code>k</code> gives {Pages.Native(Hindi, "ख")}.</li>
                <li>Build long vowels from parts: <code>v</code>, <code>k</code>, <code>s</code> gives {Pages.Native(Hindi, "ओ")}.</li>
                <li>For chandrabindu, type <code>W</code> then <code>a</code>: <code>g</code>, <code>k</code>, <code>W</code>, <code>a</code> gives {Pages.Native(Hindi, "हाँ")}.</li>
                </ul>
                <h2>Words worth practising</h2>
                <p>These have conjuncts, reph and signs that slow most people down. Choose <strong>My own text</strong> to practise them:</p>
                <ul class="letters">{words}</ul>
                """;
        }
    }
}
