# DirectBible development roadmap and permanent principles

DirectBible main is the single authoritative AIDBT development baseline. BibleDot owns ongoing linguistic/editorial work; application work must preserve those changes. Never replace newer data with old baselines. Use focused short-lived branches for disruptive changes and verified merges. Legacy projects are historical references or optional downstream readers, not authoritative inputs.

## Shipped in the public reader (verified v0.3.51)

- **Daily plan listening and narration scrolling** (v0.3.41): Play day opens exact scheduled ranges and advances after clean playback, retaining the available English narrator and speed. LXX-only days use LXX; parallel days use MT. Missing audio stops automatic advancement; reading completion stays manual. Native NT and OT narration keeps the spoken verse below the unified sticky controls. v0.3.42 opens Play day in Compact and preserves the exact scheduled range and paused audio across Compact/Chapter presentation changes. Physical tablet confirmation remains follow-up.
- **Genesis 1 MT prerecorded narration** (v0.3.39): 31 opt-in Direct English clips in the consented Darethehair synthetic voice, with streaming and explicit offline download. No voice-model download or LXX fallback. Superseded for ordinary listening by the complete v0.3.49 MT/NT streams; the pilot remains available as a legacy option. The v0.3.40 reader groups live and prerecorded narrators and allows paused witness switches using native verse correspondence.

- **Chronological OT reading and Bible plans** (v0.3.34): independent sourced passage order, 43 contextual groups and four explicitly undated groups, complete native MT coverage, and canonical or chronological daily plans for OT, NT and whole Bible. Preserves the legacy NT planner and progress. Existing MT/LXX mapping applies to display separately from the schedule. This is not a historical timeline or a composition-date catalogue. In v0.3.37, changing Scope opens day 1 immediately without clearing saved completion. v0.3.43 uses one calendar date button: selecting another date opens its reading, selecting the highlighted date again toggles completion, and checked dates retain a visible completion mark.

- **Compact reading and Charts** (v0.3.33): one text picker in both readers, separate from multi-layer Study/Chapter preferences, and a shared responsive card menu.

- **Great Isaiah Scroll**: independently selectable Hebrew witness alongside MT and LXX in Isaiah. Original, Transliteration, Literal English and Direct English, with occurrence hover links. The separate Isaiah 2:10 source-index gap is intentional. Optional photographs are provisional outside the approved Isaiah 1:2 pilot; preserve transcription and photograph provenance separately.
- **Charts**: Hebrew Calendar & Festivals with the interactive wheel; Genesis Genealogies; Matthew and Luke's Genealogies of Jesus with two explicitly proposed harmonizations; Kings & Prophets; Divine Names & Titles; Historical Jerusalem; Historical Scripts & Manuscripts; and OT Quotations in the NT. See [live examples in the README](../README.md#try-directbible).
- **Biblical History in World Context**: 163 sourced entries from the Bronze Age through Trajan, including competing Exodus proposals, Israel and Judah’s regnal chronology, prophets, Second Temple history and Roman/NT events. Seven synchronized lanes preserve shareable links, date guides and selection highlighting (v0.3.31). Desktop drag scrolling (v0.3.32) preserves date selection, native mobile swipes and vertical scroll, sticky lane labels, and keyboard navigation. v0.3.44 retains timeline focus on selection zoom and adds shareable custom date windows, zoom buttons, Ctrl+wheel and two-finger pinch. v0.3.45 adds drag/swipe date-window panning even when the chart fits, continuing beyond internal scrolling edges and via the keyboard.
- **Paleo-Hebrew**: reader presentation for Hebrew MT is available. The optional PDF/EPUB lettering projection embeds the existing OFL font and leaves Biblical Aramaic and Greek untouched. Period-based suggestions are still separate.

