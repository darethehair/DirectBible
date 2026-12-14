# DirectBible feature parity audit

Updated 2026-12-14 against main 25846d2. Imported NT 6c388d2280b9b4bb6b65ea8704588d548cedbdea and OT edc45dcd9c9eaa1b73f3e35df63eae6a16837652 are preserved locally. The existing reader-integration workflow already verifies startup, cross-testament lookup, native alignment, settings, numeric navigation, NT resume, PDF/EPUB, full native verse counts, notes and manuscript publication options. This checklist distinguishes implementation from runtime certification. Original repositories remain read-only.

## Interface and regression priorities

- [ ] Standardize NT-style modal tool bar: Appearance, Grammar, Word study; preserve the original native controls and handlers.
- [ ] Verify startup tiles, quick picker including exact verse selection, cancellation/resume, full canonical book list, native cross-testament lookup and unavailable-book feedback.
- [ ] Verify Study/Chapter/Compact/range, chapter and verse navigation at both ends, numeric grids, and chapter/range verse-to-Study actions including compact mode and mapped multi-verse cards.
- [ ] Verify actual manuscript rendering in study/range, both OT traditions, toggle placement below text, expanded scans, and uncovered-verse feedback.
- [ ] Verify native hover/tap alignment, word popups, grammar overlays/help, translation notes, concordance and navigation back to selected passage.
- [ ] Unify appearance control order, shared theme, width, font families and sizes; preserve independent Hebrew font and MT/LXX layers. Native control events must synchronize shared settings without overwriting unsupported preferences.
- [ ] Preserve reading mode, passage/range and tradition in resume; implemented in the current shell; dedicated chapter, compact and LXX-anchored parallel range resume tests added, passed on 2026-12-14 (run 49397548028).
- [ ] Provide unified copy/share links rather than bypassing the DirectBible shell; preserve deep links.
- [ ] Verify desktop/mobile, Firefox and Chromium, offline cache and incremental updater behavior.
- [ ] Replace original-app footer navigation with integrated navigation, retaining attribution and source/license links.

## Capability gaps in imported OT snapshot

NT reader-lab.html, gui-lab/reader.js and its script list expose the following capabilities with no equivalent OT reader interface in pilot/demo/index.html:
- [ ] Interactive statistics: the shared PDF publishing engine already calculates per-edition counts and ratios, including full Bible selections; shared interactive reader dialog implemented and verified (run 49404785158). Keep MT and LXX separate, and preserve native numbering.
- [ ] Listen: live and recorded narrators, playback and voice settings, offline audio and personal narrator import/export. Reuse existing engine, independently verify original-language pronunciation and device support.
- [ ] Plans: daily assignments, progress, scheduling, import/export. Extend catalog and preserve tradition-aware references.
- [ ] Explore: maps, timeline, chronological reading. Reuse verified data and UI, add OT-specific historical data before claiming coverage.
- [ ] Textual variants: evaluate source/licensing and actual relevant witnesses, rather than inventing equivalent OT annotations.

## Verification policy

Existing integration tests cover startup, cross-testament navigation, alignment presence, shared appearance bridge, numeric navigation, NT resume, mobile width, PDF/EPUB, full-corpus counts and independent EPUB rendering. The new focused OT resume tests block known legacy project URLs during core navigation; this is not an exhaustive offline or external-asset audit. They do not yet certify all native features above. Expand coverage alongside changes, exercise visible user controls and actual outcomes (not just DOM existence), and retain existing tests. No translation or original repository edits for GUI work. Separate cosmetic parity from genuine capability development. Avoid placeholder controls that imply a feature is operational.

## Intentional differences

OT parallel/single MT and LXX, language-specific grammar and typography, native versification, correspondence and manuscript sources remain intact. NT-specific historical/variant resources remain scoped accurately. NT is the visual baseline, not the sole data model.

## Dialog action usability — 2026-12-14

User testing in Firefox identified publishing controls that resembled plain text. The publishing dialog now has a distinct primary action, outlined secondary actions, Cancel and a labelled top-right close button, sticky header/footer and visible keyboard focus. The shared reader-tool close buttons, NT voice and geography close buttons, and Scripture Connections action class receive matching treatment. Automated checks cover publishing actions and the OT Appearance close button; full Firefox and other native dialog interaction checks remain outstanding. Inline Scripture token and verse controls are intentionally excluded from the action styling.
