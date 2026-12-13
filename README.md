# DirectBible

**AI Direct Bible Translation (AIDBT)** — a unified original-language Bible study application for the Old and New Testaments.

## Preview access

- [Verified private deployment branch](https://github.com/darethehair/DirectBible/tree/private-preview) — assembled application files, not a running website.
- [GitHub Pages settings](https://github.com/darethehair/DirectBible/settings/pages) — hosting configuration. Pages hosting has not yet been verified or activated by this project workflow. Do not enable public hosting until redistribution permissions have been checked.
- [Build and integration verification](https://github.com/darethehair/DirectBible/actions/workflows/reuse-readers.yml).

Existing local preview installations can continue using `./update.sh <verified-commit-sha>`. The build caches pinned reader distributions, verifies their checksums, runs functional browser tests, and packages interface-only updates. Full archives and screenshot audits are available through manual workflow options.

## Scripture Connections roadmap

Planned bidirectional OT/NT links begin with verified explicit quotations, then historical references, allusions and interpretive connections. Each record will retain passage ranges, native versification, relationship type, source provenance and verification status. The comparison interface will distinguish Greek NT, Greek LXX and Hebrew/Aramaic MT readings. Existing correspondence mappings remain authoritative pending independent verification; external datasets will be attributed and checked before adoption. Static indexes will support offline use without runtime AI.

## Original projects

- [DGTBible (NT)](https://github.com/darethehair/DGTBible)
- [DGTBible-OT](https://github.com/darethehair/DGTBible-OT)

The integration project preserves these upstream repositories unchanged.