[Public changelog](https://darethehair.github.io/DirectBible/CHANGELOG.md) records the deployed version. Historical notes below describe the state at their stated dates, not current availability.

- **Recorded book audio packs (v0.3.46)**: witness-specific OT ZIP import, existing NT narrator ZIP import with current-text/audio playback checks, explicit storage confirmation, repeat-safe atomic OT replacement, and opt-in official download catalog. The separate [DirectBible-Audio release](https://github.com/darethehair/DirectBible-Audio/releases/tag/recorded-english-v1) now supplies all 39 MT and 27 NT books (31,152 verified recordings; 875 MB). Seven changed NT verses were re-rendered; all 66 uploaded archive digests match their verified local packages. Owner consent covers noncommercial listening and offline import of generated audio only. Legacy NT streams and Genesis 1 MT pilot remain functional. The ordinary playback path is now streaming in both Testaments (v0.3.49). LXX and Scroll prerecorded packs are not published.
- **Recorded book audio shortcut (v0.3.47)**: shared Recorded book audio shortcut selects compatible installed current-book narration or opens the book catalog and import controls. Explicit narrator changes, witness separation, legacy streams, and existing integrity checks remain intact.
- **Narration unification (v0.3.48, [issue #24](https://github.com/darethehair/DirectBible/issues/24))**: one narrator selector in both readers, explicit book download/ready/unavailable states, browser download and local import guidance, and fail-closed saved-live voice identity. Recorded-plan boundaries pause for an explicit compatible narrator rather than silently substituting; pause/resume, exact ranges, speech buffering and both reading widths passed locally and the bounded hosted gate passed. Actual owner's Android voice acceptance remains separate.

- **Recorded English streaming (v0.3.49)**: same primary recorded MT and NT narrator supports verified streaming verse by verse, using the new separate audio Pages site path. All 31,152 clips are published from checksum-pinned ZIPs without adding audio to Git history. Legacy streaming and saved audio/voice profiles remain; normal playback needs no manual archive import. Previously played clips can be cached; one-click whole-book offline saving and physical-device testing remain follow-up.

- **Recorded voice enhancement (v0.3.50)**: reversible local playback enhancement for Darethehair recorded MT/NT (default enabled; switch off for original sound). Gentle presence EQ, dynamics compression and limited loudness normalization are applied as clips are prepared; no recorded file, archive, voice profile or source text is rewritten. The owner confirmed enhanced speech works well on his slower tablet (2026-12-22); wider device testing remains follow-up.

- **Narration help and options cleanup (v0.3.51)**: update playback credits, group legacy and manually imported audio separately, make Offline audio explain streaming first, retain advanced import, and correct stale pilot labels. Whole-book one-click saving is still follow-up.

- **Saved voice deletion (v0.3.52)**: Delete a selected saved personal voice directly in both readers without recording/import consent; confirm its name, preserve other profiles and prerecorded audio, and stop playback if the deleted narrator is active. Desktop and phone-width browser verification passed.

## Active backlog: remaining scope only

- **Manage voices dialog exit**: in NT and OT, provide an obvious Done button for everyday voice management, including after import/export or deletion; keep Cancel/Discard for unfinished recording/review. Preserve confirmation and recording/import consent behavior. Bundle with the next routine release; no standalone build.

- **Narration storage and efficiency**: compare 24 kbps and 16 kbps Opus on representative passages before any LXX recording; judge intelligibility, vocal fidelity and actual bytes. Keep existing recordings intact, and do not transcode or regenerate the library without owner decision. Complete one-click whole-book offline saving without manual ZIPs and confirm physical-device performance.

1. **MT manuscript photographs**: highest-priority rights-dependent work. Attributed Leningrad folio links are live; inline photos, crops, offline copies and image exports are not cleared. Retain links until the exact image source and intended uses are confirmed.
2. **Readiness on real devices**: verify fresh mobile startup, interrupted offline update/rollback and ready-state accuracy. Check offline NT concordance with its 16.9 MB index and lower-memory audio separately. Existing mobile navigation, offline Scripture and native NT/OT search are not new feature tasks.
3. **OT atlas**: extend the shipped NT place and journey tools to an OT verse-to-place pilot; start with one well-sourced itinerary and label disputed sites and representative coordinates. Historical Jerusalem's c. AD 30 schematic is not an OT atlas.
4. **Historical chronology refinement**: refine source citations, offer alternative regnal models where supported, and integrate future verified historical additions when they improve comparison. The starter expansion is complete.
5. **Genealogy extensions**: retain the shipped Genesis branches (including a compact Table of Nations), separate MT/Swete lifespan chart and Matthew/Luke Jesus charts. Remaining: stable-ID searchable person profiles, explicit same-name/uncertain-identity handling, fuller descendant trees, Ruth 4 and 1 Chronicles 1–9.
6. **Jerusalem periods**: retain the c. AD 30 illustrative schematic. Add earlier period layers such as David/Solomon and Nehemiah and later pre-70 development only when sourced; keep indicative geography separate from surveyed claims.
7. **Script and research extensions**: Historical Scripts, manual Paleo-Hebrew MT display and optional font-embedded PDF/EPUB presentation are shipped; contextual, nonautomatic script suggestions remain separate. No additional DSS witness is integrated; any new pilot needs a cleared pinned transcription and mapped extant text, with photographs reviewed separately.
8. **Ongoing maintenance**: broaden verified Scripture relationships without rebuilding the existing graphical explorer or chapter/verse heatmap. Refine specific reported Isaiah photo alignment defects only; no blanket re-audit. Preserve core regression, rights, offline and publishing checks whenever shipping changes. Keep stable narration distinct from experimental voice coverage and licensing tasks.

9. **Manuscript restoration beyond cleared scopes**: the compact Alexandrinus index is restored. Keep the separate tentative page-range index, raw source files and image embedding/export outside that permission unless justified independently. Track Leningrad inline and personal-study export rights separately; retain attribution and source folio links where permission is unresolved.
10. **Experimental pronunciation and narration**: keep approved hosted voices and native live choices distinct. The pinned modern Greek Rapunzelina medium preset is restored; re-evaluate any other paused experimental presets individually against pinned model, voice/data terms, supported browser/device path and compatible alternatives. Do not replace previously cleared voices or imply full Hebrew/Aramaic production support.
11. **Release procedure follow-up (deferred)**: owner-only exceptional cold dispatch remains the approved path. Revisit autonomous cold approval only if a supported independent approval identity is available and the owner explicitly approves the infrastructure; do not weaken immutable release scopes or normal bounded reuse checks.
12. **Reading order refinement**: expand individual placements for historically attributable Psalms and prophetic passages when supported. Preserve broad-context and undated labels and exact native coverage. Repeat plan/device acceptance and keep older saved reading data compatible.

Restored, not pending: packaged offline terrain relief uses documented NOAA elevation data; keep existing attribution and offline regression checks.

Closed as feature delivery: 27 NT introductions and 260 NT chapter summaries; plain-keyboard transliteration search; calendar wheel and selected-month visibility; Genesis and Jesus genealogies and MT/Swete life bars; Kings & Prophets; graphical Scripture Connections and heatmap; manual Paleo-Hebrew MT presentation; Great Isaiah Scroll reader and hover-linked layers. Keep the limitations stated above rather than listing these features again as unstarted.

## Permanent principles

Preserve verified Scripture and occurrence-level alignment data; source-language identity and native versification are invariants. Maintain offline operation where practical and no runtime AI requirement for core reading. Support desktop, tablet and smartphone. Use consistent DirectBible/AIDBT branding. Keep accurate source attribution, licensing and revision provenance; no public redistribution before permissions review. Reuse verified code rather than unnecessarily rebuilding. Test features independently and together. Preserve executable tools, AI authoring instructions, linguistic decisions, failures and uncertainties in version control. Optimize verification without reducing linguistic scrutiny. Build from durable pinned inputs, not expiring CI artifacts or legacy repositories. A fresh assistant must be able to reconstruct and continue the project from documented procedures. Do not claim fresh translation reproducibility from deterministic compilation alone.

## Recovery and authoring

See preservation/README.md and the exact NT/OT snapshots. Read preserved AGENTS.md, translation standards, authoring and release workflows, chapter fixtures, source locks and incremental verification documentation. DirectBible editorial overlays and latest audit records supersede historical translations. Preserve the original source tree hashes and separate subsequent corrections. Keep both native MT and Greek editions independent; never force their versification to match. Require full gates on shared changes, new books and final releases, and exact certified predecessor proofs for incremental gates.

## Independence acceptance gate

Keep both original repositories intact as historical projects. Demonstrate independence through cold builds, all active verification workflows, clean installs, full updates, runtime feature checks with legacy access blocked, and verified backup recovery. Inventory external models, images, audio, map tiles and local manuscript research separately; preserve only where permitted. Historical Git refs and untracked/conversation-only materials require separate recovery. Keep private archives and source notices intact.

## Study references and historical Jerusalem

Charts includes Divine Names & Titles and Historical Jerusalem. The c. AD 30 city view is an original illustrative schematic with independently positioned site markers, major districts, valleys, Temple precinct and explicitly conjectural First/Second Wall routes. It omits the later Third Wall. Detailed source-map georeferencing, archaeological review and the David, Solomon, Nehemiah and pre-AD 70 layers remain future work. The schematic is not a surveyed reconstruction.

## Further genealogy work (original design dated 2026-12-16)

The following is the historical design record, not an active backlog. See the remaining genealogy scope above. The baseline Genesis branches, Table of Nations, MT/Swete lifespans and Jesus genealogies are already live.

- Genesis 4–5: Cain and Seth lines; Adam to Noah; distinguish people with the same names.
- Genesis 10–11: Noah's descendants (Table of Nations), Shem to Abraham, and family branches. Distinguish individual ancestors, peoples and eponymous names where the text warrants it.
- Genesis 19, 22, 25, 29–30, 35–36, 46: extend to Lot, Abraham's family, Ishmael, Isaac, Jacob/Israel, Esau and the tribes; include women and other family relationships attested by Scripture.
- Matthew 1:1–17 and Luke 3:23–38: side-by-side genealogies of Jesus, native order and source spellings, shared and differing branches (Solomon/Nathan), explicit textual statements and clearly labeled interpretive proposals. Do not assert that Luke is Mary's genealogy as a textual fact or silently fill Matthew's omitted generations.
- Compare MT and Swete LXX names, recorded begetting ages and lifespans, and textual differences (including the additional Cainan in the Greek post-flood tradition and Luke). Keep source-specific records independent and show variant or uncertain readings rather than silently harmonizing. Chronological diagrams must disclose assumptions; do not impose a creation date or treat all genealogies as exhaustive.
- Later extend to Ruth 4, 1 Chronicles 1–9, and other attested biblical genealogies.

Design: zoomable and collapsible family trees; aligned parallel genealogy view; searchable individual profiles with original-language spellings, transliterations, variant names, parent/child/spouse links where attested, and verse references; optional age/lifespan chart and timeline; mobile-friendly, offline-capable, and printable. Name meanings may be included as a separate, sourced field with disputed etymologies clearly labeled. Use stable person IDs, distinguish identical names and uncertain identities, retain source provenance per relationship, and verify the structured data against the pinned texts before publishing. No changes to translation data are implied by this study feature.

## Public feature reconciliation (2026-12-16)

Restored the previously unmerged Divine Names & Titles, historical Jerusalem schematic, and Paleo-Hebrew/MT script display. Main and public-site application shells were compared line by line after these changes; the only differing lines implement the intentional compressed NT chapter loader. Checked application feature, PDF prototype, verification and compression branches for unmerged changes; old PDF options are represented in the current publication interface, and older infrastructure experiments were not blindly merged. BibleDot's individual editorial branches were not audited as part of this application-feature reconciliation. The new study and script-display browser regressions are still pending execution on hosted CI. At the time Paleo-Hebrew was a presentation-only reader option; v0.3.19 adds PDF/EPUB support. Future releases should compare intended user-facing features and required licensed assets against the actual public-site tree, rather than assuming that all development branches were merged.

## Charts menu refinement (2026-12-16)

The independent graphical study-reference menu is named Charts (formerly Explore); existing Explore functionality elsewhere remains unchanged. Divine Names & Titles, Historical Jerusalem, genealogy and timeline charts belong here. Jerusalem selection is synchronized between markers and the location list, with a persistent gold halo and larger clickable hit area. The selected marker retains its established/uncertain center styling.

## Shareable navigation (2026-12-16)

Top-level fragment routes cover NT/OT passages, ranges, reading modes, Divine Names & Titles (individual entries), and Historical Jerusalem (individual locations). The shell uses native reader links internally, keeps the last passage preference and suppresses duplicate native fragment history entries. Future Charts should register with the same route system. Modal dialogs and transient tool states are not yet separate routes. Browser regressions for direct entry, selected chart locations, and chart Back/Forward were added; actual hosted browser execution remains pending.

## Application version and submission policy (2026-12-16)

The unified DirectBible shell has one authoritative semantic version in its directbible-version meta tag; title, welcome screen and both native reader subtitles derive from it. Source-reader versions remain independent. User-visible releases must increment the app version (patch: fixes; minor: features; major: breaking changes or intentional stable milestone), update CHANGELOG.md, and publish the same version on public-site. Use `python3 integration/version.py check` or `python3 integration/version.py patch --date YYYY-MM-DD --note "Description"` (minor/major likewise). Every GitHub submission report to Darren must explicitly state the resulting application version, including unchanged version for internal/documentation-only commits. Do not report publication complete until the Pages run succeeds; distinguish deployment and functional verification. Check public shell equivalence except the intentional compression adapter.

Every public release follows the [documentation and attribution checklist](../AGENTS.md#required-documentation-review-for-every-public-release).

## OT and NT reader parity

v0.3.20 introduced passage-based OT Listen: MT or LXX Direct English, LXX Greek, and experimental MT Hebrew. Modern Greek/Hebrew pronunciation is labeled. v0.3.23 adds the Great Isaiah Scroll’s Direct English as a separate Isaiah source; it never substitutes MT. Remaining work includes physical-device/offline acceptance, Biblical Aramaic audio, and optional playback within the plan page itself (v0.3.41 already plays the day through the native reader). Saved live English voice profiles can be shared or imported locally from either reader’s Manage voices dialog. The daily-plan mini calendar supports date navigation and completion without leaving the current day. Plan passage headings open the selected range in the reader for narration. Existing NT-specific plans are unchanged. v0.3.38 follows the displayed witness for default OT narration; explicit Read aloud selections remain available. OT live playback also matches the NT’s two-verse startup buffer and three-verse lookahead; sustained speed still depends on the device.

## Personal English narrator maintenance

v0.3.22 restores Live English chapter playback in the compressed unified NT reader and adds named saved voices to the NT playback selector. It keeps creation and management separate, loads models on Play, and asks before first substantial downloads for NT/OT live speech. No new model or corpus is added. Physical-device acceptance remains useful.

v0.3.23 opens the player directly from Listen and adds compact Play/Pause/Resume while reading controls are hidden. Personal English voices work in OT and NT, with simpler separate recording and local preview. Existing recorded NT voices stay separate.

v0.3.24 keeps the mini-player inside the reading column and reads the actual OT Compact chapter using the displayed passage’s exact native verse mappings, including where MT and LXX chapter numbers differ.

v0.3.25 moved audio controls to the reading toolbar and buffers one upcoming Old Testament verse. The New Testament keeps its existing audio queue.

OT and NT share narration panel styling, playback speed, verse stepping and progress. Starting with v0.3.27, both let you switch narrators while paused and resume the current verse. OT refreshes saved voices without replacing unchanged choices or interrupting an active dropdown. The sticky reading bar keeps Play/Pause visible even while the Narration panel is open and auto-scroll is active. Both readers now use the same Narration layout and Manage voices dialog, without replacing their playback engines. NT keeps its prerecorded catalog and imports; OT retains its own native witness and chapter selection.

