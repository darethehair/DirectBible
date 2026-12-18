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

## Planned: Biblical genealogy explorer (2026-12-16)

Add an interactive, searchable Genealogies study reference under Explore, using the actual DirectBible source editions and clickable Scripture references. Initial scope:

- Genesis 4–5: Cain and Seth lines; Adam to Noah; distinguish people with the same names.
- Genesis 10–11: Noah's descendants (Table of Nations), Shem to Abraham, and family branches. Distinguish individual ancestors, peoples and eponymous names where the text warrants it.
- Genesis 19, 22, 25, 29–30, 35–36, 46: extend to Lot, Abraham's family, Ishmael, Isaac, Jacob/Israel, Esau and the tribes; include women and other family relationships attested by Scripture.
- Matthew 1:1–17 and Luke 3:23–38: side-by-side genealogies of Jesus, native order and source spellings, shared and differing branches (Solomon/Nathan), explicit textual statements and clearly labeled interpretive proposals. Do not assert that Luke is Mary's genealogy as a textual fact or silently fill Matthew's omitted generations.
- Compare MT and Swete LXX names, recorded begetting ages and lifespans, and textual differences (including the additional Cainan in the Greek post-flood tradition and Luke). Keep source-specific records independent and show variant or uncertain readings rather than silently harmonizing. Chronological diagrams must disclose assumptions; do not impose a creation date or treat all genealogies as exhaustive.
- Later extend to Ruth 4, 1 Chronicles 1–9, and other attested biblical genealogies.

Design: zoomable and collapsible family trees; aligned parallel genealogy view; searchable individual profiles with original-language spellings, transliterations, variant names, parent/child/spouse links where attested, and verse references; optional age/lifespan chart and timeline; mobile-friendly, offline-capable, and printable. Name meanings may be included as a separate, sourced field with disputed etymologies clearly labeled. Use stable person IDs, distinguish identical names and uncertain identities, retain source provenance per relationship, and verify the structured data against the pinned texts before publishing. No changes to translation data are implied by this study feature.

## Public feature reconciliation (2026-12-16)

Restored the previously unmerged Divine Names & Titles, historical Jerusalem schematic, and Paleo-Hebrew/MT script display. Main and public-site application shells were compared line by line after these changes; the only differing lines implement the intentional compressed NT chapter loader. Checked application feature, PDF prototype, verification and compression branches for unmerged changes; old PDF options are represented in the current publication interface, and older infrastructure experiments were not blindly merged. BibleDot's individual editorial branches were not audited as part of this application-feature reconciliation. The new study and script-display browser regressions are still pending execution on hosted CI. Paleo-Hebrew is a presentation-only reader option; PDF/EPUB export of this script is a future enhancement. Future releases should compare intended user-facing features and required licensed assets against the actual public-site tree, rather than assuming that all development branches were merged.

## Charts menu refinement (2026-12-16)

The independent graphical study-reference menu is named Charts (formerly Explore); existing Explore functionality elsewhere remains unchanged. Divine Names & Titles, Historical Jerusalem and future genealogy and timeline charts belong here. Jerusalem selection is synchronized between markers and the location list, with a persistent gold halo and larger clickable hit area. The selected marker retains its established/uncertain center styling.

## Shareable navigation (2026-12-16)

Top-level fragment routes cover NT/OT passages, ranges, reading modes, Divine Names & Titles (individual entries), and Historical Jerusalem (individual locations). The shell uses native reader links internally, keeps the last passage preference and suppresses duplicate native fragment history entries. Future Charts should register with the same route system. Modal dialogs and transient tool states are not yet separate routes. Browser regressions for direct entry, selected chart locations, and chart Back/Forward were added; actual hosted browser execution remains pending.

## Application version and submission policy (2026-12-16)

The unified DirectBible shell has one authoritative semantic version in its directbible-version meta tag; title, welcome screen and both native reader subtitles derive from it. Source-reader versions remain independent. User-visible releases must increment the app version (patch: fixes; minor: features; major: breaking changes or intentional stable milestone), update CHANGELOG.md, and publish the same version on public-site. Use `python3 integration/version.py check` or `python3 integration/version.py patch --date YYYY-MM-DD --note "Description"` (minor/major likewise). Every GitHub submission report to Darren must explicitly state the resulting application version, including unchanged version for internal/documentation-only commits. Do not report publication complete until the Pages run succeeds; distinguish deployment and functional verification. Check public shell equivalence except the intentional compression adapter.

## Mobile v0.3.7 release handoff (2026-12-18)

- The repaired candidate is [`d415a46bb3e0ab542652f3d2c7c249f4f155882e`](https://github.com/darethehair/DirectBible/commit/d415a46bb3e0ab542652f3d2c7c249f4f155882e) on `study/mobile-chapter-navigation-repair`, one commit based on `79b256d6b259caadb65e420e6e8452b5c1440440`. Review and promote by that exact SHA, not the older head of [PR #23](https://github.com/darethehair/DirectBible/pull/23). The candidate app is v0.3.7; main and the published site remain v0.3.6. The published source branch `public-site` is `0f95993d00a0c207c12dfbfc3b56ce700d81cd15`.
- [Fast verification 50296946026](https://github.com/darethehair/DirectBible/actions/runs/50296946026/attempts/1) passed at the exact candidate SHA on its first attempt, with one [job 155140962104](https://github.com/darethehair/DirectBible/actions/runs/50296946026/job/155140962104) in 4m23s. That is feature-tier development evidence, not a full release pass. Nothing in this documentation-only handoff changes the app, workflow blobs, candidate, or published site.
- Before promoting or publishing: obtain separate owner approval for **Existing reader integration** on the exact intended release SHA. Check for valid exact-input evidence; use `full` only with eligible evidence and `cold` only with explicit authorization for a new audit. Do not fall back silently. Require a successful full release gate and verify the artifact's source SHA, redistribution inventory and public release gate before a separately approved `public-site` update. No merge, dispatch, cold audit, or publication is authorized by this handoff.
- Keep the performance patch (007) and manuscript geometry patch (009) separate from this release candidate. Neither is covered by its fast verification.
