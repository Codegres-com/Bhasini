using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Bhasini.Core.Languages;
using Bhasini.Web.Site;

namespace Bhasini.SiteGen
{
    // A tool for one language at /<language>/<slug>/ (/hindi/kruti-dev-to-unicode/). Every tool page is a
    // landing page: Render adds the title, description, canonical URL, structured data, FAQ and links, and
    // the sitemap and the language's other pages pick it up from ToolPages.All.
    internal sealed record ToolPage(IndicLanguage Language, string Slug, string Name, string Title, string Description)
    {
        public string Path => ToolPages.HubPath(Language) + Slug + "/";

        // The tool and the readable text under it.
        public required Func<string> Body { get; init; }
        public required (string Q, string A)[] Faq { get; init; }

        // Scripts in wwwroot that run the tool.
        public required string[] Scripts { get; init; }
    }

    internal static class ToolPages
    {
        private sealed record KrutiExamples(string[][] Words, string[][] Letters);

        private static readonly KrutiExamples Kruti = LoadExamples();
        private static readonly IndicLanguage Hindi = LanguageCatalog.Get("hi");

        public static IReadOnlyList<ToolPage> All { get; } = new[]
        {
            new ToolPage(Hindi, "kruti-dev-to-unicode", "Kruti Dev to Unicode converter",
                "Kruti Dev to Unicode Converter — Free Online (Hindi) | Bhasini",
                "Convert Kruti Dev 010 to Unicode Hindi (Mangal) online for free. Paste text or convert a Word file with its formatting. Nothing is uploaded.")
            {
                Body = ToUnicodeBody,
                Scripts = new[] { "js/krutidev.js", "js/legacy-fonts.js", "js/legacy-doc.js", "js/convert-tool.js" },
                Faq = new[]
                {
                    ("How do I convert Kruti Dev to Unicode?", "Paste the Kruti Dev text in the first box. The Unicode Hindi text appears in the second box as you type. Copy it, or save it as a text file."),
                    ("Is Unicode the same as the Mangal font?", "Mangal is one font that shows Unicode Hindi. Converted text works in Mangal, Nirmala UI, Noto Sans Devanagari and every other Unicode Hindi font."),
                    ("Can I convert a Word document?", "Yes. Choose a .docx file and download the converted copy. Tables, bold, colours, headers, footers and footnotes are kept. Only text in a Kruti Dev font changes. Save an old .doc file as .docx in Word first."),
                    ("What happens to English words in my text?", "In a Word file, English in another font stays as it is. Pasted text does not say which font each word used, so English words there are read as Kruti Dev keys too. Paste only the Hindi parts."),
                    ("Which Kruti Dev fonts work?", "The converter follows Kruti Dev 010. Other Kruti Dev fonts that share its key layout convert too. Check rare symbols, which differ between versions."),
                    ("Is my text private?", "Yes. The conversion runs on your device and your text is never uploaded."),
                },
            },
            new ToolPage(Hindi, "unicode-to-kruti-dev", "Unicode to Kruti Dev converter",
                "Unicode to Kruti Dev Converter — Mangal to Kruti Dev 010 | Bhasini",
                "Convert Unicode Hindi (Mangal) to Kruti Dev 010 online for free. Paste text or convert a Word file with its formatting. Nothing is uploaded.")
            {
                Body = FromUnicodeBody,
                Scripts = new[] { "js/krutidev.js", "js/legacy-fonts.js", "js/legacy-doc.js", "js/convert-tool.js" },
                Faq = new[]
                {
                    ("How do I convert Mangal to Kruti Dev?", "Paste Hindi text written in Mangal or any Unicode font in the first box. Copy the result into your document and choose the Kruti Dev 010 font."),
                    ("Can I convert a Word document?", "Yes. Choose a .docx file and download the converted copy. Only the Hindi text changes to Kruti Dev 010; English text, tables and other formatting stay. Save an old .doc file as .docx in Word first."),
                    ("Why does the result look like English letters?", "Kruti Dev stores Hindi as ordinary keyboard characters. The Hindi letters appear once the text is shown in the Kruti Dev 010 font."),
                    ("Do I need the Kruti Dev font?", "Yes, the computer that shows or prints the text needs Kruti Dev 010 installed. Bhasini does not supply the font."),
                    ("What about English words, % and +?", "Kruti Dev uses those keys for Hindi letters. The converter lists characters it cannot represent, so you can set them in another font."),
                    ("Is my text private?", "Yes. The conversion runs on your device and your text is never uploaded."),
                },
            },
        }.Concat(LegacyFontPages.All).Concat(TypingPages.All).Concat(OcrPages.All).ToList();

