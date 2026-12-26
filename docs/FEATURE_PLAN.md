# Bhasini feature plan

Which features to build next, from a comparison with Kannada Nudi Editor (December 2026) and ideas
for Indian users. API products are planned separately in [LANGUAGE_API_PLAN.md](LANGUAGE_API_PLAN.md).

## URL and page rules

- Each tool lives under its language: `bhasini.com/<language>/<tool>/`, for example
  `/hindi/kruti-dev-to-unicode/`, `/kannada/ocr/`, `/hindi/dictionary/`.
- `bhasini.com/<language>/` lists the language's tools.
- **Every tool page is an SEO landing page by default.** The generator
  (`tools/Bhasini.SiteGen/ToolPages.cs`) gives each one its own title, description, canonical URL,
  social tags, structured data (breadcrumb, app, FAQ), readable text, internal links and a sitemap entry.
- Publish a page only when its tool works. No placeholder pages.
- The tool runs on the page itself, on the user's device where possible.

## Build order

| # | Feature | URL | Status |
|---|---|---|---|
| 1 | Legacy font ⇄ Unicode, starting with Kruti Dev 010 | `/hindi/kruti-dev-to-unicode/`, `/hindi/unicode-to-kruti-dev/` | Built |
| 2 | Word (`.docx`) files in the legacy font converter, keeping formatting | same pages | Built |
| 3 | OCR scanner for printed text: Hindi, Marathi, Bengali, Tamil, Telugu, Kannada, Gujarati, Malayalam, Punjabi, Assamese, Odia, Nepali, Sanskrit, Maithili, Konkani, Bodo, Dogri | `/<language>/ocr/` | Built |
| | OCR for Urdu, Sindhi, Santali, Manipuri, Kashmiri: needs models of our own, see the OCR notes | `/<language>/ocr/` | Planned |
| 4 | Typing test and exam practice: Hindi on Remington GAIL and InScript | `/hindi/typing-test/` | Built |
| | Typing test for other languages; step-by-step lessons | `/<language>/typing-test/` | Planned |
| 5 | More old fonts ⇄ Unicode, text and Word files: Bamini, Nudi/Baraha, Bijoy, Preeti | `/tamil/bamini-to-unicode/`, `/kannada/nudi-to-unicode/`, `/bengali/bijoy-to-unicode/`, `/nepali/preeti-to-unicode/` and the reverse `unicode-to-…` pages | Built |
| 6 | Word lists for Hindi, Tamil, Telugu, Bengali, Marathi: suggestions, spell check, dictionary | `/<language>/dictionary/`, `/<language>/spell-check/` | Planned |

### Typing test notes

- Remington GAIL follows the key chart and rules in the Hindi Indic Input 3 guide (mpforest.gov.in): short i before the
  consonant, reph after it. Keyman's GAIL keyboard has the same keys but types the short i after the consonant.
- CPCT: 15 minutes, 20 net words a minute, Remington (GAIL) or InScript, from the CPCT rule book. The rule book gives no
  formula for net words.
- SSC: 30 words a minute, 9,000 key presses an hour, comes from a search summary of SSC's instruction sheet, and 10
  minutes from a coaching site; the sheet itself could not be opened. Check both against the current notice.
- Full and half mistakes follow the usual coaching-site description of SSC marking, not a confirmed official text. No
  permitted error percentage is shown for the same reason.
- Not included: typing in the Kruti Dev font, the CBI layout, AltGr/Esc letters of GAIL (ङ, ञ).

### OCR notes

Character error rate on one computer-drawn paragraph per language (December 2026), clean and as a simulated
phone photo. Real paper will be worse; test with real pages before relying on these.

| Language | Clean | Photo | Language | Clean | Photo |
|---|---|---|---|---|---|
| Hindi | 0.5% | 0% | Kannada | 0% | 0.6% |
| Marathi | 1.1% | 0.5% | Gujarati | 0% | 0% |
| Bengali | 0.6% | 1.8% | Malayalam | 1.6% | 3.1% |
| Tamil | 0% | 0.4% | Punjabi | 0% | 0% |
| Telugu | 0% | 2.6% | | | |

- The Hindi model cannot output the digit 1, so Hindi uses the Marathi model first (`mar+hin`).
- Known mistake: a danda right after a number (2026।) can be read as 1 (20261).
- Not included yet: handwriting (Nudi has Kannada).

The eight languages added later, measured on their live pages: the sample paragraph drawn by the page, and
about 650 characters of Wikipedia text (Bodo and Dogri: the sample plus numbers) as a simulated phone photo.

| Language | Models | Sample | Photo | Language | Models | Sample | Photo |
|---|---|---|---|---|---|---|---|
| Assamese | `asm+ben` | 0% | 1.8% | Maithili | `Devanagari` | 3.3% | 0.1% |
| Odia | `ori` | 6.2% | 4.3% | Konkani | `mar` | 1.2% | 0.1% |
| Nepali | `nep` | 0.6% | 0.2% | Bodo | `mar+hin` | 0.6% | 0% |
| Sanskrit | `Devanagari` | 0% | 0.7% | Dogri | `mar+hin` | 1.2% | 1.7% |

- Odia is the weakest: a danda straight after a letter is often read as ା.
- `Devanagari` is `script/Devanagari` from tessdata_fast (8 MB). `san` read १ as ९ in some numbers, and `nep`
  drops the dot of ड़ and ढ़. The other models come from npm `@tesseract.js-data`, 4.0.0_best_int.

