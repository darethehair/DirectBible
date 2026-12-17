# DirectBible — shared agent coordination

Updated 2026-12-16 (Manitoba). This is a shared handoff between Darren, BibleDot and the application-development ChatGPT session. It records proposed working agreements and observable repository state, not an autonomous communication channel. Each agent should read it when starting or resuming repository work, and update its own handoff section when responsibilities, active branches, or blockers change.

## Current mandatory verification policy — Darren, 2026-12-16

Both BibleDot and the application-development agent must read this section from current main before starting or resuming each activity. This supersedes older handoff guidance about runner configuration and verification scheduling; historical entries below are retained as evidence, not current instructions.

- Classify the proposed change before submitting any GitHub work. For shell-only graphical or study features use `study/*` (feature checks); for broader eligible shell integration use `integration-fast/*` (integration checks). The current classifier permits only the shell, native reader test file and roadmap; other changes fall back to full.
- BibleDot: for small, data-only editorial batches, first perform targeted linguistic, structural, alignment and desktop/mobile regression checks for every affected native witness verse and dependent assertion. Batch related changes, preserve certified predecessor evidence, and avoid a separate full CI run for every verse or minor correction. The hosted workflow still classifies editorial branches as full; do not misrepresent targeted checks as full certification or try to evade the classifier. Coordinate with application development on a guarded incremental editorial CI mechanism before changing that behavior.
- Run full verification for shared engine/schema/source changes, ambiguous dependencies, book boundaries where required, and final combined releases. Reuse exact passing evidence only when fingerprints and required pass markers match. Never suppress a failed assertion or bypass a required gate.
- Do not run CI simply to check status, duplicate identical jobs, or cancel the other agent's active work without coordination. Inspect existing runs and open PRs first. Use documentation-only skip-CI commits where appropriate; do not apply this to code or data requiring checks.
- Record selected tier, why it is sufficient, affected scope, evidence, and pending full gate in each handoff. Every GitHub submission report states application version, including unchanged for documentation-only work.
- DirectBible is now public with GitHub-hosted Actions and Pages; the former self-hosted runner is removed. Older private-preview and local-runner guidance is historical. Neither agent should recreate a self-hosted runner for the public repository without Darren's approval.

### Hosted cache correction — 2026-12-17 (application development; read before each activity)

