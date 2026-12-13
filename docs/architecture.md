# DirectBible architecture

**Application:** DirectBible  
**Translation:** AI Direct Bible Translation (AIDBT)

## Goals
Unify the existing DGTBible NT and DGTBible-OT reading experiences while preserving their original translations, textual traditions, certification evidence and source attribution. Build independently of Bibledot's ongoing OT work. No competing Bible project code, prompts, translations or designs are needed.

## Source boundaries
- NT: darethehair/DGTBible; SBLGNT-based Greek corpus.
- OT: darethehair/DGTBible-OT; Hebrew/Aramaic MT and Swete Greek LXX corpora.
- Import from explicitly pinned, reviewed revisions. The source repositories remain authoritative for translation editing.
- Preserve source bytes, hashes, native verse IDs, alignment tokens and certification records. Never silently normalize or rewrite protected translations.
- Track provenance, rights, attribution and review status per imported component. Public deployment requires a source-license review.

## Data contract
Canonical selection uses book, tradition, native chapter and verse, with separate correspondence records supporting zero, one or multiple targets. Do not assume equal MT/LXX verse counts or force one-to-one mappings. Store token positions and language per occurrence, with explicit handling of Hebrew/Aramaic transitions. Keep original script, transliteration, direct English, literal order and notes distinct. Missing metadata and incomplete books must be visible rather than fabricated.

## Architecture
Static offline-capable PWA, initially based on the mature NT reader. Shared catalog and data-access adapters for NT, MT and LXX; language-specific alignment, morphology, dictionary, pronunciation and rendering adapters. Derived indexes remain separate from protected data. Lazy-load per-book and chapter assets; avoid giant single JavaScript files. Cache versioned manifests and invalidate coherently.

## Integration sequence
1. Inventory exact source layouts, application dependencies, licensing and certified revision boundaries.
2. Build read-only import and verification tooling; prove deterministic imports and source-byte preservation.
3. Establish unified catalog and native-versification navigation; pilot John and a completed OT book, plus Daniel for language-switch testing.
4. Port existing reader functionality; add parallel MT/LXX layout and RTL support.
5. Integrate lexical study, statistics, manuscripts, geography, timeline, audio and offline support behind explicit capability flags.
6. Expand with completed OT imports as Bibledot publishes reviewed revisions.
7. Run full functional, cross-browser, mobile, offline, source-integrity and performance checks before any public release.

## Acceptance gates
No protected source modifications; no regression in NT features or lexical baseline; independent native verse counts; verified correspondence mapping; explicit unavailable states; deterministic asset generation; provenance for each edition; no interference with existing deployment workflows. Existing applications remain available until the unified replacement is verified.

## Scope
Architecture draft, not a working application. No automatic source synchronization or deployment is authorized by this document.