        // Languages with at least one tool. Only these get a page at /<language>/.
        public static IEnumerable<IndicLanguage> Languages => All.Select(t => t.Language).Distinct();

        public static string HubPath(IndicLanguage l) => "/" + SitePages.LanguageSlug(l) + "/";

        public static string Link(ToolPage t) => $"<li><a href=\"{t.Path}\">{H(t.Name)}</a></li>";

        public static IEnumerable<(string Path, string Html)> RenderAll(string site, string root)
        {
            foreach (var l in Languages) yield return (HubPath(l), Hub(site, l));
            foreach (var t in All) yield return (t.Path, Render(site, root, t));
        }

        private static string H(string s) => Pages.H(s);

        // ---- Page shell ----

        private static string Render(string site, string root, ToolPage t)
        {
            var l = t.Language;
            var b = new StringBuilder();
            b.Append($"<nav class=\"crumbs\"><a href=\"/\">Bhasini</a> › <a href=\"{HubPath(l)}\">{H(l.Name)}</a> › {H(t.Name)}</nav>");
            b.Append($"<h1>{H(t.Name)}</h1>");
            b.Append(t.Body());
            b.Append(Pages.Faq(t.Faq));
            b.Append($"<h2>More for {H(l.Name)}</h2>{Links(l, t)}");
            foreach (var script in t.Scripts) b.Append($"<script src=\"{Asset(root, script)}\"></script>");

            var graph = new List<object>
            {
                Breadcrumb(site, ("Bhasini", "/"), (l.Name, HubPath(l)), (t.Name, t.Path)),
                new Dictionary<string, object>
                {
                    ["@type"] = "WebApplication",
                    ["name"] = t.Name,
                    ["url"] = site + t.Path,
                    ["description"] = t.Description,
                    ["applicationCategory"] = "UtilitiesApplication",
                    ["operatingSystem"] = "Any",
                    ["inLanguage"] = new[] { "en", l.Code },
                    ["offers"] = new Dictionary<string, object> { ["@type"] = "Offer", ["price"] = "0", ["priceCurrency"] = "INR" },
                    ["creator"] = new Dictionary<string, object> { ["@type"] = "Organization", ["name"] = "Codegres", ["url"] = "https://codegres.com" },
                },
                Pages.FaqLd(t.Faq),
            };
            var head = ApiPages.FontHead(l) + $"\n<link rel=\"stylesheet\" href=\"{Asset(root, "css/tools.css")}\" />";
            return ApiPages.Shell(site, t.Path, t.Title, t.Description, b.ToString(), JsonLd(graph), head);
        }

        private static string Hub(string site, IndicLanguage l)
        {
            var path = HubPath(l);
            var b = new StringBuilder();
            b.Append($"<nav class=\"crumbs\"><a href=\"/\">Bhasini</a> › {H(l.Name)}</nav>");
            b.Append($"<h1>{H(l.Name)} tools</h1>");
            b.Append($"<p class=\"lead\">Free online tools for {H(l.Name)} ({Pages.Native(l, l.NativeName)}): type, scan and convert text. No account needed.</p>");
            foreach (var t in All.Where(t => t.Language == l))
            {
                b.Append($"<h2><a href=\"{t.Path}\">{H(t.Name)}</a></h2><p>{H(t.Description)}</p>");
            }
            b.Append($"<h2>Type in {H(l.Name)}</h2>{Links(l, null, tools: false)}");
            var graph = new List<object> { Breadcrumb(site, ("Bhasini", "/"), (l.Name, path)) };
            return ApiPages.Shell(site, path,
                $"{l.Name} Tools Online — Typing, Keyboard & More | Bhasini",
                $"Free {l.Name} ({l.NativeName}) tools: online typing, keyboard, {string.Join(", ", All.Where(t => t.Language == l).Select(t => t.Name))}.",
                b.ToString(), JsonLd(graph), ApiPages.FontHead(l));
        }

