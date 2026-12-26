using Bhasini.Core.Languages;
using Bhasini.Web.Site;

namespace Bhasini.SiteGen
{
    // Document scanner pages at /<language>/ocr/, run by js/ocr-scanner.js on the visitor's device.
    // To add a language: put its Tesseract model in wwwroot/models/tesseract, check how well it reads
    // real pages, numbers included, then add it here.
    internal static class OcrPages
    {
        // Language code, Tesseract model, and Article 1 of the Universal Declaration of Human Rights as
        // the text of the sample page. Assamese, Odia, Konkani, Bodo and Dogri are machine translations
        // (IndicTrans2); the others are the published ones.
        private static readonly (string Code, string Model, string Sample)[] Languages =
        {
            // The Hindi model never outputs the digit 1 (125 becomes 25). The Marathi model reads the same
            // script and does, so it goes first.
            ("hi", "mar+hin", "सभी मनुष्यों को गौरव और अधिकारों के मामले में जन्मजात स्वतन्त्रता और समानता प्राप्त है। उन्हें बुद्धि और अन्तरात्मा की देन प्राप्त है और परस्पर उन्हें भाईचारे के भाव से बर्ताव करना चाहिए।"),
            ("mr", "mar", "सर्व मानवी व्यक्ती जन्मतः स्वतंत्र आहेत व त्यांना समान प्रतिष्ठा व समान अधिकार आहेत. त्यांना विचारशक्ती व सदसद्विवेकबुद्धी लाभलेली आहे व त्यांनी एकमेकांशी बंधुत्वाच्या भावनेने आचरण करावे."),
            ("bn", "ben", "সমস্ত মানুষ স্বাধীনভাবে সমান মর্যাদা এবং অধিকার নিয়ে জন্মগ্রহণ করে। তাঁদের বিবেক এবং বুদ্ধি আছে; সুতরাং সকলেরই একে অপরের প্রতি ভ্রাতৃত্বসুলভ মনোভাব নিয়ে আচরণ করা উচিত।"),
            ("ta", "tam", "மனிதப் பிறவியினர் சகலரும் சுதந்திரமாகவே பிறக்கின்றனர்; அவர்கள் மதிப்பிலும், உரிமைகளிலும் சமமானவர்கள், அவர்கள் நியாயத்தையும் மனச்சாட்சியையும் இயற்பண்பாகப் பெற்றவர்கள். அவர்கள் ஒருவருடனொருவர் சகோதர உணர்வுப் பாங்கில் நடந்துகொள்ளல் வேண்டும்."),
            ("te", "tel", "ప్రతిపత్తిస్వత్వముల విషయమున మానవులెల్లరును జన్మతః స్వతంత్రులును సమానులును నగుదురు. వారు వివేదన-అంతఃకరణ సంపన్నులగుటచే పరస్పరము భ్రాతృభావముతో వర్తింపవలయును."),
            ("kn", "kan", "ಎಲ್ಲಾ ಮಾನವರೂ ಸ್ವತಂತ್ರರಾಗಿಯೇ ಜನಿಸಿದ್ದಾರೆ. ಹಾಗೂ ಘನತೆ ಮತ್ತು ಹಕ್ಕುಗಳಲ್ಲಿ ಸಮಾನರಾಗಿದ್ದಾರೆ. ವಿವೇಕ ಮತ್ತು ಅಂತಃಕರಣಗಳನ್ನು ಪಡೆದವರಾದ್ದರಿಂದ ಅವರು ಪರಸ್ಪರ ಸಹೋದರ ಭಾವದಿಂದ ವರ್ತಿಸಬೇಕು."),
            ("gu", "guj", "પ્રતિષ્ઠા અને અધિકારોની દૃષ્ટિએ સર્વ માનવો જન્મથી સ્વતંત્ર અને સમાન હોય છે. તેમનામાં વિચારશક્તિ અને અંતઃકરણ હોય છે અને તેમણે પરસ્પર બંધુત્વની ભાવનાથી વર્તવું જોઇએ."),
            ("ml", "mal", "മനുഷ്യരെല്ലാവരും തുല്യാവകാശങ്ങളോടും അന്തസ്സോടും സ്വാതന്ത്ര്യത്തോടുംകൂടി ജനിച്ചിട്ടുള്ളവരാണ്. അന്യോന്യം ഭ്രാതൃഭാവത്തോടെ പെരുമാറുവാനാണ് മനുഷ്യന് വിവേകബുദ്ധിയും മനസാക്ഷിയും സിദ്ധമായിരിക്കുന്നത്."),
            ("pa", "pan", "ਸਾਰਾ ਮਨੁੱਖੀ ਪਰਿਵਾਰ ਆਪਣੀ ਮਹਿਮਾ, ਸ਼ਾਨ ਅਤੇ ਹੱਕਾਂ ਦੇ ਪੱਖੋਂ ਜਨਮ ਤੋਂ ਹੀ ਆਜ਼ਾਦ ਹੈ ਅਤੇ ਸੁਤੇ ਸਿੱਧ ਸਾਰੇ ਲੋਕ ਬਰਾਬਰ ਹਨ। ਉਨ੍ਹਾਂ ਸਭਨਾ ਨੂੰ ਤਰਕ ਅਤੇ ਜ਼ਮੀਰ ਦੀ ਸੌਗਾਤ ਮਿਲੀ ਹੋਈ ਹੈ।"),
            // The Assamese model alone misreads some fonts; with Bengali second it does not.
            ("as", "asm+ben", "সকলো মানুহে স্বাধীনভাৱে আৰু মৰ্যাদা আৰু অধিকাৰত সমানভাৱে জন্মগ্ৰহণ কৰে। তেওঁলোক যুক্তি আৰু বিবেকৰে সমৃদ্ধ আৰু ভাতৃত্ববোধৰ মনোভাৱেৰে ইজনে সিজনৰ প্ৰতি আচৰণ কৰা উচিত।"),
            ("or", "ori", "ସମସ୍ତ ମଣିଷ ଜନ୍ମରୁ ସ୍ୱାଧୀନ ଏବଂ ମର୍ଯ୍ୟାଦା ଓ ଅଧିକାରରେ ସମାନ। ସେମାନେ ବୁଦ୍ଧି ଓ ବିବେକରେ ପରିପୂର୍ଣ୍ଣ ଏବଂ ଭାଇଚାରାର ଭାବନାରେ ପରସ୍ପର ପ୍ରତି କାର୍ଯ୍ୟ କରିବା ଉଚିତ।"),
            ("ne", "nep", "सबै व्यक्ति हरू जन्मजात स्वतन्त्र हुन ती सबैको समान अधिकार र महत्व छ। निजहरूमा विचार शक्ति र सद्धिचार भएकोले निजहरूले आपसमा भातृत्वको भावना बाट व्यवहार गर्नु पर्छ।"),
            // Devanagari is Tesseract's model for the whole script. The Sanskrit model reads १ as ९ in some
            // numbers, and the Nepali one cannot output the dot in ड़ and ढ़, which Maithili needs.
            ("sa", "Devanagari", "सर्वे मानवाः स्वतन्त्राः समुत्पन्नाः वर्तन्ते अपि च, गौरवदृशा अधिकारदृशा च समानाः एव वर्तन्ते। एते सर्वे चेतना-तर्क-शक्तिभ्यां सुसम्पन्नाः सन्ति। अपि च, सर्वेऽपि बन्धुत्व-भावनया परस्परं व्यवहरन्तु।"),
            ("mai", "Devanagari", "सभ मानव जन्मतः स्वतन्त्र अछि तथा गरिमा आʼ अधिकारमे समान अछि। सभकेँ अपन–अपन बुद्धि आʼ विवेक छैक आओर सभकेँ एक दोसराक प्रति सौहार्दपूर्ण व्यवहार करबाक चाही।"),
            // No models of their own: the Marathi and Hindi models read the same script.
            ("kok", "mar", "सगळे मनीस स्वतंत्रपणान जल्माक येतात आनी प्रतिश्ठा आनी हक्कांत समान आसतात. तांकां तर्क आनी विवेक मेळटा आनी तांणी एकामेकां कडेन भावभावनेच्या भावनेने वागपाक जाय."),
            ("brx", "mar+hin", "गासैबो मानसियानो उदां आरो मान आरो मोनथायाव समान महरै जोनोम जायो। बिसोरहा सुबुरुन आरो गोसोआरि गुन दं आरो बिसोर सासेया सासेनि फारसे बिदा-फंबायनि थुलुंगाजों खामानि मावनो नांगौ।"),
            ("doi", "mar+hin", "सारे इन्सान जनम कोला गै आजाद न ते सम्मान ते हक्कें च बराबर न। ओह् तर्क ते अंतरात्मा कन्नै संपन्न न ते उʼनें गी इक दुए दे प्रति भाईचारे दी भावना कन्नै बर्ताव करना चाहिदा।"),
        };