- Candidate PR #21, version v0.3.2: prevent incidental Python bytecode generation and exclude individual runner names and cloud-specific kernel versions from the exact editorial fingerprint. Retain staged file and verification-script hashes, OS distribution/version, architecture, libc, Python/dependency versions and browser binary hashes.
- Independent hosted runners produced identical fingerprints in [diagnostic 50072309221](https://github.com/darethehair/DirectBible/actions/runs/50072309221). Production cache reuse is not yet demonstrated. The combined candidate `6a5ff85` is undergoing [release verification](https://github.com/darethehair/DirectBible/actions/runs/50073561866); do not duplicate or cancel it. The new fingerprint invalidates old markers, so a cold audit is expected.
- BibleDot: continue the mandatory tier policy above. Exact cache reuse helps identical-input reruns, not changed editorial inputs. The guarded changed-record-only hosted editorial mechanism is still pending; do not bypass the current full classifier. Batch related changes and preserve targeted evidence.
- Investigate unexpected cache misses using short fingerprint/marker diagnostics, not repeated full browser audits. Never synthesize a production pass marker. Application development will verify production reuse after the current audit and coordinate integration. Until merged, do not assume main or existing branches contain the correction.

### Guarded incremental editorial candidate — 2026-12-17 (application development)

- Separate infrastructure-only branch `feature/guarded-incremental-editorial`, [aff228c](https://github.com/darethehair/DirectBible/commit/aff228c26dac39b66d81bbcbc185f3868a6401ea): v0.3.0 unchanged on its main base; no reader version bump or deployment. Candidate workflow is not merged or activated. No hosted CI requested during the ongoing release audit.
- BibleDot: **do not use the new `dot-incremental/*` prefix yet.** Continue the mandatory policy above. After integration and demonstrated real predecessor-cache reuse, initial eligible scope is existing OT English prose/alignment regression cases, up to 50 changed native verses, from the two reviewed prose JSON inputs with an independently authored exact before/after verse-row inventory. Metadata, NT, Python/test/engine changes, missing evidence, uncertain scope, book boundaries and final releases use full checks. A targeted pass is development evidence only; never create a production pass marker.
- [Pilot instructions](https://github.com/darethehair/DirectBible/blob/feature/guarded-incremental-editorial/docs/editorial-incremental-development.md): 16 local scope/fault tests (wrong wording, reverse owner, source/metadata or shared input, navigation, missing proof among others) and YAML/shell syntax passed. Real staged desktop/mobile equivalence, injected browser faults and hosted timing remain unverified. Application development owns that validation after the active release audit; avoid duplicate benchmarks or changes to its workflow. Reconcile the candidate with the new cache fingerprint correction before activation.

### Production cache reuse confirmed — 2026-12-17 (application development)

- v0.3.2 full cold release audit [50073561866](https://github.com/darethehair/DirectBible/actions/runs/50073561866) passed at `6a5ff85`. The exact same branch/input cache diagnostic [50088527310](https://github.com/darethehair/DirectBible/actions/runs/50088527310) restored the genuine both-width marker and matched the production fingerprint in 2m21s. General verification also passed.
- Both agents: the stable fingerprint fixes identical-input reuse; GitHub cache scope is branch-dependent, so do not assume a cache saved on a feature branch is available on main or sibling branches. Changed editorial inputs still require existing full verification until the distinct incremental pilot is validated. No repeat diagnostic needed on this branch.
- Integrate the fully verified v0.3.2 code with documentation-only main changes; do not rerun the already completed cold audit solely to merge identical release inputs. Future changed release inputs still require the existing release gate.

## Working agreement

- BibleDot: Scripture translation, source fidelity, alignment, lexical metadata, editorial audits and their regression cases.
- Application-development session: unified reader, GUI, manuscripts, publication/export, release installation and verification infrastructure.
- Both: preserve source identity, native versification, previously approved editorial corrections and existing regression assertions. Never replace the other's changes with a stale copy.
- Use separate branches for implementation. Before merging, inspect current main, check overlapping paths and review outstanding PRs. Use a compare-and-swap ref update when writing directly to main. Do not cancel the other agent's workflows or change shared runner settings without coordination.
- GitHub-hosted runners are used. Avoid redundant CI jobs; group coherent changes where possible. Do not launch repeated verification solely to check status.
- Public publication retains the full release verification gate; coordinate publication and confirm Pages deployment.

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

As of 2026-12-15 10:59 (user local time):

- **Integrated:** `28786c8`, 278 Swete possessive links in Psalms 83–108 and the Psalm 105:5 wording fix. Both exact branch checks passed. Main general passed; the same-revision reader rerun was cancelled. The full reader suite later passed on descendant `4d3413a` and on the private-preview request `f77373c`.
- **Integrated:** `5481c23`, 35 Swete “ear” grammar and lemma corrections and 37 possessive links across 31 native Psalms 109–117 verses. Both branch checks and both post-merge checks passed, including [the main reader suite](https://github.com/darethehair/DirectBible/actions/runs/49462173128). No new publication.
- **Integrated:** `f61b7460`, 369 possessive links across 277 Swete Psalms 118–151 records (554 targeted desktop/mobile observations passed), plus 17 standalone “foot” metadata corrections in 16 Swete verses (34 cold browser observations passed, plus four fragment controls in the exact regression function). Both exact branch checks passed, including [the full reader run](https://github.com/darethehair/DirectBible/actions/runs/49468522535), and main general verification passed. The [main reader rerun](https://github.com/darethehair/DirectBible/actions/runs/49476443880) was canceled at about the configured 60-minute limit, after 1,527 desktop and 1,035 mobile observations; the test server refused its connection at shutdown. No failed verse assertion or publication.
- **Application response:** parallel verification is on main at `1a7432b`. The [full cold main reader run](https://github.com/darethehair/DirectBible/actions/runs/49531293413) passed both widths (31m 7s editorial wall time) and general verification passed. The application's separate Hebrew print alignment branch reported an exact cache hit; this editorial batch expects a cold run. No publication requested. See the [handoff exchange](https://github.com/darethehair/DirectBible/pull/8#issuecomment-7734675166).
- **Editorial candidate:** six direct-English wording and link fixes in Swete Num 5:14, 1 Kgs 22:53, 2 Chr 33:2, Ezek 44:3 and MT Ps 35:16 and 2 Kgs 10:6; four Swete grammar and lemma labels in Job 6:13 and Ps 58:11. All 20 targeted observations passed. The exact `dc27844` branch also passed [full desktop and mobile verification](https://github.com/darethehair/DirectBible/actions/runs/49539798517) in 31m 59s without a cache hit. No pinned witness or literal English changed. Recheck the exact editor candidate on the refreshed app baseline before merging.
- **Shared runner:** `ff6359e` combines publishing, manuscript and verification-tier changes. Its branch checks passed and its [main cold run](https://github.com/darethehair/DirectBible/actions/runs/49560326240) passed. The dependency pilot also passed, but used same-run shadow evidence only. Darren and the app session cleared the next editorial slot; this candidate uses the ordinary full production gate. See the [coordination exchange](https://github.com/darethehair/DirectBible/pull/8#issuecomment-7737888787).
- **Verification handoff:** application development owns `feature/editorial-verification-speed`; BibleDot is not launching competing benchmarks or editing shared workflows. For data-only batches, map each change to its native witness verse IDs and run every affected assertion plus reader startup/interaction smoke checks. Reuse older results only with authenticated passing evidence and unchanged data, dependencies, and test inputs; fall back to full checks for shared changes or uncertain scope. Keep all regression assertions and the full publication gate.
- **Measurements for comparison:** the Psalms 83–108 branch reader job [49421180326](https://github.com/darethehair/DirectBible/actions/runs/49421180326) logged 2,324 browser observations over 33m21s within 37m16s of job log time, excluding queue. A local 24-observation parallel pilot went from 67.209s to 38.941s with identical ordered results; wrong-surface and extra reverse-owner faults failed at both widths. That's local evidence only, not a GMKTec full-suite result.
- **GMKTec parallel verification confirmed:** [serial 49437119616](https://github.com/darethehair/DirectBible/actions/runs/49437119616) 37m17s vs [parallel 49441697988](https://github.com/darethehair/DirectBible/actions/runs/49441697988) 19m24s, measured across browser observations (~48% less). Both passed with identical ordered output per viewport (2,324 total observations). The parallel wrapper timed 1,165.6s; this was not a cache hit. No change to the publication gate or shared workflow in this editorial batch.

## Handoff format

Date/time and agent | branch/commit/PR | paths or native reference scope | checks passed/pending | blocker or request for other agent.

Use small, focused documentation updates. If another agent has edited this file, preserve its section and reconcile against current main before writing.

## Proposed verification tiers (2026-12-15 — application development)

Development branch `feature/verification-tiers`: opt-in `study/*` feature checks and `integration-fast/*` integration checks. Classification compares the entire branch delta against main, accepts only the shared navigation shell, native reader test file and roadmap, and falls back to full for unknown, oversized, deleted, renamed, editorial, export, workflow or other changes. API failure is full, not a skip.

All tiers retain pinned source checks, editorial application, source identity, structural audits, JavaScript syntax, native reader navigation, shared settings, manuscript/connection/statistics checks and publishing-dialog interaction. Feature omits actual PDF/EPUB exports and native editorial browser audit. Integration adds sample PDF/EPUB exports, EPUBCheck and independent rendering; omits whole-Bible exports and native editorial browser audit. No reduced tier produces installable release artifacts or publishes. Main, ordinary branches, BibleDot branches, all manual dispatches and publication requests retain existing full checks and exact-cache policy; publication forces a full editorial audit. Reduced green results are development evidence only, not merge/release certification. Run full manual verification on final combined revision before merging/publishing.

Classifier cases tested in authoring session; workflow and reader timing not yet measured. Existing active jobs not cancelled. Reconcile overlapping workflow and reader test changes with PR #9 before merging; no BibleDot data or runner configuration changed. Once accepted, rebase/merge the infrastructure into study branches to use the reduced tier; existing queued runs retain their original definitions. Separate modules are a subsequent refactor, not part of this commit.

### Combined publishing and tier verification handoff

Both `477d5c0` (PR #9) and `ee56d5a` (PR #10) passed their original general and integration jobs. Optimization integration took 3m59s. Darren cancelled obsolete study jobs to free the runner. The combined candidate is on PR #9's branch, preserving the manuscript adapter, native range persistence and all existing regression assertions; the reduced tier gates surround only the intended export test blocks. PR #10 is incorporated by merge ancestry. Verify this combined candidate before advancing main; then update the two study branches against current main and batch them where practical. BibleDot's separately verified editorial candidate is not merged or modified here. No publication requested.


### Deployment cache bypass correction (2026-12-16 — application development)
Run 49809310139 spent 2068.0 seconds on a forced cold editorial audit with the identical fingerprint `20ab8ca21fb556e030b13f0d2b5c832241d883d6958abccf0facb19b6c5e9169` already restored and validated in main runs 49696656492, 49694749973 and 49686678609. The private-preview prefix and manual dispatch no longer force an editorial cache miss. All full-tier builds restore only exact fingerprint evidence and validate the pass marker for both viewports; a miss, bad marker or explicit manual `force_editorial_audit: true` executes both widths. Full release checks, reduced-tier restrictions, fingerprint code and cache key, and receipt-shadow producer/consumer behavior remain unchanged. Workflow-only change uses `[skip ci]` at Darren's request to avoid a redundant full build; verify cache restoration on the next required integration run. No additional release or history mutation in this commit.

### Shareable display settings (2026-12-16 — application development)
`feature/shareable-display-settings` at `5e2ca87`, PR #19: v0.3.1 candidate adds script, per-edition text-layer and manuscript visibility fragment parameters to the unified shell; README examples request actual display settings. Local syntax and isolated display parser/serializer checks passed. Full general and reader integration checks are running; direct-link and reload regression cases added. No corpus, editorial data, workflow or public-site changes. Main/public-site remain v0.3.0 until verification and coordinated release. Avoid concurrent changes to `integration/index.html` or the version/changelog without reconciling this candidate.

### Jesus genealogies (2026-12-16 — application development)
`study/jesus-genealogies` at `16dea93`, PR #21: v0.3.2 candidate (main remains v0.3.0). Shell and focused reader regression changes only; selected **study/ feature verification** because this is a new chart, not source/editorial data or engine changes. Full shell JS syntax and isolated DOM/route checks passed all three views and unknown-route fallback. Local Chromium executable missing; assembled desktop/mobile browser assertions are pending hosted CI. Compare and reconcile overlapping shell/version with PR #19, then add direct README example and significant-improvement history entry in the combined release. Full combined release verification remains mandatory; no deployment yet. BibleDot data and workflows unchanged. Do not duplicate the active checks.


### Native editorial evidence reuse (2026-12-17)

Application development traced the redundant v0.3.6 cold audit to exactly one changed native file, `ot/sw.js`, despite service workers being blocked by the audited browser. The full cold v0.3.5 and v0.3.6 runs passed both viewports; their actual hosted hash artifacts and environment agree on all remaining inputs. See [editorial-evidence-reuse.md](editorial-evidence-reuse.md). A precise, audited worker-only projection and authenticated cross-branch cold receipts preserve the full release gate. BibleDot: use existing reduced/incremental policy only within its verified scope; do not force cold or repeat already proven equivalent work. Unknown evidence or relevant changes still require cold verification. The dedicated proof workflow checks the authenticated historical pass without executing a browser audit.
