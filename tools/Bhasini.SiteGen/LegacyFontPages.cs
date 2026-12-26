using System.Text;
using System.Text.Json;
using Bhasini.Core.Languages;

namespace Bhasini.SiteGen
{
    // Converters between an old font and Unicode, one page for each direction: /tamil/bamini-to-unicode/ and
    // /tamil/unicode-to-bamini/. js/legacy-fonts.js converts. Its key in LegacyFonts is Font.Key.
    // To add a font: add it to js/legacy-fonts.js, legacy-font-examples.json and the tests, then here.
    internal static class LegacyFontPages
    {
        private sealed record Examples(string[][] Words, string[][] Letters);

        private sealed record Font(string Key, string Code, string Name)
        {
            // The font that people choose in Word, and the name of the text it shows.
            public required string FontName { get; init; }
            public required string ToTitle { get; init; }
            public required string FromTitle { get; init; }
            // Which fonts work, and which do not.
            public required string Fonts { get; init; }
            // English words in pasted text.
            public required string English { get; init; }
            // How the font stores text, for the page's own explanation. HTML.
            public required string How { get; init; }
            public required string WhenNeeded { get; init; }
            // Extra question for the page to Unicode.
            public required (string Q, string A) Check { get; init; }
            public string[] Scripts { get; init; } = Array.Empty<string>();

            public IndicLanguage Language => LanguageCatalog.Get(Code);
            public string Slug => Name.ToLowerInvariant();
        }

        private const string ReadAsKeys = "In a Word file, English in another font stays as it is. Pasted text does not say which font each word used, so English words there are read as {0} keys too. Paste only the {1} parts.";

        private static readonly Font[] Fonts =
        {
            new("bamini", "ta", "Bamini")
            {
                FontName = "Bamini",
                ToTitle = "Bamini to Unicode Converter — Free Tamil Font Converter | Bhasini",
                FromTitle = "Unicode to Bamini Converter — Free Tamil Converter | Bhasini",
                Fonts = "The converter follows the Bamini key layout. Tamil fonts with another layout, such as TSCII, TAB, TAM and Shree-Lipi fonts, will not convert correctly here.",
                English = string.Format(ReadAsKeys, "Bamini", "Tamil"),
                How = "<p>Bamini puts the signs ெ, ே and ை before the letter, as they look on paper, and splits ொ and ோ around it. Unicode stores every sign after its letter. The converter moves them, so <code>nghpa</code> becomes பெரிய and <code>Nfhtpy;</code> becomes கோவில்.</p>",
                WhenNeeded = "Some printing presses, design files and older Tamil documents still use Bamini.",
                Check = ("Why do ள and ௌ sometimes get mixed up?", "Bamini uses the same key, s, for the letter ள and for the end of ௌ. The converter decides from the letters around it, which is right for nearly all words. Check rare words with ௌ."),
            },
            new("nudi", "kn", "Nudi")
            {
                FontName = "Nudi 01 e",
                ToTitle = "Nudi to Unicode Converter — Nudi & Baraha Kannada | Bhasini",
                FromTitle = "Unicode to Nudi Converter — Free Kannada Converter | Bhasini",
                Fonts = "Nudi 01 to Nudi 10 and similar Nudi fonts, and Baraha's Kannada fonts such as BRH Kannada, which share the same key layout. Nudi Parijatha is already a Unicode font, so its text does not need converting.",
                English = "Clear English words in pasted text are kept. A short English word between Kannada words can still be read as Nudi keys, so check mixed text. In a Word file, English in another font always stays as it is.",
                How = "<p>Nudi draws each Kannada letter from parts: a base, a vowel sign, and an ottakshara under the letter. The arkavattu (ರ್ in ಕರ್ನಾಟಕ) is typed after its letter. The converter joins the parts and puts them in Unicode order, so <code>PÀ£ÁðlPÀ</code> becomes ಕರ್ನಾಟಕ.</p>",
                WhenNeeded = "Some Karnataka offices, printing presses and older documents still use Nudi fonts.",
                Check = ("Can I convert Baraha text?", "Yes, if it uses one of Baraha's Kannada fonts such as BRH Kannada. Text that you typed in Baraha with Unicode output is already Unicode."),
                Scripts = new[] { "js/nudi-converter.js", "js/nudi-maps.js" },
            },
            new("bijoy", "bn", "Bijoy")
            {
                FontName = "SutonnyMJ",
                ToTitle = "Bijoy to Unicode Converter — SutonnyMJ to Unicode | Bhasini",
                FromTitle = "Unicode to Bijoy Converter — SutonnyMJ Bengali | Bhasini",
                Fonts = "SutonnyMJ and other Bijoy fonts with the same layout. Their names usually end in MJ. Fonts that end in OMJ, such as SutonnyOMJ, are Unicode fonts already.",
                English = string.Format(ReadAsKeys, "Bijoy", "Bengali"),
                How = "<p>Bijoy puts ি, ে and ৈ before the letter and splits ো and ৌ around it. It also has its own keys for joined letters such as ক্ষ, জ্ঞ and ঞ্চ. The converter puts everything in Unicode order, so <code>evsjv‡`k</code> becomes বাংলাদেশ.</p>",
                WhenNeeded = "Many printing presses and publishers, and some offices, still use SutonnyMJ.",
                Check = ("Why are some quotation marks wrong after converting?", "Word may have changed straight quotes to curly ones, and Bijoy uses the curly quote characters for vowel signs and joined letters. Check the places with quotation marks."),
            },
            new("preeti", "ne", "Preeti")
            {
                FontName = "Preeti",
                ToTitle = "Preeti to Unicode Converter — Free Nepali Converter | Bhasini",
                FromTitle = "Unicode to Preeti Converter — Free Nepali Converter | Bhasini",
                Fonts = "The converter follows the Preeti layout. Kantipur, PCS Nepali, Sagarmatha and Himali use different keys for some letters and numbers, so their text will not convert correctly here.",
                English = string.Format(ReadAsKeys, "Preeti", "Nepali"),
                How = "<p>Preeti puts the short i (ि) before its letters and the reph (र्) after them, and types numbers with Shift. The converter puts everything in Unicode order, so <code>sfof{no</code> becomes कार्यालय and <code>@)&amp;*</code> becomes २०७८.</p>",
                WhenNeeded = "Some offices, newspapers and printing presses still use Preeti.",
                Check = ("Why is a visarga (ः) sometimes a colon?", "Preeti uses one key for both. At the end of a word the converter writes a colon, except in words that are usually written with a visarga, such as प्रायः and अतः. Check rare words."),
            },
        };

