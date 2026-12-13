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

## Architecture — reuse-first decision, 2026-12-12
The latest mature NT GUI is the visual and functional foundation. Import existing NT application modules and the compiled OT reader, preserving their tested implementation, data, assets, credits and regression suites. Initially retain separate native engines in isolated namespaces behind a shared navigation shell; consolidate only when behavior parity is demonstrated. The standalone DirectBible prototype is an integration experiment, not the production reader foundation. Retain its verified import tooling and tests.

## Integration sequence
1. Stage complete existing reader distributions from pinned source revisions or verified build artifacts in private CI. Preserve bytes and provenance; exclude deployment credentials and upstream deployment workflows.
2. Run existing reader regression suites and capture a feature baseline. Include the latest NT reader-lab interface, not just the legacy reader.
3. Build a thin shared navigation and settings bridge, keeping native engines intact initially. Adapt paths, service-worker scope, storage keys and deep links explicitly.
4. Bring OT presentation into the mature NT visual system incrementally; use existing renderer, correspondence, highlighting and lexical logic rather than recreating them.
5. Reuse existing manuscript, maps, timeline, statistics, narration, audio and offline modules. Generalize only when required by the second testament. Preserve explicit unsupported states.
6. Import the final reviewed OT snapshot when available; retain independent MT/LXX versification and protected files.
7. Run source regression suites plus combined navigation, browser, mobile, offline, provenance and performance checks before public release.

## Acceptance gates
No protected source modifications; no regression in NT features or lexical baseline; independent native verse counts; verified correspondence mapping; explicit unavailable states; deterministic asset generation; provenance for each edition; no interference with existing deployment workflows. Existing applications remain available until the unified replacement is verified.

## Scope
Architecture draft, not a working application. No automatic source synchronization or deployment is authorized by this document.
