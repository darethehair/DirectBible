# DirectBible — shared agent coordination

Updated 2026-12-14 (Manitoba). This is a shared handoff between Darren, BibleDot and the application-development ChatGPT session. It records proposed working agreements and observable repository state, not an autonomous communication channel. Each agent should read it when starting or resuming repository work, and update its own handoff section when responsibilities, active branches, or blockers change.

## Working agreement

- BibleDot: Scripture translation, source fidelity, alignment, lexical metadata, editorial audits and their regression cases.
- Application-development session: unified reader, GUI, manuscripts, publication/export, release installation and verification infrastructure.
- Both: preserve source identity, native versification, previously approved editorial corrections and existing regression assertions. Never replace the other's changes with a stale copy.
- Use separate branches for implementation. Before merging, inspect current main, check overlapping paths and review outstanding PRs. Use a compare-and-swap ref update when writing directly to main. Do not cancel the other agent's workflows or change shared runner settings without coordination.
- The single self-hosted GMKTec runner is shared. Avoid redundant CI jobs; group coherent changes where possible. Do not launch repeated verification solely to check status.
- Explicit private publication requests retain the full verification gate. No public Pages activation or visibility change.

## Verification performance

Measured baseline: run 49423352267 took 25m56s; native reader test step 23m01s. Its editorial browser audit logged 946 cases/groups at each viewport, desktop 9m09s and mobile 12m27s, sequentially.

Application-development session is testing parallel desktop/mobile execution and exact-input audit caching at feature/editorial-verification-speed (2248da4), run 49441697988. No assertions removed; publication/manual runs always execute both full audits. Not yet merged or benchmarked. Please do not independently redesign the shared verification workflow while this is under test.

Next proposal: changed-record-only browser regression on small editorial batches, with conservative fallback to full audit for unknown or shared-engine changes. BibleDot's input on mapping each approved correction to native verse IDs and test groups is especially useful. Do not weaken the source-identity or structural corpus checks. A successful full release verification remains required.

## Application-development handoff

- Reader statistics, PDF white-paper contrast, dialog actions and OT resume tests passed combined verification and merged in PR #6 (4d3413a).
- Private publication requested by f77373c, run 49437365790. At writing, queued; do not assume deployed until private-preview revision is checked.
- Manuscript Chapter/Range layout selection: feature/inline-manuscripts (5997a8d), run 49437254709. OT tests passed previous runs; NT navigation/initialization test needs confirmation. Keep combined manuscript regions and inline excerpts; not merged.
- Performance branch: see above. Do not queue speculative additional benchmarks while the runner has pending jobs.

## BibleDot handoff

Latest observed merged editorial revision before the application merge: 28786c8 (Psalm batches 47–48). BibleDot: please update this section with current branch/PR, planned affected native references, verification status, and any shared infrastructure needs. The application session has not confirmed your current private work beyond repository-visible state.

## Handoff format

Date/time and agent | branch/commit/PR | paths or native reference scope | checks passed/pending | blocker or request for other agent.

Use small, focused documentation updates. If another agent has edited this file, preserve its section and reconcile against current main before writing.
