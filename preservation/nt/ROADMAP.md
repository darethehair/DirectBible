# DGTBible development roadmap

This is the shared roadmap for the maintainer, Codex, and ChatGPT. Consult it when planning work and record agreed changes here. See the [README](README.md) for the released app and the [reviewed NT baseline guide](baseline/README.md) for the safeguards that apply to development.

## Reading statistics
- Add a compact upper-right word-count display.
- Verse view: Greek and DGT English word counts for the current verse.
- Chapter / Compact view: verse count plus total Greek and DGT English word counts for the chapter.
- Whole-book view: book verse count plus total Greek and DGT English word counts.
- Count real SBLGNT source tokens and displayed DGT word tokens, excluding punctuation and synthetic alignment artifacts.
- Possible later expansion: English/Greek word ratio, unique Greek lemmas, vocabulary statistics, and a richer statistics popover.

## Display themes (implemented)

Light, dark, and system settings are available, with the reader's preference saved locally. Alignment highlighting, selected-word emphasis, notes, and accessible contrast remain design requirements across themes.

## Chronological reading plans and progress tracking

The independent NT chronology, fourth reading mode, dynamic daily assignments, local progress backups, catch-up scheduling, recorded assignment playback, and one-click access to today’s reading are implemented. See the [chronology methodology](chronology/README.md).

Future work includes measured listening times where duration metadata is available, optional progress synchronization, and additional chronological corpora as the Old Testament work develops.

## Biblical geography atlas

- One continuous pan/zoom atlas from local sites to the wider biblical world, with source-backed coordinates, alternative identifications, scale-dependent labels, and a Locate control.
- The Galilee Study-mode pilot and generalized wider Natural Earth context are implemented; expand the pinned place index across all 27 NT books and subsequently the MT and LXX using their native references.
- Add offline terrain and suitable scale-dependent regional geometry; keep ancient geography distinct from modern reference geography and avoid implying historical borders.
- Keep atlas datasets independent of the protected translations. See [geography methodology](geography/README.md).

## Historical timeline and verse/chapter dating (parallel project)

- Optional timeline marker or horizontal zoomable graphic in Study and Chapter modes, showing the estimated historical period of the narrated event alongside major biblical and independently dated historical events.
- Distinguish the time an event occurs, the time a speech or prophecy refers to, and the estimated composition date of the text. A passage may have multiple intervals, no recoverable date, or nonhistorical/literary framing; do not force a single year.
- Store best-estimate ranges, alternative chronologies where materially different, confidence/precision, rationale, citations and source revisions in a separate corpus-specific annotation dataset. Display approximate dates and ranges explicitly; distinguish strong synchronisms from traditional or disputed chronology.
- Start with a small NT pilot using existing chronological reading-plan metadata for ordering where appropriate, not as proof of exact dates. Do not modify the reading-plan order or reviewed translation data to fit a proposed date.
- Extend to OT MT/LXX with independent native versification and shared event IDs where warranted. Use a consistent BCE/CE axis without a displayed year zero, and support a chapter range when several events occur.
- Long-term: connect timeline events to the atlas, allowing a reader to see where and approximately when the passage takes place; preserve uncertainty in both views.

## Greek word / lemma explorer
- Keep hover as the lightweight Greek ↔ English alignment interaction.
- Make a Greek-word click open lexical details: surface form, transliteration, lemma, gloss, morphology, and the aligned DGT rendering.
- Add “Find all occurrences” for the Greek lemma across the completed corpus, with an optional exact-inflected-form filter.
- Show every matching book/verse with the Greek occurrence and corresponding DGT English rendering highlighted.
- Summarize how a Greek lemma is rendered across DGT (for example, translation wording + occurrence counts).
- Build a precomputed local corpus index so concordance searches remain fast and work offline.
- Later consider the inverse English workflow: click an English word to find the Greek lemmas translated by that wording.

## Audio narration

Offline audio downloads, storage management, offline assignment playback, and personal narrator ZIP import and export are available. A future library inventory can publish per-file sizes and checksums for precise estimates and change detection with fewer requests.

- Evaluate a hybrid audio Bible with recorded fallback for slower devices and local live neural TTS. Verify live Greek narration and individual words with the same model, then reuse it for LXX. Compare live English voices with the current recorded male, female and custom voices before deciding whether to replace any. Hebrew and Aramaic production require automated phonetics and suitable licenses.
- Use PocketTTS as the initial English narration engine. Keep voice choice and pronunciation review part of the recording workflow, with corrections stored separately from the Scripture text.
- Keep English male, English female, custom voice, and original-language Greek as separate narrator slots. Track the source text, voice, model, pronunciation dictionary, encoding, and audio checksum for each recording.
- Expand recording availability independently and improve Greek pronunciation, narrator quality, and recording review.

## Long-term Old Testament expansion

The eventual application will support three corpora:

| Corpus | Textual tradition |
| --- | --- |
| **DGT-NT** | Greek New Testament |
| **DGT-MT** | Masoretic Old Testament in Hebrew and Aramaic |
| **DGT-LXX** | Septuagint Old Testament in Greek |

Treat the Masoretic Text (MT) and Septuagint (LXX) as independent, first-class textual traditions. Each OT corpus should provide four layers, as the NT does:

1. Original-language text in Hebrew and Aramaic for MT and Greek for LXX.
2. Transliteration.
3. Literal English rendering.
4. Independent DGT English translation from that corpus's own source text.

Preserve the wording, meaning, and textual distinctions of each tradition in both English layers. Keep each corpus's translation, alignment, and notes tied to its own source. Both OT corpora should support interactive bidirectional word alignment, concordance searches, textual notes, and eventual audio narration.

### Reading and study across traditions

- Switch between MT and LXX and compare corresponding passages side by side while retaining each passage's native reference.
- Map different chapter and verse numbering, book names and organization, additions, and omissions. Allow passages to correspond to multiple ranges or have no documented counterpart.
- Link NT quotations to relevant passages in both OT traditions and identify the corpus for each link.
- Support right-to-left Hebrew and Aramaic display alongside left-to-right transliteration and English. Include Hebrew morphology in lexical study, concordances, and alignment.

### Design considerations for new work

- **References** should allow a corpus and its native numbering scheme to disambiguate book, chapter, and verse. Preserve existing NT references and shareable links.
- **Audio organization** should be able to distinguish recordings by corpus, native reference, narrator, and source version.
- **Concordances** should support corpus- and language-specific indexes, with an explicit corpus scope for searches and cross-corpus results.
- **Chronological reading** should be able to assign corpus-specific passages and track progress against the selected plan, even where book order and versification differ.

This is long-term planning. Begin OT translation or major architectural work only when separately authorized. The reviewed NT baseline and its translation and alignment safeguards continue to govern all current work.