        public static IEnumerable<ToolPage> All => Languages.Select(x => Page(LanguageCatalog.Get(x.Code), x.Model, x.Sample));

        // The reader (4 MB) plus the language's models.
        private static string DownloadSize(string model) => model == "Devanagari" ? "about 12 MB" : "5 to 8 MB";

        private static string H(string s) => Pages.H(s);

        private static ToolPage Page(IndicLanguage l, string model, string sample) =>
            new(l, "ocr", $"{l.Name} OCR: image and PDF to text",
                $"{l.Name} OCR Online — Image & PDF to {l.Name} Text, Free | Bhasini",
                $"Turn a photo, scan or PDF of {l.Name} ({l.NativeName}) into text you can edit and copy. Free {l.Name} OCR that runs on your device. No uploads.")
            {
                Body = () => Body(l, model, sample),
                Scripts = new[] { "lib/tesseract/tesseract.min.js", "js/ocr-scanner.js" },
                Faq = new[]
                {
                    ($"How do I convert a {l.Name} image to text?", $"Add a photo or scan of the page, or take one with your camera, and press Scan text. The {l.Name} text appears in a box where you can correct, copy or download it."),
                    ($"Can I convert a {l.Name} PDF to text?", "Yes. Add the PDF and each page is scanned in order. A PDF with a password must be saved without it first."),
                    ($"Can it read handwritten {l.Name}?", "No. It reads printed and typed text only."),
                    ($"What if the page mixes {l.Name} and English?", $"Choose \"{l.Name} + English\" as the language before you scan."),
                    ("How accurate is it?", "Clear, straight pages in ordinary fonts read best. Blur, shadows, decorative fonts and old print cause mistakes. Always check names, numbers and dates." + (l.FontClass == "script-deva" ? " A full stop (।) right after a number can be read as 1." : "") + (l.Code == "or" ? " A full stop (।) right after a letter can be read as the vowel sign ା." : "")),
                    ("Are my documents uploaded?", $"No. The scanner runs in your browser, and your images never leave your device. The first scan downloads the reader, {DownloadSize(model)}."),
                },
            };