        private static string Links(IndicLanguage l, ToolPage? current, bool tools = true)
        {
            var b = new StringBuilder("<ul class=\"link-grid\">");
            if (tools) foreach (var t in All.Where(t => t.Language == l && t != current)) b.Append(Link(t));
            foreach (var p in SitePages.All.Where(p => p.Language == l))
            {
                b.Append($"<li><a href=\"{p.Path}\">{H(p.Kind switch
                {
                    SitePageKind.Typing => $"{l.Name} typing online",
                    SitePageKind.EnglishTo => $"English to {l.Name} typing",
                    SitePageKind.Keyboard => $"{l.Name} keyboard",
                    _ => $"{l.Name} voice typing",
                })}</a></li>");
            }
            return b.Append("<li><a href=\"/indian-script-converter/\">Indian script converter</a></li></ul>").ToString();
        }

        // GitHub Pages caches files for 10 minutes; a content hash keeps a page and its scripts in step.
        private static string Asset(string root, string file) =>
            $"/{file}?v={Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(System.IO.Path.Combine(root, file))))[..10].ToLowerInvariant()}";

        private static object Breadcrumb(string site, params (string Name, string Path)[] items) => new Dictionary<string, object>
        {
            ["@type"] = "BreadcrumbList",
            ["itemListElement"] = items.Select((i, n) => new Dictionary<string, object>
            {
                ["@type"] = "ListItem", ["position"] = n + 1, ["name"] = i.Name, ["item"] = site + i.Path,
            }).ToArray(),
        };

        private static string JsonLd(List<object> graph) =>
            JsonSerializer.Serialize(new Dictionary<string, object> { ["@context"] = "https://schema.org", ["@graph"] = graph }, Pages.Json);

        // ---- Kruti Dev ----

