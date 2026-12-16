<div align="center">

# DirectBible

### Explore Scripture in its original languages.

**One Bible reader. Three source-text traditions. Twelve interactive text layers.**

[**📖 Open DirectBible — free online reader →**](https://darethehair.github.io/DirectBible/)

[Features](#explore-scripture) · [Getting started](#try-it) · [Sources and translation](#sources-and-translation) · [Roadmap](docs/DEVELOPMENT-ROADMAP.md) · [Changelog](CHANGELOG.md)

</div>

DirectBible brings together the original [DGTBible](https://github.com/darethehair/DGTBible) and [DGTBible-OT](https://github.com/darethehair/DGTBible-OT) projects into one original-language Bible study application. Read the complete Bible in English, examine the Hebrew, Aramaic and Greek behind the translation, compare the Old Testament textual traditions, and follow the connections between Scripture passages.

The AI Direct Bible Translation (AIDBT) is an independent, AI-assisted study translation, with extensive translation and word-alignment review. It is not a formally certified or externally peer-reviewed Bible translation. Core reading and word study do not require runtime AI or an AI account.

## Translation coverage

| Old Testament | New Testament | Complete Bible |
| :---: | :---: | :---: |
| **39 books** | **27 books** | **66 books** |
| 929 chapters | 260 chapters | 1,189 chapters |
| Hebrew/Aramaic MT + Greek LXX | Greek NT | Complete coverage |

All 66 books in the Protestant canon are available as reviewed drafts. Chapter totals use conventional Protestant numbering; native MT and LXX versification remains distinct. Editorial improvements continue.

## Explore Scripture

| | |
|---|---|
| **📖 Original-language reading**<br>Read the Hebrew/Aramaic Masoretic Text, Greek Septuagint and Greek New Testament, each with four selectable text layers. | **🔤 Interactive word study**<br>Trace source words to their English equivalents. Explore transliteration, lexical identifiers, grammar and concordance searches. |
| **📜 Ancient manuscripts**<br>Explore photographed pages of the Leningrad Codex, Codex Alexandrinus and Codex Sinaiticus alongside the passages they preserve, where available. | **🔗 Scripture connections**<br>Discover indexed quotations, parallels and related passages across the testaments. Compare their wording in the original languages. |
| **🗺 Maps and timelines**<br>Explore biblical places and historical chronology. Follow the historical Jerusalem schematic and select locations of interest. | **📊 Charts and statistics**<br>Investigate divine names and titles, and examine word counts and original-language-to-English ratios at passage, chapter, book and broader scopes. |
| **🎧 Narration**<br>Listen to available recorded and experimental live voices, with adjustable playback speed. Voice and language availability depend on the selected reader and device. | **📚 PDF and EPUB publishing**<br>Create your own reading or study edition, from a selected passage to a complete Bible, with selectable text layers and optional study material. |
| **✍️ Hebrew typography**<br>Switch between pointed, unpointed and Paleo-Hebrew display. Historical script rendering is not a facsimile of an ancient manuscript. | **📱 Flexible reading**<br>Use desktop, tablet or smartphone layouts, adjustable typography, light and dark themes, remembered settings and shareable passage links. |

## Try it

1. [Open DirectBible](https://darethehair.github.io/DirectBible/) and choose the Old or New Testament.
2. Select John 1:1 to explore Greek and English word links in Study mode.
3. Select Genesis 1:1 to compare the Hebrew Masoretic Text and Greek Septuagint.
4. Try Exodus 28:36 with the Paleo-Hebrew display option.
5. Open **Charts** for Divine Names & Titles or Historical Jerusalem, or use the reader’s study tools to explore Scripture connections and statistics.

Select or hover over an aligned word to see its corresponding words in the other enabled layers. Manuscript images and some optional assets require internet access; the reader is designed to support offline use where practical, after required assets have been saved.

## From original text to English

Each source tradition has four independent, linked layers:

| Layer | What it shows |
|---|---|
| **Original** | The Hebrew, Aramaic or Greek source text |
| **Transliteration** | Original-language letter forms represented in Latin script |
| **Literal English** | English glosses in source-word order |
| **Direct English** | Readable English translated directly from the selected source tradition |

The Old Testament can show eight layers in parallel (MT and LXX). The New Testament offers its own four Greek-based layers. Occurrence-specific links preserve the connection between the source and English without forcing uncertain relationships or silently equating different verse numbering systems.

## Read the ancient manuscripts

| Manuscript | Language / tradition | Approximate date |
|---|---|---|
| Codex Sinaiticus | Greek New Testament | 4th century CE |
| Codex Alexandrinus | Greek Septuagint | 5th century CE |
| Leningrad Codex | Hebrew/Aramaic Masoretic Text | 1008–1009 CE |

These dates refer to the surviving manuscript copies, not the original composition of the biblical books. Manuscript crops may contain surrounding text, and available coverage and alignment precision vary. Photographs and third-party manuscript data have their own terms.

## Create your own Bible edition

**PDF** — choose a passage, book, testament or complete Bible; select reading, parallel or study-oriented presentation and available optional material. Export original-language and English layers with searchable text, appropriate typography, notes, references and source attribution.

**EPUB** — generate a reflowable EPUB 3 edition directly from Scripture rather than converting a PDF. Select MT- or LXX-based editions, including complete Bibles, with navigable contents, original-language text and optional study material. Sample and complete-Bible exports have passed EPUBCheck and independent EPUB.js rendering; physical e-reader compatibility is not certified.

## Sources and translation

- **New Testament:** SBL Greek New Testament (SBLGNT), with pinned STEPBible lexical and grammatical data.
- **Old Testament (MT):** the pinned Westminster Leningrad Codex / Open Scriptures Hebrew Bible source.
- **Old Testament (LXX):** the project's pinned Swete Septuagint edition, including its documented source-specific adaptations.

The standard reading sequence covers the 66 Protestant books. Native source-text differences and versification are preserved, rather than silently harmonized. Third-party text, manuscript photography, fonts, maps, speech models and audio retain their separate attribution and licensing requirements.

See the preserved [NT source notices](preservation/nt/NOTICE.md), [OT source pins](preservation/ot/docs/SOURCE-PINS.md), and [preservation guide](preservation/README.md) for details. Source and redistribution review remains an ongoing responsibility.

## Where we're going

- Interactive [biblical genealogy charts](https://github.com/darethehair/DirectBible/issues/17), including a comparison of Jesus's genealogies in Matthew and Luke.
- [Hebrew calendar and biblical festivals](https://github.com/darethehair/DirectBible/issues/18), with Old and New Testament references.
- [Historical Hebrew scripts](https://github.com/darethehair/DirectBible/issues/16) and optional period-appropriate script suggestions.
- Expanding Scripture connections, historical maps, manuscript coverage and live narration.
- Continued editorial review, accessibility and performance improvements.

These are planned or continuing tasks, not claims of completed features. See the [development roadmap](docs/DEVELOPMENT-ROADMAP.md) and [open issues](https://github.com/darethehair/DirectBible/issues).

<details>
<summary><strong>Technical documentation and verification</strong></summary>

| Document | Purpose |
|---|---|
| [Changelog](CHANGELOG.md) | Unified application release history |
| [Development roadmap](docs/DEVELOPMENT-ROADMAP.md) | Architecture principles, feature status and version policy |
| [Preservation guide](preservation/README.md) | Original source snapshots and authoring toolkit |
| [Unified private releases](docs/UNIFIED-RELEASES.md) | Historical verified local installer/update procedure |
| [Integration verification](https://github.com/darethehair/DirectBible/actions/workflows/reuse-readers.yml) | Build and integration checks |
| [Public deployment files](https://github.com/darethehair/DirectBible/tree/public-site) | Assembled GitHub Pages application |

DirectBible is the authoritative ongoing development baseline. The original project snapshots and source-reader versions are preserved independently. Verification protects source identity, native versification, reviewed English, occurrence-level alignment and editorial corrections. The older private deployment branch and installer documentation describe the historical preview workflow; the public reader is now the recommended entry point.

</details>

## Related projects

| Project | Purpose |
|---|---|
| [DGTBible](https://github.com/darethehair/DGTBible) | Original Greek New Testament study reader |
| [DGTBible-OT](https://github.com/darethehair/DGTBible-OT) | Original Hebrew/Aramaic and Greek Old Testament reader |
| [DGTBible-Audio](https://github.com/darethehair/DGTBible-Audio) | Recorded narration and personal narrator packages |

Created by Darethehair with assistance from ChatGPT.

<div align="center">

[**Open DirectBible →**](https://darethehair.github.io/DirectBible/)

</div>
