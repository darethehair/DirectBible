# DirectBible developer handoff

**Candidate v0.3.72 (not deployed):** 82 reviewed MT/LXX native records, including 17 stray suffix annotations, 81 explicit grammatical particle annotations, and three visually print-confirmed Greek transcription records (Deut 28:20, Jer 51:14, Ezek 33:2). Direct English and prerecorded audio unchanged. Local 4,821 records across 16 exact affected shards passed occurrence and preservation checks; full cold verification requires separate owner approval. Also restores Alexandrinus retrieval via the same facsimile’s official IIIF cropped-image service, with explicit fallback and loading/error handling. [Evidence](editorial-audits/76-literal-annotations-and-print-errata.md).

**Shipped v0.3.71 (December 25):** unified NT/OT passage-list input and Quick picker with mixed-Testament references, grouped Verses navigation, native witness correspondence, order/deduplication, shareable URL and explicit partial coverage. Shared reading-plan/chronological entry points and reading-mode controls. [Exact source](https://github.com/darethehair/DirectBible/tree/7267048d8cc15096b8f51575c0c6e404782f19cf), tree `9a7cc5cb8e89c94413007a8da393eaa878b1ae49`; [bounded verification](https://github.com/darethehair/DirectBible/actions/runs/51818058233) passed in 14m29s (identical native/editorial evidence reused, final desktop/mobile and selective/full offline checks passed). Initial run 51815304356 failed selective-offline lookup; the repaired grouped lookup consumes only checksum-verified cached resources when disconnected, including compressed NT chapters, without network fallback. Fifteen native resolver cases plus deterministic offline resource regression passed. No original, literal or Direct English data, voice or audio changed. [Public bytes](https://github.com/darethehair/DirectBible/tree/9ffb81105559c899dbd52b2a61f3fc5051f7477a), tree `e5fb57b287e4e407347a953eaea85531baac11a8`; [Pages](https://github.com/darethehair/DirectBible/actions/runs/51820438052). All 3,389 public files reconciled, both native workers explicitly preserved and 587 dependency proofs checked. Physical-device and existing-profile update coverage remain scoped follow-up.

**Shipped v0.3.70 (December 25):** shared root passage-copy affordance and labels in both readers, whole-Bible versus current-reader word-study distinction and native-worker publication safeguard. [Exact source](https://github.com/darethehair/DirectBible/tree/9f1e408ef60f4fd9c673a3e36338aff92ab638e3), [bounded gate](https://github.com/darethehair/DirectBible/actions/runs/51808059545) passed in 14m55s with reused authenticated editorial evidence, six prerequisite tests and final desktop/mobile both-reader clipboard/reload/word-details bridge checks; offline tests passed. Both workers and all 587 referenced native dependencies authenticated; 2,155 offline inventory records checked against exact gated or verified predecessor bytes. No new cold audit, Scripture or recording changes. [Public commit](https://github.com/darethehair/DirectBible/tree/213d738783b0a6beb822abc2128baf659c80e441) and [Pages deployment](https://github.com/darethehair/DirectBible/actions/runs/51810669648) verified; all 3,389 public file blobs match expected tree. Actual live Chrome verified John 3:16 and Genesis 1:1, common tools, OT local-to-whole-Bible search bridge, all six Immanuel matches across 55,400 native verses, and exact HTTPS bytes for the changed root assets and both native workers. Broader predecessor-installed Firefox/Chromium upgrade coverage, remaining reading-plan and study-control parity and arbitrary mixed-Testament passage lookup are the next compatible batch.


**Shipped v0.3.69 (owner approved December 25):** shared whole-Bible Word Study / Concordance covering 55,400 native records (23,213 MT, 22,958 LXX, 7,939 NT, 1,290 Scroll); exact search/phrase/identity, witness filters, native result links and aligned word details, verified partial offline coverage and independent search-index download. Native local occurrence details retained. Batch 70 reviewed LXX verse corrections, including 45 upstream-delta verses (47 title occurrences) and six residual verses (seven title occurrences, two restored printed words) confirmed directly against Swete print; no prerecorded audio changes, source inputs preserved. [Upstream comparison](editorial-audits/72-swete-upstream-comparison.md) and [full follow-up evidence](editorial-audits/73-swete-title-print-batch.md). [Residual source review and the reading-plan repair](editorial-audits/74-swete-residual-titles-and-plan-binding.md). The first exact run stopped before cold verification; the repaired run passed the cold/editorial and EPUB/narration checks but failed at a later offline dialog transition. The owner has approved reuse of that exact authenticated native audit, not the failed release or offline test. [Recovery evidence](editorial-audits/75-v69-late-failure-recovery.md). The owner-approved exact successor passed bounded verification and Pages publication. Live browser acceptance confirmed both the corrected verse and the six-result whole-Bible search. A separate Firefox cached-upgrade discrepancy remains open. Leningrad remains paused pending rights affirmation.

**Start here when taking over development.** This is a navigation and recovery guide, not a second specification or permission to publish. The current [AGENTS.md](../AGENTS.md), [coordination and mandatory CI policy](AGENT-COORDINATION.md), [roadmap](DEVELOPMENT-ROADMAP.md), rights records, and exact release workflow take precedence. Historical notes remain useful evidence, not instructions to resume an obsolete deployment. The project owner must approve new cold audits, new external communications, changes to release safeguards, and disputed-source publication.

## 1. Identify the authoritative checkout

DirectBible is a static unified study application for the AI Direct Bible Translation (AIDBT). It preserves independent Hebrew/Aramaic MT, Swete Greek LXX, and Greek NT editions with native verse IDs, correspondence, aligned original/transliteration/literal/direct layers and editorial evidence. The Great Isaiah Scroll is an additional independent witness. There is no required server-side AI for normal reading.

**Snapshot checked 2026-12-25 UTC; live v0.3.71.** Read the current [README](../README.md) and [public changelog](https://darethehair.github.io/DirectBible/CHANGELOG.md) again before choosing a base.

| Ref/evidence | Exact snapshot and role |
|---|---|
| Default main, before this release documentation synchronization | [f15557d02b9ae0b7971533bbd50081f56f37b826](https://github.com/darethehair/DirectBible/commit/f15557d02b9ae0b7971533bbd50081f56f37b826), shared baseline and coordination; main shell/changelog remains older (v0.3.6). This is not the current application source by itself. |
| Verified application source (v0.3.71) | [Exact source](https://github.com/darethehair/DirectBible/tree/7267048d8cc15096b8f51575c0c6e404782f19cf), tree `9a7cc5cb8e89c94413007a8da393eaa878b1ae49`, [bounded gate](https://github.com/darethehair/DirectBible/actions/runs/51818058233), 14m29s, exact native editorial reuse. |
| Previous verified application source (v0.3.70) | [Exact source](https://github.com/darethehair/DirectBible/tree/9f1e408ef60f4fd9c673a3e36338aff92ab638e3), tree `9ae174f55529d332c372f07273f4573ea40d8464`, [bounded gate](https://github.com/darethehair/DirectBible/actions/runs/51808059545), 14m55s, previous native editorial evidence reused. |
| Current public-site v0.3.71 | [Exact public commit](https://github.com/darethehair/DirectBible/tree/9ffb81105559c899dbd52b2a61f3fc5051f7477a), tree `e5fb57b287e4e407347a953eaea85531baac11a8`, [Pages](https://github.com/darethehair/DirectBible/actions/runs/51820438052), 3,389 blobs. |
| Previous public-site v0.3.70 | [Exact public commit](https://github.com/darethehair/DirectBible/tree/213d738783b0a6beb822abc2128baf659c80e441), tree `5ee6462323668e274adc60c53806b8be8694d0cf`, [Pages](https://github.com/darethehair/DirectBible/actions/runs/51810669648); 3,389 verified file paths; both exact native workers retained. |
| Previous verified application source (v0.3.69) | [Exact source](https://github.com/darethehair/DirectBible/tree/12b35fedb56e62abd5d9394b17417f8320220ea6), tree `996c934077d852349112f477a6a1189d2d139457`, [bounded gate 51799097397](https://github.com/darethehair/DirectBible/actions/runs/51799097397), first attempt, 16m 27s, authenticated previous editorial audit reused. |
| Previous corrected public-site v0.3.69 | [Exact corrected public commit](https://github.com/darethehair/DirectBible/tree/ef5b930d8409c83cf30bd05ee3628f4352d05e71), tree `75e3dc579444a02e4a63072eedbf03fd10527a12`, [Pages deployment](https://github.com/darethehair/DirectBible/actions/runs/51804624468); 3,389 verified file paths. Parent e4e5807afe213c09a443cbfff2d1fad7afe28384 was the initial verified publication; one exact worker restored. |
| Previous verified application source (v0.3.68) | [80b6f06150dab65d588dd0c744cca70b4375bd4b](https://github.com/darethehair/DirectBible/tree/80b6f06150dab65d588dd0c744cca70b4375bd4b), tree `2d8f4f299d4617ecdd80de4376c3685d134ec058`, immutable `release/full/<SHA>` branch. Parents: previous verified source `cb0fb5e4e00c1d16828cefa5e22619f4186bb88e` (v0.3.67) and trusted main `f2fcdb2c7ec3e0e14d4a9ec9e7a3ce6295832855`. [Exact full gate](https://github.com/darethehair/DirectBible/actions/runs/51707850152) passed in 14m 50s; native editorial evidence reused, no cold audit. |
| Previous assembled public-site (v0.3.68) | [a82dbed7fd9c5f7b81e8e5bf10c15baed61522aa](https://github.com/darethehair/DirectBible/tree/a82dbed7fd9c5f7b81e8e5bf10c15baed61522aa), tree `e5b1ac055a53abf2cac5fabc04da224ee3248c28`; predecessor `6dcc8a72ebb379e8ffaedcd457f16c004591c0c1`. [Pages deployment](https://github.com/darethehair/DirectBible/actions/runs/51710162378) passed; all five changed live files matched expected bytes, 3,279 file blobs retained. Desktop/mobile gate and disconnected atlas checks passed. |
| Preserved upstream sources | [Preservation guide](../preservation/README.md): NT `6c388d2280b9b4bb6b65ea8704588d548cedbdea`, OT `edc45dcd9c9eaa1b73f3e35df63eae6a16837652`. Immutable historical inputs, not active app sources. |

Previous v0.3.69 release: source `12b35fedb56e62abd5d9394b17417f8320220ea6`, tree `996c934077d852349112f477a6a1189d2d139457`, [owner-dispatched exact bounded gate 51799097397](https://github.com/darethehair/DirectBible/actions/runs/51799097397) succeeded in 16m 27s, reusing the authenticated completed native editorial audit from run 51792552741; all remaining reader, EPUB, narration, offline and packaging checks passed. Public-site `e4e5807afe213c09a443cbfff2d1fad7afe28384`, tree `e5387bccda015961d40cc52d06705c909e9f2cfb`, [Pages 51802046352](https://github.com/darethehair/DirectBible/actions/runs/51802046352) passed. All 160 changed/added public blobs matched expected Git hashes, 39 superseded corpus shards were removed, the complete 3,389-path tree matched, and live critical files matched the gate inventory. Live Chromium displayed the corrected Numbers 10:33 and returned six Immanuel results with complete 55,400-record coverage. The owner confirmed corrected text in Chrome and Firefox private browsing; the existing Firefox profile still showed old verse data while displaying v0.3.69 “Up to date”. Non-destructive release/cache consistency is an open regression, not a missing source correction. No recordings changed. Preserve private voices/settings and prior verified offline files. No new cold verification or unauthorized external contact.

Publication follow-up: the original public tree omitted the already-gated native OT worker `ot/sw.js` because it was not a final-stage adapter change or root-inventory member. Its old cache identity and 39 superseded shard URLs explained the existing Firefox profile displaying old Numbers 10:33 with v0.3.69 “Up to date”; Chrome and Firefox private browsing showed the corrected text. The exact tested worker was independently reconstructed and authenticated against successful gate artifact 17854730770 (SHA-256 `7de8976b13450302436716d769d9791df79959b85b6118b74d7cffc31100016d`; all 197 data dependencies present). Only this file changed in [corrected public-site ef5b930](https://github.com/darethehair/DirectBible/commit/ef5b930d8409c83cf30bd05ee3628f4352d05e71), tree `75e3dc579444a02e4a63072eedbf03fd10527a12`; [Pages 51804624468](https://github.com/darethehair/DirectBible/actions/runs/51804624468) succeeded and ordinary live HTTPS matched the gated worker hash at 15:10 UTC. No new source, app build, corpus or recordings, and no user data clearing. At 15:12 UTC the owner confirmed that restarting normal Firefox after the worker restoration resolved the stale verse; no profile clearing was requested. Broader predecessor-upgrade regression tests remain follow-up. Future publication must enumerate and authenticate separately all changed pre-final-stage prerequisites (including both native service workers), verify each worker’s referenced corpus-index/shards, and exercise a predecessor-installed upgrade on both readers in Chromium/Firefox where practical; a fresh browser smoke or a root version label alone is inadequate.

Main and the verified application source intentionally have different histories. Do not copy main's older reader over the live app. Before new work, reconcile the current verified source with latest main (including documentation/editorial changes) in a separate working branch, check protected input and workflow trees, and preserve both lineages. Never edit or push to an existing immutable release ref. Public-site is an assembled runtime, not the authoring checkout. A successful verification run alone is not deployment.

### Discover current and in-flight work (read-only)

- Read [README](../README.md), [coordination](AGENT-COORDINATION.md) and [roadmap](DEVELOPMENT-ROADMAP.md); inspect [branches](https://github.com/darethehair/DirectBible/branches), [Actions](https://github.com/darethehair/DirectBible/actions), [open PRs](https://github.com/darethehair/DirectBible/pulls), and [issues](https://github.com/darethehair/DirectBible/issues). Verify exact commits and job conclusions rather than treating branch names, timestamps or older messages as proof.
- From any directory, with Git and optionally authenticated GitHub CLI (use locally configured credentials, never put them in files):
```sh
git ls-remote https://github.com/darethehair/DirectBible.git \
  refs/heads/main refs/heads/public-site 'refs/heads/release/full/*'
gh run list -R darethehair/DirectBible --limit 20 \
  --json databaseId,headSha,headBranch,status,conclusion,workflowName,createdAt
gh pr list -R darethehair/DirectBible --state open
gh issue list -R darethehair/DirectBible --state open
```
- Inspect each active queue status (queued, in_progress, pending, requested, waiting), exact source SHA, prior successful evidence, and current collaborator checkpoint; a quiet queue is a snapshot, not a lock. At this snapshot all five were empty. v0.3.68 passed and deployed; no newer candidate is known at this checkpoint. Check actual Actions/head status before new work. Never infer another collaborator is idle from absence of public runs: check the latest coordination record and ask if uncertain.

## 2. Local setup, serving and source map

**Read-only live snapshot preview:** the following Git/loopback commands use the known public deployment directly. Use a new directory; this is not a recovery build. The exact commands are derived from repository layout and existing HTTP fixtures; a fresh-machine execution of this complete walkthrough is deferred.

```sh
git clone --single-branch --branch public-site --filter=blob:none \
  https://github.com/darethehair/DirectBible.git directbible-live
cd directbible-live
git checkout --detach a82dbed7fd9c5f7b81e8e5bf10c15baed61522aa
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000/ (choose a free port if occupied; do not stop another server). This serves a static verified snapshot; external assets may need network, and a fresh browser has different local storage from the deployed origin. Avoid file://, which breaks fetching and secure-context behavior. The local origin must stay the same to retain browser storage during local updates.

**Development checkout:** choose a fresh directory.
```sh
git clone --filter=blob:none --single-branch --branch main \
  https://github.com/darethehair/DirectBible.git directbible-src
cd directbible-src
SOURCE=80b6f06150dab65d588dd0c744cca70b4375bd4b
git fetch --no-tags origin "refs/heads/release/full/$SOURCE"
git checkout --detach "$SOURCE"
git status --short
python3 integration/version.py check
```
For new development create a distinct working branch and reconcile latest main before editing. Check the current ref rather than blindly reusing the dated SHA in this example. The exact verified source [workflow](https://github.com/darethehair/DirectBible/blob/80b6f06150dab65d588dd0c744cca70b4375bd4b/.github/workflows/reuse-readers.yml) is the executable local staging recipe; do not run historical private-preview deployment commands.

**Toolchain as specified by the current workflow:** Linux/Ubuntu 24.04 hosted runner, Git, Python 3.12+ (standard-library integration scripts), Node with npm, curl/unzip/sha256sum, supported Chromium OS libraries, Java 17 Temurin for EPUBCheck. The workflow logs Python and Node versions but does not explicitly pin their patch versions; record actual versions, browser binary identity and environment rather than claiming a fully locked workstation image. Node Playwright 1.56.1 and Python Playwright 1.56.0 intentionally differ. Install browser dependencies by the administrator only if missing; no workflow sudo or privileged runner. Use a disposable source worktree/environment: 
```sh
python3 --version; node --version; npm --version
npm install --no-save --no-package-lock playwright@1.56.1 epubjs@0.3.93 jszip@3.10.1
npx playwright install chromium
python3 -m venv .venv
.venv/bin/python -m pip install playwright==1.56.0
.venv/bin/python -m playwright install chromium
```
No package-lock file is intentionally generated by these CI installs. EPUBCheck **5.4.0**, SHA-256 `33350c61038e71dfb3d45a76aed04bf5481e6d5500cb780f6e98db8bbd15a28c`, is obtained and checked exactly as specified by the release workflow. Model, font, geographic and witness pins are separate (see section 5). No global package upgrade required.

| Active path (verified source unless stated) | Purpose |
|---|---|
| `integration/index.html` | Actual unified app navigation, chart UI, common controls and reader adapters; top-level source `index.html` is an earlier prototype, not the deployed entry. |
| `preservation/reader-baseline/nt/`, `.../ot/` | Byte-pinned distributable inputs verified by `preservation/verify-inputs.py`. Never patch these to implement presentation changes. `preservation/nt/`, `preservation/ot/`, `preservation/ot-source-inputs/` hold historical authoring materials and source files. |
| `integrated/nt/reader-lab.html` + `nt/gui-lab/reader.js`, `nt/gui-lab/player.generated.js`; `integrated/ot/index.html` + `ot/reader.mjs` | Actual embedded native readers. NT standalone `nt/index.html` and `nt/audio-player.js` are separate entry points; verify both when changing shared behavior. |
| `integration/editorial-inputs.json`, `integration/*corrections.json`, `integration/apply-editorial.py` and `verify-source-identity.py` | Approved corrections; follow native IDs, evidence and scope, preserve immutable inputs and exact source tokens. See [editorial audit replay](editorial-audits/REPLAY.md). |
| `integration/inline-manuscripts.py`, `stage-isaiah-scroll.py`, `stage-ot-startup.py`, `stage_public_rights_fallback.py` | Apply checked adapters and rights-gated staging; preserve source provenance. |
| `integration/compress-nt-release.py`, `install-source-pinned-phonemizer.py`, `pin-streaming-model.py`, `stage-stream-adapter.py` | Final NT compression, stream/model pinning and credits; preserve actual native and standalone paths. |
| `integration/offline/stage-offline.py` + `prepare-core.py`, `normalize_published.py`, `integration/pronunciation/` | Final-stage offline and pronunciation adapters, inventory and receipt; changes in this phase require final-byte tests, not only pre-staging reader tests. |
| `integration/epub.mjs`, `integration/fonts/`, `integration/public-credits.html` | Export generation, bundled OFL font and required credits. |
| `integration/isaiah-assets/`, `integration/public-relief/` | Cleared Scroll derivatives and NOAA relief; see rights records before expansion. |
| `integration/release.py`, `integration/public-release-gate.py`, `integration/build-public-package.py` | Manifest and installer verification; separately approved allowlisted public artifact gate. Do not publish the whole source tree. |

**Stage a disposable local reader** (mirrors the relevant exact workflow steps; not a claim of a newly executed clean build). Use a fresh worktree where `integrated`, `pinned-original` and `offline-update` do not exist; the hardlinked snapshot is protected by atomic replacement in stage scripts. Never delete a pre-existing working tree.
```sh
set -e
if [ -e integrated ] || [ -e pinned-original ] || [ -e offline-update ]; then
  echo 'Use a fresh worktree; staging paths already exist' >&2
  exit 1
fi
python3 preservation/verify-inputs.py
mkdir integrated
cp -a preservation/reader-baseline/nt integrated/nt
cp -a preservation/reader-baseline/ot integrated/ot
cp integration/index.html integration/epub.mjs integrated/
cp -a integration/fonts integrated/fonts
python3 integration/audit-connections.py
python3 integration/audit-divine-names.py
cp -al integrated pinned-original
python3 integration/apply-editorial.py pinned-original integrated
python3 integration/verify-source-identity.py pinned-original integrated
python3 integration/inline-manuscripts.py integrated
node --check integrated/nt/app.js
node --check integrated/ot/reader.mjs
```
Pre-stage native tests belong here. For the final offline website, follow the exact workflow order after those checks: `python3 integration/compress-nt-release.py integrated`, `python3 integration/install-source-pinned-phonemizer.py integrated`, `cp integration/public-credits.html integrated/credits.html`, `python3 integration/pin-streaming-model.py integrated`, then `python3 integration/offline/stage-offline.py integrated offline-update`. Full workflow also produces provenance, reports, checks, release manifest, verified installer exercise and artifacts. Inspect the script's inputs/permissions before any retrieval of external assets. Staging and serving are not approval to distribute it. The final package is separately checked against the existing public inventory and rights exclusions.

## Required OT/NT parity review

The active [parity matrix](feature-parity.md) records actual implementation paths, prior and current test evidence, deliberate witness-specific differences, and gaps. Review it for each applicable change and follow its permanent release checklist. Include final-staged-root parity assertions for any final adapter changes and both-reader regression evidence before publication; sync the matrix and docs only through the approved quiet-queue procedure. A historical unchecked checklist item is not a new task if current evidence proves it shipped.

## 3. Test matrix and admission

Run only the locally relevant checks first and report *actual* duration; no implied CI submission. Commands below run from verified source checkout unless noted. [Current full workflow](https://github.com/darethehair/DirectBible/blob/80b6f06150dab65d588dd0c744cca70b4375bd4b/.github/workflows/reuse-readers.yml), [fast workflow](https://github.com/darethehair/DirectBible/blob/80b6f06150dab65d588dd0c744cca70b4375bd4b/.github/workflows/verify-fast.yml), [general workflow](../.github/workflows/verify.yml) and [import audit](../.github/workflows/import-audit.yml) are canonical for exact environment/arguments. Do not use a local pass as a substitute for an authorized release.

| Check | Command/scope | Timing and important prerequisites |
|---|---|---|
| Docs/version | `python3 integration/version.py check`, inspect changed local links, live/candidate examples and version | Lightweight/offline, no build; current main version can differ from live. No version bump for docs-only. |
| General | `python3 -m unittest discover -s tests -v` and `node --test tests/*.test.mjs` | Fast lane caps each at 25s; ordinary general job capped 10m. Local baseline timing not measured in this documentation pass. |
| Input/structural | `python3 preservation/verify-inputs.py`; the two audits and editorial identity steps above | Hashes all required local inputs; fast workflow stage has 1m cap. Changed-source import audit separately required; avoid repeating unrelated checks. |
| Actual native browser | `DIRECTBIBLE_TEST_LEVEL=feature node integration/readers.test.mjs` (requires `DIRECTBIBLE_URL` pointing at staged reader); default/full or integration as exact gate specifies | Fast lane test timeout 130s; use both viewports, native source/route and existing regression assertions. Chart, calendar, connections, Scroll and family test helpers are imported by this runner, not necessarily standalone scripts. |
| Full native/editorial | `integration/editorial-verification.py` fingerprint and exact-evidence workflow; native/editorial browser suite on authenticated inputs and both widths | Python Playwright 1.56.0. Exact reuse only under normal release; historical cold browser times 3462–3501s ([evidence notes](editorial-evidence-reuse.md)). No local or hosted cold run for this documentation assignment. |
| PDF/EPUB | Browser exports in full reader suite; `python3 integration/verify-epub.py /path/to/generated.epub`; exact EPUBCheck 5.4.0 workflow, `node integration/epub-render.test.mjs` | Java 17; exports in `DIRECTBIBLE_EPUB_DIR`. Full checks whole Bible MT and LXX plus samples. Independent rendering uses pinned JS dependencies. No separate fresh-workstation timing measured. |
| Streaming narration | `node integration/streaming-replacement.test.mjs` after compression, phonemizer install and pinning | Real English/Hebrew synthesis, optional model downloads; controlled routing is not personal voice acceptance. |
| Final offline + pronunciation | `node integration/offline/offline-browser.test.mjs`; `node integration/offline/model-files.test.mjs` as focused check | Final staged app, exact required assets, update/recovery, recorded book playback and final pronunciation adapter checks. Test through both native readers. |
| Manifest/installer | `python3 integration/release.py manifest integrated --revision "$SOURCE"` then `python3 integration/release.py verify integrated --revision "$SOURCE"`; exact offline archive install exercise per workflow | Verification does not authorize publication. Actual full v0.3.68 gate and installer exercise passed. |

The verified HTTP fixture avoids accidentally hitting a different local server:
```sh
# From the staged source checkout, in a new Bash subshell.
(
  export RUNNER_TEMP="$(mktemp -d)"
  export DIRECTBIBLE_EPUB_DIR="$(mktemp -d)"
  source integration/ci-http.sh integrated
  DIRECTBIBLE_TEST_LEVEL=feature node integration/readers.test.mjs
)
```
The fixture handles its server lifecycle and uses a free loopback port. For manual local serving use `python3 -m http.server 8000 --bind 127.0.0.1 --directory integrated`. Review stage prerequisites by test tier, never claim feature-tier proof of omitted export/editorial/production checks.

**Admission rules are binding:** read [current coordination](AGENT-COORDINATION.md#authorized-ci-runtime-lanes) before any submit. Fast is first-attempt `study/**` push, exact `[verify:fast]`, eligible whole diff and current main, 5-min hosted job cap. No unsupported fallback. Full reuse-only is owner-authorized immutable `release/full/<exact SHA>`, exact terminal `[verify:full]`, current main ancestor and identical workflow tree, quiet queue, exact authenticated evidence, 20-min cap. Owner-only explicitly approved cold dispatch to exact SHA has 90-min cap. No automatic cold or retries, no stale rerun, no weakening or synthetic receipt. Prior fast success about 4 minutes; v0.3.66 full 16m46s, v0.3.67 full 13m22s, v0.3.68 full 14m50s (run elapsed), not wall-clock guarantees. Queue and deployment are separate.

Before promotion check exact head/run and all required steps, artifact identity and digests, unchanged editorial fingerprints where applicable, final-stage receipt, complete old/new file map, rights and only intended diffs. Use the expected previous public-site ref with a non-forced update. Wait for successful Pages job; verify every changed public file against expected SHA-256 plus high-value actual native and mobile routes. Record source/candidate, public artifact, gate and deployment separately. Main docs are synchronized only after confirmed live and quiet queue, via narrow docs-only `[skip ci]`. A Git API ref failure is not grounds to change the gate: the verified v0.3.67 replacement commit/tree was transferred by a checked Git bundle; inspect actual ref before any retry and require the intended exact owner-approved source and tree. No forced updates. A directory-independent temporary bare checkout can verify and import a bundle and ordinary non-force push the exact ref; it is not a release mechanism without the same admission checks.

## 4. Current checkpoints and reconciliation

- **Project owner** sets scope, public rights, publication approval and physical-device acceptance. **BibleDot** maintains coordinated source/editorial and application work, exact release/checkpoints and pending private candidates; **ChatGPT application/editorial collaborator** reviews and contributes patches against current source. Consult the [shared coordination record](AGENT-COORDINATION.md) and [roadmap](DEVELOPMENT-ROADMAP.md) before assigning work; do not infer unrecorded local drafts are available. Current verified milestone is v0.3.68; v0.3.66 historical Jerusalem and optional pronunciation profiles are included. No new build for this guide.
- **Actionable follow-up:** physical-device and offline acceptance, expansion of atlas coverage and wider genealogical identities, period-based scripts. The v0.3.68 OT Atlas first installment and Christ endpoint filtering are live; source errata must undergo a distinct source-identity review and gate before any corpus edit.
- **Blocked:** Leningrad remains the highest unresolved launch objective; active online-display deployment on hold pending source rights affirmation. Current public behavior is credited folio/source links only. Existing local geometry and preliminary UI are useful, but not publication evidence. Continue other compatible work; research independently as authorized, no disputed photos, no Russian institutional contact or other external inquiries without explicit approval. [Current research log](LENINGRAD-RESEARCH-LOG.md) and [rights reassessment](LENINGRAD-RIGHTS-REASSESSMENT.md) take precedence over historical rights assessments.
- **Editorial:** use the [issue register](editorial-audits/issue-register.json), [replay](editorial-audits/REPLAY.md) and [preserved OT checkpoint](../preservation/ot/CHECKPOINT.md), not expired CI artifacts or chat-only instructions. The original translation is complete in scope but review continues; the selected integrity check and source errata findings are recorded separately; no text change authorized or published in v0.3.68. Verify latest collaborator checkpoint before touching overlapping corpus or reader files.

### Open issue/PR reconciliation (read-only, 2026-12-24)

Nine open issue-list entries, comprising four standalone issues and five PRs. This is a status crosswalk to live features, not a merge/close recommendation based on patch equivalence. Compare exact diffs against current source, verify any remaining distinct requirements, and obtain approval before closing or merging older PRs.

| Entry | Current evidence and remaining scope |
|---|---|
| [#24 narration](https://github.com/darethehair/DirectBible/issues/24) | Core unified selection, direct per-verse recorded streaming, downloadable verified books, saved voices, offline/live preparation and later UX fixes shipped v0.3.48–v0.3.67. Device-specific saved voice identity, network/recovery and parity acceptance still deserve real-device follow-up; no silent voice substitution. |
| [#18 calendar](https://github.com/darethehair/DirectBible/issues/18) | Interactive Hebrew calendar/festivals shipped; use current reader routes and historical date-uncertainty labels. Defect-driven refinement, not an unstarted feature. |
| [#17 genealogies](https://github.com/darethehair/DirectBible/issues/17) | Genesis, Matthew/Luke and v0.3.67 scoped Families & People (1,295 profiles/designations, 1,434 typed claims) live. Wider tribal trees/identities and fuller Table of Nations remain possible extension; compare witness-specific relationships. |
| [#16 scripts](https://github.com/darethehair/DirectBible/issues/16) | Historical Scripts chart, manual Paleo-Hebrew presentation and optional PDF/EPUB embedded font shipped. Date-aware suggestions remain separate. |
| [PR #23 mobile nav](https://github.com/darethehair/DirectBible/pull/23) | The original v0.3.7 problem was addressed, later unified sticky navigation supersedes older design. Compare regression coverage, do not merge obsolete shell. |
| [PR #20 history](https://github.com/darethehair/DirectBible/pull/20) | Changelog, roadmap and mandatory docs review now active. Original proposed optional history-note tool is not in the current `version.py`; assess separately rather than claiming exact feature merged. |
| [PR #19 shareable settings](https://github.com/darethehair/DirectBible/pull/19) | Shared routes/preferences are live, with later extensions and regression tests. Avoid merging stale shell/version. |
| [PR #14 history and credits](https://github.com/darethehair/DirectBible/pull/14) | Historical audit evidence useful; current scoped rights records and public credits supersede earlier runtime decisions. Exact old PR equivalence and full history restoration are not established. |
| [PR #8 timeout coordination](https://github.com/darethehair/DirectBible/pull/8) | Historical handoff retained; current mandatory bounded gate/exact-evidence policy supersedes earlier runner guidance. No old workflow reactivation. |

## 5. External assets and clean recovery

Inventory source pins, licenses and **actual uses**. Not all source materials may be mirrored or exported. A license to view an ancient manuscript is not a license to redistribute its photograph. See the [current release component-rights register](https://github.com/darethehair/DirectBible/blob/80b6f06150dab65d588dd0c744cca70b4375bd4b/docs/COMPONENT-RIGHTS.json), [public credits](https://darethehair.github.io/DirectBible/credits.html), [preservation guide](../preservation/README.md), [NT notices](../preservation/nt/NOTICE.md), and [OT source pins](../preservation/ot/docs/SOURCE-PINS.md). Historical preliminary audits and [release resolution](https://github.com/darethehair/DirectBible/blob/80b6f06150dab65d588dd0c744cca70b4375bd4b/docs/RELEASE-RIGHTS-RESOLUTION.md) record decisions at their dates; use current scoped records, not old instructions to enable disputed assets.

| Asset | Recoverable/public source and gap |
|---|---|
| Scripture, morphology, alignment, corpus | Pinned WLC/OSHB, Swete, SBLGNT/STEP records and compiled NT/OT reader inputs in preservation; `input-checksums.json` and native source pins authenticate data. Preserve exact native versification and explicit licenses; do not claim deterministic rebuilding regenerates authored translations. |
| Great Isaiah Scroll | Pinned ETCBC DSS TF 2.0 and local aligned source+1,335 approved derivatives, separate source/photo rights. [Staged rights register](https://darethehair.github.io/DirectBible/isaiah-scroll/rights-register.json) and [integration notes](https://github.com/darethehair/DirectBible/blob/80b6f06150dab65d588dd0c744cca70b4375bd4b/integration/isaiah-assets/INTEGRATION.md). Original photo and intermediate column set are not bundled; exact derivatives scoped to approved reader use; no missing Isaiah 2:10 reconstruction. |
| Other manuscript imagery | Existing compact/rights-scoped Alexandrinus index and online sources; Sinaiticus external provider may fail, use source fallback. Leningrad geometry/links only. No proof from online availability; keep independent source and image rights. |
| Maps/fonts | Local Noto Sans Phoenician OFL font in integration/fonts with license; [NOAA ETOPO relief source/hash and regeneration recipe](https://github.com/darethehair/DirectBible/blob/80b6f06150dab65d588dd0c744cca70b4375bd4b/integration/public-relief/README.md) (NumPy 2.3.5, SciPy 1.17.0, Pillow 13.0.0 only for regeneration). External detailed map tiles are network-dependent; source attribution, no uncontrolled bulk cache. |
| Recorded audio | [DirectBible-Audio release](https://github.com/darethehair/DirectBible-Audio/releases/tag/recorded-english-v1): 66 ZIP packs, 31,152 clips (39 MT including Aramaic rendered in English, 27 NT), noncommercial recorded listening/offline use. Streaming uses [the separate audio Pages origin](https://darethehair.github.io/DirectBible-Audio/); keep SHA, text fingerprint and source-specific identity; no LXX or Scroll recorded collection. Old DGTBible audio repository is separate for legacy apps. Original personal sample, generation databases, production tools and unpublished alternate voices are not assumed present in public archives. |
| Live models and personal voices | Exact runtime model pins in [root-model-files.mjs](https://github.com/darethehair/DirectBible/blob/80b6f06150dab65d588dd0c744cca70b4375bd4b/integration/offline/root-model-files.mjs) (Pocket `110f5251188e9407b4f724acdd8b0dfd0b20692a`, Greek `6b4b63629eade4a8fe97304421305ebe1d3e0deb`), per-file SHA/size and notices. Initial network downloads, optional local offline preparation, personal English voice profiles stored on user's device. Model availability is not proof of clone suitability; do not publish private samples, credentials or assume permission for new model/voice redistribution. |
| Release evidence and archives | Public immutable source/ref and public-site commits, source checksums, artifact IDs in exact runs and human-readable audits. Actions artifacts expire (14/30-day examples); preserve authorized evidence independently before expiry. Old private previews, full upstream Git histories, untracked raw manuscript/source materials, local voice/recording assets and conversation-only work not guaranteed in a public clone. The v0.3.67 interface artifact 17803352927 (SHA-256 6b6d1bc8d3a3018645a79bd30f18bc440eec777a24ef53f9f27c535118a6ebc3) and editorial hash artifact 17804071073 (SHA-256 fd8709ecc3d5b69c1d441d76a8ef88cd447f0c09659a96403caf658c51423dee) were verified; the latter matched the previous release's editorial manifest byte-for-byte. The v0.3.68 interface artifact 17818722341 (SHA-256 79d4d005e5306e8923147335962426587ee53e8aa8ffe4d318c1827bb39d29f3) and editorial artifact 17817598244 (SHA-256 fe601a151fc6bb0ad41f6b260a99db05c2bb4ce8557531ac9103e6b15dcb69f6) were verified; editorial manifest identical, 17 receipt paths checked and 14 unchanged. Artifact expiration does not make an unchecked substitute acceptable. |

**Clean recovery checklist (future experiment; not executed in this docs-only pass):**

1. Clone current main, latest verified release source and public-site into fresh locations. Record commit/tree, exact versions, workflow tree, rights exclusions, source pins and inventory. Verify trusted current main ancestry on a *new* candidate, not on a historical release.
2. Inventory and authenticate all required source files; check hashes and licenses, runtime and external dependencies, missing assets and stale or inaccessible providers. Never fill missing source records or pictures from another witness; record gaps; seek authorized archive access if needed. Preserve private data off public Git; never ask for secrets in the guide.
3. Stage from immutable preserved inputs, then apply only approved editorial/presentation changes in exact workflow order. Verify source identity, all native records, expected final file maps, manifests and version. Compare with deployed bytes (or explicit known differences); record dependency/environment versions and problems. Do not claim full historical data regeneration is possible from compilation alone.
4. Test complete local source→stage→verified installer in a disposable directory and run relevant local assertions. Block legacy repositories and external network as appropriate to prove runtime independence; optional network assets have explicit availability. Confirm recovery after interrupted update and previous-directory rollback using documented installer only where supported; [private installer guide](UNIFIED-RELEASES.md) is historical, not a public deployment instruction.
5. Run the physical-device matrix below. Any real clean full/hosted or cold audit needs distinct owner approval and exact admission; do not start one merely to complete this guide.
6. Report exact commands, run times, reproducible hashes, remaining manual steps, missing private assets, and blockers. Keep past verified deployment intact until new release verified. Do not close legacy repositories or delete branches/history.

## 6. Physical-device acceptance matrix (remaining before/after launch)

Automated desktop/390px Chromium, actual offline startup, export and synthesis checks have passed in specified prior releases; synthetic/browser-width tests do not establish every user's physical device behavior. No new physical tests were executed during this documentation task. Reproduce on a clean test profile rather than deleting production saved voices or caches.

| Platform / case | Acceptance |
|---|---|
| Desktop Linux Firefox and Chromium | Open canonical NT/OT/Scroll links, charts and grouped passages, search native IDs, Hebrew/Greek hover links, PDF/EPUB with RTL/embedded font. Confirm focus, keyboard, theme, settings and selection state. |
| Actual Android phone (including Pixel 9a) | Compact and Study/Chapter display, sticky controls, back/share and drag/zoom, reader plan calendar and exact ranges, offline streamed/saved book switching, live built-in and consented saved English voices, actual language/witness routing, pause/change/resume, auto-scroll and speed. |
| Lower-resource tablet | Before large model download check suitability, show actionable unsupported warnings, use recorded audio alternative without changing selected voice/witness silently; verify slow playback/cache, scroll visibility and voice enhancement. |
| Installed PWA and browser, both testaments | Prepare only chosen resources; verify Ready from actual assets, sizes and network/storage limits; cold close/restart in airplane mode, correct missing-data warnings, record playback of saved books, prepared English/Hebrew/Greek models and personal English profile, PDF/EPUB, local charts/search/Scroll. External source links and unprepared models remain online-only. |
| Update and recovery | Preserve personal voices, recordings, settings and verified predecessor through update/interruption/corrupt cache, cancel/retry and storage pressure; preserve source notices and precise routes. Do not clear all site data as a routine fix. |

## 7. Keep this guide current

As part of the existing [release documentation gate](../AGENTS.md#required-documentation-review-for-every-public-release), update this snapshot (verified source SHA, predecessor/trusted main, public SHA, runs), handoff/checkpoints, active paths, pins, current work and reconciliation only where changed. Verify links against exact source or live artifact; use cited historical records instead of copying instructions. Explicitly distinguish measured verification, untested setup/recovery and unresolved rights/device cases. Keep README, CHANGELOG, roadmap and this handoff consistent with the actual release; documentation-only changes use the approved quiet-queue docs procedure without a version bump or separate build. Do not write credentials, private correspondence or personal full-name attribution in public documentation.
