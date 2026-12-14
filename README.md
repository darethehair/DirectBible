# DirectBible

**AI Direct Bible Translation (AIDBT)** — a unified original-language Bible study application for the Old and New Testaments.

## Preview access

- [Verified private deployment branch](https://github.com/darethehair/DirectBible/tree/private-preview) — assembled application files, not a running website.
- [GitHub Pages settings](https://github.com/darethehair/DirectBible/settings/pages) — hosting configuration. Pages hosting has not yet been verified or activated by this project workflow. Do not enable public hosting until redistribution permissions have been checked.
- [Build and integration verification](https://github.com/darethehair/DirectBible/actions/workflows/reuse-readers.yml).

The unified installer/updater candidate is documented in [Unified private releases](docs/UNIFIED-RELEASES.md). It installs the entire verified application and corrected Scripture corpus, not only the shell. Private publication requires an explicit staging workflow option or a commit-triggered private preview request; no public hosting is enabled. Existing preview users should bootstrap with the new verified installer rather than the old shell-only updater. Full archives and screenshot audits are available through manual workflow options.

## Scripture Connections roadmap

Planned bidirectional OT/NT links begin with verified explicit quotations, then historical references, allusions and interpretive connections. Each record will retain passage ranges, native versification, relationship type, source provenance and verification status. The comparison interface will distinguish Greek NT, Greek LXX and Hebrew/Aramaic MT readings. Existing correspondence mappings remain authoritative pending independent verification; external datasets will be attributed and checked before adoption. Static indexes will support offline use without runtime AI.

### Connection explorer visualizations (planned)

- Whole-Bible canonical connection arcs, with selectable book filters.
- Interactive OT/NT book network weighted by indexed connection counts, with drill-down to references and four-layer comparisons.
- Chapter and verse connection-density heatmaps, optionally integrated with the number grids.
- MT/LXX/NT quotation relationship diagrams distinguishing verified textual correspondence from editorial interpretations.
- Lightweight offline SVG graphics, also suitable for future PDF export.

### PDF export (implemented; merged and verified)

Export the selected passage and chosen layers, connections, comparisons, manuscripts, maps, timelines, notes and statistics. Use appropriate original-language typography, page breaks, page numbers, source and license attribution at the end, creation date, application version and underlying Scripture revisions. Support portrait and landscape layouts and searchable text.

### Native EPUB export (implemented; merged and privately published)

Generate reflowable EPUB 3 editions directly from the same Scripture selection and document assembly engine as PDF export, without PDF conversion, server processing or runtime AI. Support passages, books, testaments and complete MT/LXX-based AIDBT Bible editions; selectable original-language and English layers, optional book introductions, chapter summaries, translation notes and indexed Scripture connections; navigable book/chapter contents, internal verse links and footnote return links. Preserve Unicode Greek, Hebrew and Aramaic, native versification, right-to-left text, source editions, licensing, Scripture revisions and modest project attribution. Five actual downloads, including both full Bibles, passed strict EPUBCheck 5.4.0 and independent EPUB.js rendering. Physical Calibre, Kobo and Kindle compatibility has not been certified. EPUB is a reflowable reading edition, not a fixed double-column PDF replica.

### Connection searches

In the preview from v0.2.12, enter a full book name (e.g. Matthew or Genesis), NT / New Testament, or OT / Old Testament in the normal Scripture search field to open the indexed connection list without rendering the full text. Dedicated browser verification of these broad searches remains outstanding. Candidate counts describe the current partial inventory, not exhaustive coverage.

## Original projects

- [DGTBible (NT)](https://github.com/darethehair/DGTBible)
- [DGTBible-OT](https://github.com/darethehair/DGTBible-OT)

The original projects are historical baselines, not authoritative development inputs. See [permanent roadmap and principles](docs/DEVELOPMENT-ROADMAP.md) and [preserved source and authoring toolkit](preservation/README.md).
