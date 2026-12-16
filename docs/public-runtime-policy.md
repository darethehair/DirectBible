# Public runtime packaging policy — candidate, not authorization

The inventory at docs/public-preview-inventory.json describes the old private-preview snapshot; do not approve it for release. Main commit 9522886 adds verified per-chapter gzip compression, replacing 260 numbered NT JSON files with .json.gz files and adding nt-compression-provenance.json. Generate a fresh exact-byte inventory from the final verified staged tree, after editorial and compression adapters. Require 260 gzip files, no numbered plain JSON chapter files, and SHA-256 agreement with decompressed chapter provenance. Keep all nonchapter runtime metadata.

## Candidate exclusions
The prior snapshot contains 766 files (33034665 bytes) under nt/baseline/, nt/data/authoring/, nt/data/sources/, nt/scripts/ and nt/streaming-lab-src/. These are candidates for removal from the deployed runtime, not deletion from the development repository. Review source-distribution and license obligations separately. Verify links, service-worker install, and runtime requests against the reduced package; retain or replace any required public notices. Remaining nt/docs files need individual review.

## Do not exclude entire lab directories
Confirmed live runtime dependencies: nt/live-greek.mjs imports pronunciation-lab/verses.mjs and starts pronunciation-lab/engine.js. nt/gui-lab/pocket.js opens streaming-lab/index.html and links streaming-lab/licenses/. The NT service worker explicitly precaches pronunciation assets. Keep the dependency closure of approved features, including worker, WASM, models, licenses and credits. If terms do not permit a feature, disable its entry points and remove its precache dependencies together; do not silently ship an incomplete feature. Review experimental models separately. Source-level grep is not proof of complete dependency closure.

## Remaining release gates
- Reconcile current staged files, licensing, font and Jerusalem feature status with actual main; avoid stale audit branch overwrites.
- Generate public credits and exact approved manifest only after all rights decisions, including external audio/model/map/manuscript resources.
- Test reduced runtime online and offline, cold installation and cache migration, NT/OT reading, links, statistics, narration, manuscripts, geography and export. Preserve existing full verification at publication boundary.
- Do not activate public hosting until rights and hosting gates pass.
