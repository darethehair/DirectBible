<div align="center">

# DGTBible

### Explore the New Testament in its original language.

A fresh Direct Greek Translation. Four interactive text layers. Ancient manuscript photographs. Biblical geography atlas. Audio and reading plans.

[**Open the Bible reader →**](https://darethehair.github.io/DGTBible/)

[Old Testament](https://darethehair.github.io/DGTBible-OT/) · [Audio library](https://github.com/darethehair/DGTBible-Audio) · [Roadmap](ROADMAP.md)

</div>

DGTBible is a free, open-source study Bible for readers who want to examine Scripture beyond a single English translation. Read the complete New Testament in Greek or English, explore how individual words correspond across the text layers, listen to recorded narration, and examine the ancient manuscript itself.

## Translation coverage

![Translation coverage: 260 of 260 chapters, 27 of 27 books](docs/translation-progress.svg)

**260 of 260 chapters (100%) · 27 of 27 books complete.**

The complete New Testament has undergone extensive translation and word-alignment review. A [protected, versioned baseline](baseline/README.md) preserves the text and alignment data, with safeguards against unintended changes.

DGT is an independent, AI-assisted study translation and has not undergone formal external scholarly peer review.

<details>
<summary>Book-by-book coverage</summary>

| Book | Chapters | Status |
|---|---:|---|
| Matthew | 28 | Complete |
| Mark | 16 | Complete |
| Luke | 24 | Complete |
| John | 21 | Complete |
| Acts | 28 | Complete |
| Romans | 16 | Complete |
| 1 Corinthians | 16 | Complete |
| 2 Corinthians | 13 | Complete |
| Galatians | 6 | Complete |
| Ephesians | 6 | Complete |
| Philippians | 4 | Complete |
| Colossians | 4 | Complete |
| 1 Thessalonians | 5 | Complete |
| 2 Thessalonians | 3 | Complete |
| 1 Timothy | 6 | Complete |
| 2 Timothy | 4 | Complete |
| Titus | 3 | Complete |
| Philemon | 1 | Complete |
| Hebrews | 13 | Complete |
| James | 5 | Complete |
| 1 Peter | 5 | Complete |
| 2 Peter | 3 | Complete |
| 1 John | 5 | Complete |
| 2 John | 1 | Complete |
| 3 John | 1 | Complete |
| Jude | 1 | Complete |
| Revelation | 22 | Complete |

</details>

## Explore Scripture

| | |
|---|---|
| **📖 Four text layers**<br>Read the SBL Greek New Testament, transliteration, literal Greek-order English and the Direct Greek Translation side by side. | **🔍 Interactive word study**<br>Hover or select aligned words, explore Strong's numbers and Greek inflections, search exact words and phrases, and inspect grammar overlays. |
| **📜 Ancient manuscripts**<br>See Codex Sinaiticus alongside the Scripture in Study mode, with approximate physical-line crops and full-page exploration. | **🎧 Audio narration**<br>Listen to available Pocket TTS recordings, choose a narrator and playback speed, follow highlighted verses, and download recordings for offline listening. |
| **🗓 Reading plans and chronology**<br>Explore the approximate historical sequence, or create a flexible canonical or chronological reading plan with saved progress and audio-assisted reading. | **📱 Offline access**<br>Installable reader with local Scripture, remembered preferences, adjustable typography, light and dark themes, shareable passages and no runtime AI dependency for reading. |

**Try it:** open the [live reader](https://darethehair.github.io/DGTBible/), select John 1:1 in Study mode and hover over a Greek or English word. Open Word study / Concordance or enable the Codex Sinaiticus manuscript checkbox to explore further.

## From Greek to English

| Layer | What it shows |
|---|---|
| Greek | The critically edited SBL Greek New Testament (SBLGNT) |
| Transliteration | Greek words represented in Latin script |
| Literal English | English glosses in Greek source-word order |
| Direct English | Fresh, readable DGT English translated directly from Greek |

DGT aims to preserve the source's wording, structure, repetition and theological vocabulary while remaining readable. Occurrence-specific links connect the layers; uncertain relationships and genuinely supplied English are not forced into misleading links. Pinned STEPBible TAGNT data supports lexical identity, morphology and alignment without a runtime dependency.

## Read the ancient manuscript

**Codex Sinaiticus** — explore an ancient Greek New Testament witness in Study mode. The manuscript engine uses the pinned Codex Sinaiticus Project transcription from the University of Birmingham and approximate precomputed line geometry, with remote photographs via Theosis Library.

Select a crop to open the full manuscript page. Coordinates are approximate and can include neighboring text; unavailable or differently numbered passages are not fabricated. This optional noncommercial scholarly-study feature does not alter the SBLGNT or DGT wording. Photographs require an internet connection and have separate reuse terms.

[Manuscript methodology, sources and credits](manuscript-engine/README.md)

## Explore biblical geography

Open a verse's **Map** link in Study mode or use the searchable **Places** index to explore New Testament locations. See a single location or all the places in a verse together, zoom from regional context to local terrain, and optionally switch to a modern OpenStreetMap view.

The defined forward and reverse Greek-reference audits are complete: 808 retained associations (281 individually reviewed and 527 automatically cross-checked), 219 exclusions and zero unresolved candidates. Ancient-site identifications and territorial markers remain approximate where appropriate.

[Open the atlas](https://darethehair.github.io/DGTBible/geography/nt.html) · [Methodology, audit and sources](geography/README.md)

## Listen and read

Choose available recorded narrators, control speed, and follow the verse highlighting. Download a chapter, book, reading assignment or narrator for offline playback, or import your own compatible narrator package.

The audio player skips unavailable recordings; reading plans do not mark missing recordings as read. Audio recordings are hosted separately in [DGTBible-Audio](https://github.com/darethehair/DGTBible-Audio), with their own licensing terms.

Read in **Study**, **Chapter**, **Compact**, **Chronological** or custom **Passage** mode. Create a canonical or chronological plan lasting 30, 60, 90, 180, 365 or a custom number of days. Daily assignments are balanced by DGT English word count, and progress can be backed up and restored.

[Chronology methodology](chronology/README.md) · [Personal narrator package format](docs/narrator-package-v1.md)

<details>
<summary><strong>Detailed reader, audio and reading-plan instructions</strong></summary>

## Word and phrase study

Open **Word study / Concordance** to type a word or phrase, or pick a word from an aligned verse. Exact searches ignore case and accents, match consecutive words in order within a verse, and ignore intervening punctuation. Original-language results highlight corresponding directly aligned English occurrences. Search directly by Strong's Greek number (e.g. `G0026` for ἀγάπη), or select a Greek word to inspect its verified Strong's number, gloss and grammatical morphology and find related inflections. Related inflection and Strong's searches accept one word or identifier at a time. Lexical and grammar data are derived from verified pinned TAGNT tokens; uncertain matches are excluded.

## Audio narration

**Experimental live Greek (Kostas):** the new live narrator synthesizes the original Greek text on your device using the Greek PocketTTS model. The first use downloads approximately 116 MB plus voice states; subsequent playback can reuse the local model cache. Existing selection, transport, speed and verse highlighting are retained. This voice uses modern Greek pronunciation, not reconstructed Koine. Recorded Greek and all three English narrators remain available during evaluation. See [speech attribution](NOTICE.md#neural-speech) and the [English listening experiment](pronunciation-lab/english.html). Generated verses are held temporarily in memory, not added to the recorded-audio library. Browser storage eviction may require another download.

### Recorded audio

Open **Recorded audio** and press **Play**. Study defaults to the displayed verse. Chapter and Compact default to the displayed chapter; Chronological defaults to the displayed event's ranges, and Passage defaults to the custom selection. You can also enter a verse range, a chapter range, a book, or a comma-separated selection.

The player shows which verses are available for the selected narrator. It highlights the narrated verse with background shading, without an audio underline or outline, can scroll it into view, and remembers narrator, speed, and auto-scroll preferences. Unrecorded verses are skipped and counted. Playback requires an Ogg Opus-capable browser and a network connection for uncached recordings.

All voices in DGTBible’s New Testament audio were generated with Kyutai’s [Pocket TTS](https://github.com/kyutai-labs/pocket-tts). The custom cloned voice was also created using Pocket TTS’s voice-cloning code. The [DGTBible-Audio repository](https://github.com/darethehair/DGTBible-Audio) hosts the New Testament recordings and lists optional narrator ZIP downloads.

## Offline audio

Open **Offline audio** to save a chapter, book, today’s assignment, the next seven days, or a complete narrator. Choose a narrator and review the download size before confirming. Sizes are estimated from file-size samples when the library has no per-file size metadata. The app caches Scripture on installation and streams recordings on demand by default.

Downloads stay in this browser across app updates. Pause or cancel at any time, and use **Resume** after reopening the app to continue an unfinished job. Removing a selection or narrator reclaims local storage. Playback automatically uses a saved recording when available and streams when online. Missing offline recordings stay unread in reading plans. The browser can evict local data, especially when space is low.

**Refresh library** picks up new recordings and any available version metadata. **Check downloads for changes** compares the saved and online audio when the inventory lacks checksums. That check uses network data. **Update affected recordings** replaces only recordings identified as changed.

Under **Offline audio → Personal narrators**, import, export, or remove a local narrator ZIP. Personal narrators appear in the audio player and reading plan settings. See the [open package format](docs/narrator-package-v1.md) for compatibility, validation and generator export.

## Chronological reading and plans

**Chronological** shows the New Testament in approximate historical order, with event headings, one reference per passage block, Compact-style paragraph breaks, and optional clickable inline verse numbers. Use the timeline below each passage to jump between eras. Select a verse reference to study it in the original book. The app remembers where you were in the chronological sequence. Parallel Gospel accounts remain separate. See the [chronology methodology](chronology/README.md) for sources and disputed placements.

Select **Today’s reading** to open your assignment at the first unread verse. If you have no plan, the shortcut opens **Reading plans**, with a 90-day chronological plan selected. You can create a canonical or chronological plan. Choose a start date and 30, 60, 90, 180, 365, or a custom number of days. The app balances daily assignments by DGT English word count. Reading and listening times are estimates. Progress is saved in this browser. Use **Export progress** to make a JSON backup, **Import progress** to restore it, or **Remove plan** to clear the active plan and its progress after confirmation.

Mark the selected verse, individual verses from the assignment list, or an entire assignment complete, review earlier days, or reschedule unread verses through a chosen completion date. With **Reading with audio**, the player queues the unread verses in assignment order and credits a verse after its recording finishes. Missing recordings remain unread. The plan and cached Scripture work offline.

</details>

## Where we're going

1. Complete the companion Old Testament's independent Hebrew/Aramaic MT and Greek LXX translations.
2. Evaluate live Greek narration and shared word pronunciation; compare live English voices against the recorded narrators before considering replacement. Reuse the Greek model for the Septuagint; Hebrew and Aramaic require phonetic conversion and licensing review. Retain recorded audio as a fallback until the replacements are verified.
3. Maintain the reviewed NT corpus and improve study features without silently changing its text or alignment.
4. Explore established NT–OT quotations and computationally discovered Greek parallels as future research.

The long-term goal is a unified, freely accessible original-language study Bible that does not depend on runtime AI. See the [development roadmap](ROADMAP.md) and [OT research roadmap](https://github.com/darethehair/DGTBible-OT/blob/main/ROADMAP.md).

## Sources, scope and licensing

The embedded Greek text is **SBLGNT**, © 2010 Society of Biblical Literature and Logos Bible Software, licensed under CC BY 4.0. The pinned STEPBible TAGNT authoring snapshot also retains CC BY 4.0 attribution. See [source notices](NOTICE.md) for exact revisions, credits and separate manuscript terms.

Original DGTBible code is [MIT licensed](LICENSE); original DGT English, notes and project documentation are [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (credit DGTBible contributors and link to the project). Third-party materials and hosted audio retain their separate terms.

<details>
<summary><strong>Technical documentation and validation</strong></summary>

| Document | Purpose |
|---|---|
| [Reviewed baseline](baseline/README.md) | Protected release, downloads, checksums and revision procedure |
| [Agent instructions](AGENTS.md) | Baseline safeguards and approved correction workflow |
| [Source notices](NOTICE.md) | Attribution and third-party licenses |
| [Manuscript engine](manuscript-engine/README.md) | Physical-line indexes, geometry and source rights |
| [Chronology methodology](chronology/README.md) | Historical ordering and disputed placements |
| [Narrator package format](docs/narrator-package-v1.md) | Personal narrator compatibility and validation |
| [Roadmap](ROADMAP.md) | Future development |

For a local static copy, run `python3 -m http.server 8000` from the app directory and open [localhost:8000](http://localhost:8000/). The reviewed baseline guide explains how to download and verify the release archives.

## Data validation

GitHub Actions validates the generated New Testament data before deployment. The checks include chapter/verse coverage, alignment reconstruction, source-ID integrity, semantic alignment sanity, structural hover breadth, and corpus-level checks for suspicious missing or overly broad links.

Reviewed exceptions and precision repairs are stored explicitly so later regeneration does not silently discard earlier human-reviewed decisions. Ambiguous cases are preferred as unlinked or explicitly supplied English rather than being forced into misleading Greek-word links.

The [read-only editorial wording scan](.github/workflows/nt-editorial-scan.yml) also checks all three running-text layers for accidental grammatical/editorial descriptions without modifying translation data.

## Alignment safety

Generated DGT alignments publish only high-confidence lexical links. Deployment also applies reviewed alignment overrides and runs a corpus-wide critical lexical-sanity gate that checks for uniquely plausible missing or wrong lexical links. Ambiguous helper words or uncertain mappings are deliberately left unlinked rather than guessed. John 4–10 was generated and audited as a 366-verse calibration batch. John 11–21 was then generated as a 400-verse completion batch at 86.6% high-confidence DGT token coverage, with 1,242 deliberately unlinked tokens and zero high-risk mappings. Source-variant exceptions are handled explicitly rather than by silent positional fallback.

Development planning is tracked in [ROADMAP.md](ROADMAP.md).

</details>

## Related projects

| Project | Purpose |
|---|---|
| [DGTBible-OT](https://github.com/darethehair/DGTBible-OT) | Hebrew/Aramaic Masoretic Text and Greek Septuagint study Bible, with ongoing translation |
| [DGTBible-Audio](https://github.com/darethehair/DGTBible-Audio) | Narration and personal narrator packages |

Created by Darethehair with assistance from ChatGPT.

### Offline Greek dictionary

Click an aligned word (tap twice on touchscreens) to view the verified lexical identifier, contextual gloss, grammar, dictionary headword and brief gloss from STEPBible TBESG. Expand the full dictionary entry for usage details. Where an identifier represents several senses, all matching dictionary entries are shown without guessing which one applies. Traditional Strong's numbers link to Bible Hub in a new tab. The derived lexicon and concordance are cached for offline study after successful installation/update. See [source notices](NOTICE.md).

**Experimental streaming audio:** [separate streaming speech lab](streaming-lab/) — local English/Hebrew speech, short frame buffering, WASM threads where available, personal voice recording/import and optional local reuse. This is an evaluation, not a replacement for the existing narration options. See [development notes](streaming-lab-src/README.md).
