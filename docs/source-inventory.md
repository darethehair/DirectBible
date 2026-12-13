# Source inventory — 2026-12-12

## Inspected sources
- [NT catalog](https://github.com/darethehair/DGTBible/blob/main/data/books.json): 27 books, name/slug/aliases.
- [NT John manifest](https://github.com/darethehair/DGTBible/blob/main/data/john/manifest.json): chapter/file/verse count records.
- [OT README](https://github.com/darethehair/DGTBible-OT/blob/main/README.md): 852/929 chapters, 26/39 books complete as reviewed experimental drafts; progress is a snapshot, not a certified import.
- [OT data contract](https://github.com/darethehair/DGTBible-OT/blob/main/docs/OT-DATA-SCHEMA.md): native opaque IDs, Unicode scalar offsets, component alignment, ketiv/qere, language hbo/arc/grc, many-to-many correspondence and explicit exclusions.
- [OT pilot reader](https://github.com/darethehair/DGTBible-OT/blob/main/pilot/README.md): generated bounded gzip arrays and corpus/index.json; exact reconstruction check; build via tools/split_preview_corpus.py.
- [OT source pins](https://github.com/darethehair/DGTBible-OT/blob/main/docs/SOURCE-PINS.md): WLC/OSHB, Swete, separate Old Greek Daniel witness, source-specific licenses. Rahlfs candidate excluded pending clearance.

## Integration decisions
Keep NT chapter JSON and OT native records intact. Build separate adapters to expose a shared catalog, passage selector, layer descriptors and occurrence identities. Keep OT correspondence independent from navigation order. Preserve component-level edges; never flatten Hebrew subword data into NT word-only links. Preserve native IDs including suffixes and reordered verses. No assumption that English verse numbering matches both sources.

## Import gates
Pin explicit Git commits; verify repository identity and clean checkout; inventory all input artifacts and SHA256 hashes; copy bytes without rewriting; preserve source certification or draft status and license metadata; verify output by rehashing. OT generated corpus packages require exact reproducibility or verified release provenance. Do not import unreviewed drafts as certified. Do not synchronize automatically. Do not copy source app service workers or deployment workflows unchanged.

## Outstanding
Inspect actual NT verse objects, OT compiled corpus index and build script, existing application entry points, service worker cache manifests and shared feature dependencies. Resolve exact source revision pins after inventory; no import yet. Review licensing before redistribution. This document is an initial inventory, not full dependency certification.