        private static readonly Dictionary<string, Examples> AllExamples = Load();

        public static IReadOnlyList<ToolPage> All { get; } = Fonts.SelectMany(f => new[] { ToUnicode(f), FromUnicode(f) }).ToList();

        private static string H(string s) => Pages.H(s);

        private static Dictionary<string, Examples> Load()
        {
            using var stream = typeof(LegacyFontPages).Assembly.GetManifestResourceStream("legacy-font-examples.json")!;
            return JsonSerializer.Deserialize<Dictionary<string, Examples>>(stream, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
        }

        private static string[] Scripts(Font f) =>
            f.Scripts.Concat(new[] { "js/legacy-fonts.js", "js/legacy-doc.js", "js/convert-tool.js" }).ToArray();

        private static string Converter(Font f, bool toUnicode) => ToolPages.Converter(new ToolPages.ConverterText(
            f.Key, f.Language, f.Name, f.FontName, $"Unicode {f.Language.Name}", AllExamples[f.Key].Words), toUnicode);

        private static ToolPage ToUnicode(Font f)
        {
            var name = f.Language.Name;
            return new ToolPage(f.Language, $"{f.Slug}-to-unicode", $"{f.Name} to Unicode converter", f.ToTitle,
                $"Convert {f.Name} font text to Unicode {name} online for free. Paste text or convert a Word file with its formatting. Nothing is uploaded.")
            {
                Scripts = Scripts(f),
                Body = () =>
                    $"<p class=\"lead\">Turn old {H(f.Name)} text into Unicode {H(name)} that works in Word, WhatsApp, email and on every phone. Free, and your text stays on your device.</p>" +
                    Converter(f, true) +
                    $"<h2>How to convert {H(f.Name)} to Unicode</h2><ol><li>Copy the {H(name)} text from your {H(f.Name)} document. Outside that font it looks like <code>{H(AllExamples[f.Key].Words[0][0])}</code>.</li><li>Paste it in the first box, or choose a <code>.txt</code> file.</li><li>Check the {H(name)} in the second box, then copy or save it.</li></ol>" +
                    $"<h2>Convert a Word file from {H(f.Name)} to Unicode</h2><p>Choose the <code>.docx</code> file and download the converted copy. Text in a {H(f.Name)} font becomes Unicode {H(name)} with the same bold, colours, tables and page layout, and text in other fonts is left alone. Your original file is not changed. Line lengths can change a little, so check the page breaks.</p>" +
                    $"<h2>Examples</h2>{ToolPages.WordTable(f.Language, f.Name, AllExamples[f.Key].Words, true)}" +
                    $"<h2>How the {H(f.Name)} font stores {H(name)}</h2><p>{H(f.Name)} draws {H(name)} letters over ordinary keyboard characters. Without the font the text is unreadable, and search, spell check and screen readers cannot use it. Unicode gives every letter its own code.</p>{f.How}" +
                    $"<h2>{H(f.Name)} letter chart</h2><p>The keys that {H(f.FontName)} uses for {H(name)} letters:</p>{Chart(f)}" +
                    $"<p>Need the other direction? Use the <a href=\"{ToolPages.HubPath(f.Language)}unicode-to-{f.Slug}/\">Unicode to {H(f.Name)} converter</a>.</p>",
                Faq = new[]
                {
                    ($"How do I convert {f.Name} to Unicode?", $"Paste the {f.Name} text in the first box. The Unicode {name} text appears in the second box as you type. Copy it, or save it as a text file."),
                    ("Which fonts work?", f.Fonts),
                    ("Can I convert a Word document?", $"Yes. Choose a .docx file and download the converted copy. Tables, bold, colours, headers, footers and footnotes are kept. Only text in a {f.Name} font changes. Save an old .doc file as .docx in Word first."),
                    ("What happens to English words in my text?", f.English),
                    f.Check,
                    ("Is my text private?", "Yes. The conversion runs on your device and your text is never uploaded."),
                },
            };
        }

        private static ToolPage FromUnicode(Font f)
        {
            var name = f.Language.Name;
            return new ToolPage(f.Language, $"unicode-to-{f.Slug}", $"Unicode to {f.Name} converter", f.FromTitle,
                $"Convert Unicode {name} to {(f.Name == f.FontName ? $"the {f.Name} font" : $"{f.Name} ({f.FontName})")} online for free. Paste text or convert a Word file with its formatting. Nothing is uploaded.")
            {
                Scripts = Scripts(f),
                Body = () =>
                    $"<p class=\"lead\">Turn Unicode {H(name)} into {H(f.Name)} text for printing and older software. Free, and your text stays on your device.</p>" +
                    Converter(f, false) +
                    $"<h2>How to convert Unicode to {H(f.Name)}</h2><ol><li>Paste {H(name)} text in the first box, or type it with the <a href=\"/{Bhasini.Web.Site.SitePages.LanguageSlug(f.Language)}-typing/\">{H(name)} typing editor</a>.</li><li>Copy the result into your document.</li><li>Select it and choose the <strong>{H(f.FontName)}</strong> font. The keys turn into {H(name)} letters.</li></ol>" +
                    $"<h2>Convert a Word file from Unicode to {H(f.Name)}</h2><p>Choose the <code>.docx</code> file and download the converted copy. Its {H(name)} text changes to {H(f.FontName)}, with the font already set, and English text, tables and formatting stay. Your original file is not changed.</p>" +
                    $"<h2>Examples</h2>{ToolPages.WordTable(f.Language, f.Name, AllExamples[f.Key].Words, false)}" +
                    $"<h2>When do you need {H(f.Name)}?</h2><p>{H(f.WhenNeeded)} For websites, email and phones, keep the text in Unicode, because {H(f.Name)} text is readable only where the font is installed.</p>" +
                    $"<h2>{H(f.Name)} letter chart</h2>{f.How}{Chart(f)}" +
                    $"<p>Have old {H(f.Name)} text? Use the <a href=\"{ToolPages.HubPath(f.Language)}{f.Slug}-to-unicode/\">{H(f.Name)} to Unicode converter</a>.</p>",
                Faq = new[]
                {
                    ($"How do I convert Unicode to {f.Name}?", $"Paste {name} text written in any Unicode font in the first box. Copy the result into your document and choose the {f.FontName} font."),
                    ("Why does the result look like random letters?", $"{f.Name} stores {name} as ordinary keyboard characters. The {name} letters appear once the text is shown in the {f.FontName} font."),
                    ($"Do I need the {f.FontName} font?", $"Yes, the computer that shows or prints the text needs {f.FontName} installed. Bhasini does not supply the font."),
                    ("Can I convert a Word document?", $"Yes. Choose a .docx file and download the converted copy. Only the {name} text changes to {f.FontName}; English text, tables and other formatting stay. Save an old .doc file as .docx in Word first."),
                    ("What about English words and symbols?", $"{f.Name} uses English letters and some symbols for {name} letters. The converter lists characters it cannot represent, so you can set them in another font."),
                    ("Is my text private?", "Yes. The conversion runs on your device and your text is never uploaded."),
                },
            };
        }

        private static string Chart(Font f) => ToolPages.LetterChart(f.Language, AllExamples[f.Key].Letters);
    }
}
