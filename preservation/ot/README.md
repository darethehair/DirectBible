<div align="center">

# DGTBible-OT

### Explore the Old Testament in its original languages.

Two independent direct English translations. Eight interactive text layers. Ancient manuscript photographs.

[**Open the Bible reader →**](https://darethehair.github.io/DGTBible-OT/)

[New Testament](https://darethehair.github.io/DGTBible/) · [Roadmap](ROADMAP.md) · [Source editions](docs/SOURCE-PINS.md)

</div>

DGTBible-OT is a free, open-source study Bible for readers who want to examine Scripture beyond a single English translation. Compare the Hebrew Masoretic Text (including Biblical Aramaic) with the Greek Septuagint, see how individual source words correspond to English, and explore the ancient manuscripts themselves.

> **Translation coverage is complete:** all 39 books are available as reviewed experimental drafts, not a formally certified Bible translation.

## Translation progress

<!-- BEGIN GENERATED PROGRESS -->

![Translation progress: 929 of 929 chapters, 39 of 39 books](docs/assets/translation-progress.svg)

**929 of 929 chapters (100.0%) · 39 of 39 books complete** as reviewed drafts.

<details>
<summary>Book-by-book progress</summary>

| Book | Chapters reviewed | Status |
|---|---:|---|
| Genesis | 50 / 50 | Complete |
| Exodus | 40 / 40 | Complete |
| Leviticus | 27 / 27 | Complete |
| Numbers | 36 / 36 | Complete |
| Deuteronomy | 34 / 34 | Complete |
| Joshua | 24 / 24 | Complete |
| Judges | 21 / 21 | Complete |
| Ruth | 4 / 4 | Complete |
| 1 Samuel | 31 / 31 | Complete |
| 2 Samuel | 24 / 24 | Complete |
| 1 Kings | 22 / 22 | Complete |
| 2 Kings | 25 / 25 | Complete |
| 1 Chronicles | 29 / 29 | Complete |
| 2 Chronicles | 36 / 36 | Complete |
| Ezra | 10 / 10 | Complete |
| Nehemiah | 13 / 13 | Complete |
| Esther | 10 / 10 | Complete |
| Job | 42 / 42 | Complete |
| Psalms | 150 / 150 | Complete |
| Proverbs | 31 / 31 | Complete |
| Ecclesiastes | 12 / 12 | Complete |
| Song of Songs | 8 / 8 | Complete |
| Isaiah | 66 / 66 | Complete |
| Jeremiah | 52 / 52 | Complete |
| Lamentations | 5 / 5 | Complete |
| Ezekiel | 48 / 48 | Complete |
| Daniel | 12 / 12 | Complete |
| Hosea | 14 / 14 | Complete |
| Joel | 3 / 3 | Complete |
| Amos | 9 / 9 | Complete |
| Obadiah | 1 / 1 | Complete |
| Jonah | 4 / 4 | Complete |
| Micah | 7 / 7 | Complete |
| Nahum | 3 / 3 | Complete |
| Habakkuk | 3 / 3 | Complete |
| Zephaniah | 3 / 3 | Complete |
| Haggai | 2 / 2 | Complete |
| Zechariah | 14 / 14 | Complete |
| Malachi | 4 / 4 | Complete |

0 books not yet started. Progress uses the standard 929-chapter Protestant OT count, with native MT/LXX verse numbering retained within each passage. Daniel was translated out of sequence.

</details>

[Current translation checkpoint and detailed review history](CHECKPOINT.md)

<!-- END GENERATED PROGRESS -->

## Explore Scripture

| | |
|---|---|
| **📖 Two textual traditions**<br>Compare Hebrew MT and Greek LXX side by side, preserving their distinct native verse references and wording. | **🔤 Eight text layers**<br>Original text, transliteration, literal source-order English and readable direct English for each tradition. |
| **🔍 Interactive word study**<br>Hover or select a word to trace its precise source occurrences, grammatical forms and English equivalents. Search words, lemmas and phrases. | **📜 Ancient manuscripts**<br>See the Leningrad Codex and Codex Alexandrinus alongside the translated verses. Open the full page to explore the surrounding text. |
| **🎛 Flexible reading**<br>Study, Chapter, Compact and custom Passage views; independent text layers, adjustable typography, dark and light themes, clean copying and shareable links. | **📱 Offline access**<br>Installable reader caches the available Scripture and study assets. No AI account or runtime AI inference is required. |

**Try it:** open the [live reader](https://darethehair.github.io/DGTBible-OT/), select Genesis 1:1, switch to parallel Study mode and hover over a word. Enable either manuscript checkbox to explore the photographed text where available.

## From original text to English

Each tradition has four independent, linked layers:

| Layer | What it shows |
|---|---|
| Original | Hebrew/Aramaic or Greek from the pinned digital edition |
| Transliteration | Original-language sounds represented in Latin script |
| Literal English | English glosses in source-word order |
| Direct English | A readable translation that preserves the source's meaning |

Occurrence-specific links connect the original text to the English layers, including subword components. Genuinely supplied English is identified rather than falsely linked to a source word. Parallel passages use explicit native-reference correspondence, not guessed verse equivalence.

## Read the manuscripts

**Leningrad Codex** — Hebrew/Aramaic Masoretic Text, with published approximate verse zones.

**Codex Alexandrinus** — Greek Septuagint, combining the authorized Masoretica HTR index with DGTBible's independently generated alignment. Our research adds 14,154 experimental candidate references; the combined index has 15,711 distinct nominal reference keys across 34 mapped books. These counts measure coverage, not verified verse accuracy. Incompatible editions (including Theodotion's Daniel versus our Old Greek text) are excluded from independent lookup.

Both viewers preserve source attribution and distinguish experimental contextual crops from other coordinate sources. External manuscript photographs require an internet connection.

[Manuscript methodology, comparison and credits](docs/OT-MANUSCRIPTS.md)

## Where we're going

1. Finish both OT translation traditions across all 39 Protestant OT books.
2. Generate complete, resumable offline audio libraries.
3. Continue translation and alignment quality review, with eventual downloadable datasets.
4. Explore established NT–OT quotations and computationally discovered Greek parallels.

Further work includes reading plans, native-reference-aware chronology and eventual integration into a unified DGTBible PWA. [Full roadmap](ROADMAP.md).

## Sources, scope and licensing

The project covers the 39 Protestant Old Testament books; Apocrypha and additional Greek Esther/Daniel passages are excluded from the standard reading sequence. The Hebrew/Aramaic source is the pinned Westminster Leningrad Codex/OSHB edition; the approved Greek source is [Swete](docs/SWETE-EVALUATION.md). Hebrew annotations retain CC BY 4.0 attribution. The First1KGreek source adaptation is CC BY-SA 4.0; the OpenLXX Ecclesiastes source is CC0 1.0. Manuscript data and photographs have separate terms. See [source pins and credits](docs/SOURCE-PINS.md) and [manuscript documentation](docs/OT-MANUSCRIPTS.md). Independently downloadable datasets remain a future goal.

<details>
<summary><strong>Technical documentation and specifications</strong></summary>

| Document | Purpose |
|---|---|
| [AGENTS.md](AGENTS.md) | Development instructions and approval gates |
| [Architecture](docs/OT-ARCHITECTURE.md) | Data model and integration |
| [Sources](docs/OT-SOURCES.md) | Edition and licensing audit |
| [Translation](docs/OT-TRANSLATION-STANDARD.md) | Translation conventions |
| [Alignment](docs/OT-ALIGNMENT-STANDARD.md) | Simultaneous alignment and hover precision |
| [Certification](docs/OT-CERTIFICATION.md) | Pilot and quality gates |
| [Interface](docs/OT-INTERFACE.md) | Future display requirements |
| [Candidate source pins](docs/SOURCE-PINS.md) | Exact upstream revisions and preliminary rights audit |
| [Data schema](docs/OT-DATA-SCHEMA.md) | Proposed versioned token and alignment format |
| [Transliteration](docs/OT-TRANSLITERATION.md) | Provisional language-specific conventions |
| [Regression fixtures](docs/OT-REGRESSION-FIXTURES.md) | Positive and negative hover tests |
| [Checkpoint](CHECKPOINT.md) | Current state and resumption |
| [Roadmap](ROADMAP.md) | Future work |

Build and verify the pinned sources locally using the [pilot reader instructions](pilot/README.md). The [protected Genesis baseline](baseline/genesis.json) remains unchanged. Detailed translation decisions and native record counts are recorded in [CHECKPOINT.md](CHECKPOINT.md); the [previous progress summary](https://github.com/darethehair/DGTBible-OT/blob/29e46317febc56ba7fdd1927db7baee0b4fdf068/README.md) is retained in Git history.

</details>

## Related projects

| Project | Purpose |
|---|---|
| [DGTBible](https://github.com/darethehair/DGTBible) | Greek New Testament study Bible |
| [DGTBible-Audio](https://github.com/darethehair/DGTBible-Audio) | Narration and personal narrator packages |

Created by Darethehair with assistance from ChatGPT.
