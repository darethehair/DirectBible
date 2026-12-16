# DirectBible development roadmap and permanent principles

DirectBible main is the single authoritative AIDBT development baseline. BibleDot owns ongoing linguistic/editorial work; application work must preserve those changes. Never replace newer data with old baselines. Use focused short-lived branches for disruptive changes and verified merges. Legacy projects are historical references or optional downstream readers, not authoritative inputs.

## Roadmap (2026-12-14)

1. Complete OT import: done; editorial correction continues.
2. PDF publishing: merged and verified; practical print/device inspection outstanding.
3. Preservation and infrastructure independence: original NT/OT trees and reader/source inputs merged into main; independent corpus audit passed; runtime dependency audit outstanding.
4. Unified application and corrected corpus installation/update: implemented and verified in the release workflow; real-device cache/update testing outstanding.
5. Native reflowable EPUB: implemented, merged and privately published; all five actual exports passed strict EPUBCheck and EPUB.js rendering, including full MT and LXX Bibles. Physical e-reader checks remain optional.
6. Scripture connections and graphical explorers: partial; expand verified relationships, arcs, networks, heatmaps.
7. Manuscript viewer consolidation and coverage: partial; retain source provenance, geometry and uncertainty.
8. Maps and historical timelines: NT existing, OT extension pending.
9. NT/OT feature parity: statistics, concordance, lexical interfaces, manuscripts and shared settings.
10. Live Greek/Hebrew/Aramaic narration: experimental, device and pronunciation tests required.
11. Interface and performance: ongoing.
12. Comprehensive integration/regression testing: required throughout.
13. Optional one-way legacy reader synchronization after independence: never reintroduce upstream dependencies.

## Permanent principles

Preserve verified Scripture and occurrence-level alignment data; source-language identity and native versification are invariants. Maintain offline operation where practical and no runtime AI requirement for core reading. Support desktop, tablet and smartphone. Use consistent DirectBible/AIDBT branding. Keep accurate source attribution, licensing and revision provenance; no public redistribution before permissions review. Reuse verified code rather than unnecessarily rebuilding. Test features independently and together. Preserve executable tools, AI authoring instructions, linguistic decisions, failures and uncertainties in version control. Optimize verification without reducing linguistic scrutiny. Build from durable pinned inputs, not expiring CI artifacts or legacy repositories. A fresh assistant must be able to reconstruct and continue the project from documented procedures. Do not claim fresh translation reproducibility from deterministic compilation alone.

## Recovery and authoring

See preservation/README.md and the exact NT/OT snapshots. Read preserved AGENTS.md, translation standards, authoring and release workflows, chapter fixtures, source locks and incremental verification documentation. DirectBible editorial overlays and latest audit records supersede historical translations. Preserve the original source tree hashes and separate subsequent corrections. Keep both native MT and Greek editions independent; never force their versification to match. Require full gates on shared changes, new books and final releases, and exact certified predecessor proofs for incremental gates.

## Independence acceptance gate

Keep both original repositories intact as historical projects. Demonstrate independence through cold builds, all active verification workflows, clean installs, full updates, runtime feature checks with legacy access blocked, and verified backup recovery. Inventory external models, images, audio, map tiles and local manuscript research separately; preserve only where permitted. Historical Git refs and untracked/conversation-only materials require separate recovery. Keep private archives and source notices intact.

## Study references and historical Jerusalem

Explore now includes Divine Names & Titles and Historical Jerusalem. The c. AD 30 city view is an original illustrative schematic with independently positioned site markers, major districts, valleys, Temple precinct and explicitly conjectural First/Second Wall routes. It omits the later Third Wall. Detailed source-map georeferencing, archaeological review and the David, Solomon, Nehemiah and pre-AD 70 layers remain future work. The schematic is not a surveyed reconstruction.