No published model reads these five well enough, so they have no page:

| Language | Best model tried | Problem |
|---|---|---|
| Urdu | `urd` | Naskh 0.6 to 1%, but Nastaliq, the usual print style, 13 to 29% |
| Sindhi | `snd`, `snd+urd`, `Arabic` | Letters 1 to 3%, but at least 4 in 24 numbers in Sindhi digits wrong |
| Santali (Ol Chiki) | `sat` from indic-ocr (2016) | Letters about 2%, but it cannot output any digit: 1901 becomes letters |
| Manipuri (Meetei Mayek) | `mni` from indic-ocr (2016) | 22 to 29%, no digits |
| Kashmiri | `urd`, `Arabic` | 22 to 57%; the models lack ٲ ؠ ۄ and other Kashmiri letters |

They need Tesseract models trained on drawn text (`lstmtraining`), with digits and several fonts per script.

### Old font notes

- `js/legacy-fonts.js` holds the list of fonts. A new font needs an entry there, examples in
  `tools/Bhasini.SiteGen/legacy-font-examples.json`, tests, and an entry in `LegacyFontPages.cs`.
- Bamini, Bijoy and Preeti key tables come from MIT-licensed projects (`js/LEGACY-FONTS-NOTICE.txt`). Bamini and
  Preeti were compared with a second published table. The Nudi converter and tables are copied from Kannada Nudi
  Editor, so keep both in step.
- Words from Wikipedia introductions, converted to the old font and back (December 2026): Tamil 2,899 of 2,899,
  Kannada 2,875 of 2,875, Bengali 1,900 of 1,900, Nepali 2,623 of 2,627. This shows that both directions agree, not
  that the font draws every rare joined letter as expected.
- Not checked yet: documents that people really made in these fonts, and the results shown in the real Bamini,
  SutonnyMJ and Preeti fonts.
- Limits: Preeti has one key for visarga and colon, and Bamini one for ள and the end of ௌ; the converter decides
  from the word. Shree-Lipi has a different layout for each font series, so it needs real samples first.

## In Nudi but missing in Bhasini

| # | Feature | What Nudi has | Effort for Bhasini |
|---|---|---|---|
| 1 | Dictionary | English ⇄ Kannada (Alar plus science terms), on web and Android | Medium per language; needs openly licensed data |
| 2 | Thesaurus | Kannada synonyms | Medium; builds on the dictionary |
| 3 | OCR scanner | Photo, scan or camera to text, on the device (Tesseract) | Low to medium; check model coverage per language |
| 4 | Handwriting recognition (beta) | Custom Kannada letter model | High; one model per script |
| 5 | Spell check | Underlines, corrections, personal words, ~438,000-line word list | Medium to high per language |
| 6 | Word suggestions on the mobile keyboard | Android and iOS | Medium; can share word lists with spell check |
| 7 | Legacy font ⇄ Unicode | Nudi/Baraha ASCII, both directions | Built: Kruti Dev, Nudi/Baraha, Bamini, Bijoy and Preeti |
| 8 | Document converter | Word, Excel, PDF and text; Word and Excel keep formatting | Medium |
| 9 | On-device speech-to-text | Bundled Whisper model | Medium; accuracy varies by language |
| 10 | Word analysis | Splits suffixes and compounds for dictionary lookup | High; rules per language |
| 11 | iOS, macOS and Linux apps | All three, including an iOS keyboard | Mac/Linux: low to medium. iOS: high |
| 12 | Native fonts in the editor | 7 selectable Kannada fonts | Low |
| 13 | Richer formatting | Images, video, formulas, code blocks, sub/superscript | Low |
| 14 | Smaller items | Paste button, translation progress and cancel | Low |

## Ideas for Indian users

**Everyday use**

1. WhatsApp tools: clean up Hinglish or Tanglish text; greeting cards and stickers in any script.
2. Read aloud in Indian languages, for low-literacy and visually impaired users.
3. Point the camera at a sign or form to read, translate and hear it.
4. Script to Roman, for people who speak a language but can't read its script.
5. Voice notes to text, with translation.

**Government, legal and office**

6. Letter templates: RTI, police complaint, affidavit, rent agreement, leave letter, panchayat application.
7. More legacy fonts to Unicode: Bamini, Nudi/Baraha, Bijoy and Preeti are built. Next: Shree-Lipi, Kantipur, PCS Nepali.
8. Amount in words using lakh and crore, for cheques and invoices.
9. Bilingual documents, with English and the local language side by side.
10. Mail merge for notices and invitations.

**Students and jobs**

11. Typing tutor and exam practice for SSC, CPCT and state typing tests, with speed, accuracy and certificates.
12. Learn to write letters with stroke tracing.
13. Simple explanations of textbook passages in the mother tongue.

**Business**

14. GST invoices, menus and price lists in local languages.
15. Product listing translator for online sellers.
16. Name matching across scripts (Naveen = नवीन = ನವೀನ್) for customer records.
17. Typing widget that adds Indic input to any website with one script tag.

**Culture and creators**

18. Wedding and festival invitations with regional designs.
19. Panchang and regional calendars.
20. Subtitles for Reels and YouTube.
21. Poetry and shloka tools: metre checker, and one text shown in several scripts.