        private static string Body(IndicLanguage l, string model, string sample)
        {
            var name = H(l.Name);
            var words = string.Join("", l.Examples().Select(e => $"<li>{Pages.Native(l, Bhasini.Core.Scripts.ScriptConverter.FromRoman(e.Keys, l))} ({H(e.Meaning)})</li>"));
            return $"""
                <p class="lead">Turn photos, scans and PDFs of printed {name} ({Pages.Native(l, l.NativeName)}) into text you can edit, copy and search. Free, and your pages stay on your device.</p>
                <section class="converter scanner" data-language="{name}" data-sample="{H(sample)}" data-size="{DownloadSize(model)}" aria-label="{name} document scanner">
                <div class="drop" data-drop>
                <div class="row scan-add">
                <label class="file-button">Choose images or PDF<input type="file" accept="image/*,application/pdf,.pdf" multiple data-file /></label>
                <button type="button" class="secondary scan-webcam" data-action="camera">Use camera</button>
                <label class="file-button scan-phone-cam">Take photo<input type="file" accept="image/*" capture="environment" data-camera-input /></label>
                <button type="button" class="secondary" data-action="sample">Try a sample page</button>
                </div>
                <p class="muted">You can also drop files here or paste an image. JPG, PNG, WebP and PDF.</p>
                <ol class="scan-pages" data-pages aria-label="Pages to scan"></ol>
                </div>
                <div class="scan-cam" data-cam hidden>
                <video playsinline muted aria-label="Camera preview"></video>
                <div class="row"><button type="button" data-action="capture">Capture page</button><button type="button" class="secondary" data-action="close-camera">Close camera</button></div>
                <p class="muted">Hold the page flat, fill the frame and avoid shadows.</p>
                </div>
                <div class="scan-options">
                <label>Language <select data-lang><option value="{model}">{name}</option><option value="{model}+eng">{name} + English</option></select></label>
                <label><input type="checkbox" data-enhance checked /> Clean up photo</label>
                <label><input type="checkbox" data-join /> Join lines into paragraphs</label>
                <label><input type="checkbox" data-columns /> Page has columns</label>
                </div>
                <div class="row">
                <button type="button" data-action="run" disabled>Scan text</button>
                <button type="button" class="secondary" data-action="cancel" hidden>Stop</button>
                <button type="button" class="secondary" data-action="clear-pages">Remove all pages</button>
                </div>
                <progress data-progress max="1" value="0" hidden></progress>
                <p class="status" data-status role="status"></p>
                <label for="scan-out">{name} text (you can edit it)</label>
                <textarea id="scan-out" class="native" data-out lang="{l.Code}" spellcheck="false"></textarea>
                <div class="row">
                <button type="button" data-action="copy">Copy text</button>
                <button type="button" class="secondary" data-action="download">Save .txt</button>
                <button type="button" class="secondary" data-action="clear-text">Clear</button>
                </div>
                </section>
                <h2>How to convert a {name} image or PDF to text</h2>
                <ol><li>Add one or more pages: photos, scans or a PDF.</li><li>Turn sideways pages upright with the arrows under each picture.</li><li>Press <strong>Scan text</strong>.</li><li>Compare the text with the page, correct it, then copy or save it.</li></ol>
                <h2>Get the best {name} result</h2>
                <ul><li>Photograph the page straight on, in even light, with the text filling the frame.</li><li>Scan paper at 300 dpi if you can.</li><li>Tick <strong>Page has columns</strong> for newspapers and magazines.</li><li>Pick <strong>{name} + English</strong> only when the page really has both.</li></ul>
                <h2>What you can scan in {name}</h2>
                <p>Letters, notices, books, certificates, bills and newspaper cuttings printed in the {H(l.ScriptName)} script. The result is Unicode text, so {name} words such as these can be searched, translated and pasted anywhere:</p>
                <ul>{words}</ul>
                <p>To correct or add words, use the <a href="/{SitePages.LanguageSlug(l)}-typing/">{name} typing editor</a>.</p>
                """;
        }
    }
}