        private static KrutiExamples LoadExamples()
        {
            using var stream = typeof(ToolPages).Assembly.GetManifestResourceStream("krutidev-examples.json")!;
            return JsonSerializer.Deserialize<KrutiExamples>(stream, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
        }

        // What a converter shows. Font is its key in js/legacy-fonts.js; Words are [old text, Unicode, meaning].
        internal sealed record ConverterText(string Font, IndicLanguage Language, string Name, string FontName, string UnicodeLabel, string[][] Words);

        internal static string Converter(ConverterText c, bool toUnicode)
        {
            // Shows native letters where the old font is installed, and the raw keys everywhere else.
            string Old(string id, string attributes) => $"<label for=\"{id}\">{H(c.FontName)}</label><textarea id=\"{id}\" class=\"old-font\" style=\"font-family:'{H(c.FontName)}',Consolas,'Cascadia Mono',monospace\" spellcheck=\"false\" autocapitalize=\"off\" autocomplete=\"off\" {attributes}></textarea>";
            string Unicode(string id, string attributes) => $"<label for=\"{id}\">{H(c.UnicodeLabel)}</label><textarea id=\"{id}\" class=\"native\" lang=\"{c.Language.Code}\" spellcheck=\"false\" {attributes}></textarea>";
            var sample = string.Join(' ', c.Words.Take(4).Select(w => toUnicode ? w[0] : w[1]));
            var from = toUnicode ? Old("source", $"data-in placeholder=\"Paste {H(c.Name)} text here\"") : Unicode("source", $"data-in placeholder=\"Paste or type {H(c.Language.Name)} here\"");
            var to = toUnicode ? Unicode("result", "data-out readonly") : Old("result", "data-out readonly");
            return $"""
                <section class="converter" data-font="{c.Font}" data-direction="{(toUnicode ? "to-unicode" : "from-unicode")}" data-sample="{H(sample)}">
                <div class="drop" data-drop>
                <label class="file-button">Choose a Word file<input type="file" accept=".docx,.txt,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" data-file /></label>
                <span class="muted">or drop it here. .docx keeps its formatting; .txt works too.</span>
                <p class="file-result"><span data-file-status role="status"></span> <button type="button" data-save-docx hidden>Download Word file</button></p>
                </div>
                <div class="panes"><div class="pane">{from}</div><div class="pane">{to}</div></div>
                <div class="row">
                <button type="button" data-copy>Copy result</button>
                <button type="button" class="secondary" data-save>Save .txt</button>
                <button type="button" class="secondary" data-sample>Try an example</button>
                <button type="button" class="secondary" data-clear>Clear</button>
                </div>
                <p class="status muted" data-status role="status"></p>
                </section>
                """;
        }

        internal static string WordTable(IndicLanguage l, string font, string[][] words, bool toUnicode)
        {
            var b = new StringBuilder("<table><thead><tr>");
            b.Append(toUnicode ? $"<th>{H(font)}</th><th>Unicode</th>" : $"<th>Unicode</th><th>{H(font)}</th>").Append("<th>Meaning</th></tr></thead><tbody>");
            foreach (var w in words)
            {
                var legacy = $"<td><code>{H(w[0])}</code></td>";
                var native = $"<td>{Pages.Native(l, w[1])}</td>";
                b.Append("<tr>").Append(toUnicode ? legacy + native : native + legacy).Append($"<td>{H(w[2])}</td></tr>");
            }
            return b.Append("</tbody></table>").ToString();
        }

        internal static string LetterChart(IndicLanguage l, string[][] letters)
        {
            var b = new StringBuilder("<div class=\"letters\">");
            foreach (var x in letters) b.Append($"<div>{Pages.Native(l, x[1])}<code>{H(x[0])}</code></div>");
            return b.Append("</div>").ToString();
        }

        private static readonly ConverterText KrutiText = new("kruti-dev", Hindi, "Kruti Dev", "Kruti Dev 010", "Unicode Hindi (Mangal)", Kruti.Words);

        private static string ToUnicodeBody() =>
            "<p class=\"lead\">Turn old Kruti Dev 010 text into Unicode Hindi that works in Word, WhatsApp, email and on every phone. Free, and your text stays on your device.</p>" +
            Converter(KrutiText, toUnicode: true) +
            "<h2>How to convert Kruti Dev to Unicode</h2><ol><li>Copy the Hindi text from your Kruti Dev document. Outside that font it looks like <code>fgUnh</code>.</li><li>Paste it in the first box, or choose a <code>.txt</code> file.</li><li>Check the Hindi in the second box, then copy or save it.</li></ol>" +
            "<h2>Convert a Word file from Kruti Dev to Unicode</h2><p>Choose the <code>.docx</code> file and download the converted copy. Text in a Kruti Dev font becomes Unicode Hindi with the same bold, colours, tables and page layout, and English in other fonts is left alone. Your original file is not changed. Hindi in a Unicode font can take a little more or less space, so check the page breaks.</p>" +
            "<h2>Examples</h2>" + WordTable(Hindi, "Kruti Dev", Kruti.Words, toUnicode: true) +
            "<h2>Why convert to Unicode?</h2><p>Kruti Dev is a font that draws Hindi letters over English keys. Without the font, the text is unreadable, and search, spell check and screen readers cannot use it. Unicode gives every Hindi letter its own code, so the same text reads correctly on any device.</p>" +
            "<h2>Kruti Dev 010 letter chart</h2><p>The keys that Kruti Dev 010 uses for each Hindi letter:</p>" + LetterChart(Hindi, Kruti.Letters) +
            "<p>Need the other direction? Use the <a href=\"/hindi/unicode-to-kruti-dev/\">Unicode to Kruti Dev converter</a>.</p>";

        private static string FromUnicodeBody() =>
            "<p class=\"lead\">Turn Unicode Hindi, such as Mangal text, into Kruti Dev 010 for printing, typing practice and older software. Free, and your text stays on your device.</p>" +
            Converter(KrutiText, toUnicode: false) +
            "<h2>How to convert Unicode to Kruti Dev</h2><ol><li>Paste Hindi text in the first box, or type it with the <a href=\"/hindi-typing/\">Hindi typing editor</a>.</li><li>Copy the result into your document.</li><li>Select it and choose the <strong>Kruti Dev 010</strong> font. The keys turn into Hindi letters.</li></ol>" +
            "<h2>Convert a Word file from Unicode to Kruti Dev</h2><p>Choose the <code>.docx</code> file and download the converted copy. Its Hindi text changes to Kruti Dev 010, with the font already set, and English text, tables and formatting stay. Your original file is not changed.</p>" +
            "<h2>Examples</h2>" + WordTable(Hindi, "Kruti Dev", Kruti.Words, toUnicode: false) +
            "<h2>When do you need Kruti Dev?</h2><p>Some offices, printing presses and typing tests still ask for Kruti Dev. For websites, email and phones, keep the text in Unicode, because Kruti Dev text is readable only where the font is installed.</p>" +
            "<h2>Joined letters</h2><p>The converter puts the short i (ि) before its letters, moves the reph (र्) after them, and uses Kruti Dev's own keys for joined letters such as क्ष, त्र, ज्ञ, श्र, द्य and प्र.</p>" +
            "<p>Have old Kruti Dev text? Use the <a href=\"/hindi/kruti-dev-to-unicode/\">Kruti Dev to Unicode converter</a>.</p>";
    }
}
