# v0.3.69 exact cold audit recovery (verified and deployed)

The project owner approved recovery of the **specific** editorial evidence on
2026-12-25. The candidate remains unpublished until the normal full gate,
including the offline browser checks, and public verification pass.

- [First repaired source](https://github.com/darethehair/DirectBible/commit/1660a31cd1fd626b3fedb17cb9d51d7ee77257c3),
  [owner-dispatched first-attempt run 51792552741](https://github.com/darethehair/DirectBible/actions/runs/51792552741),
  stage job 160117107567.
- Native readers, cold editorial at both 1280 and 390 px, cache save, native
  evidence upload, EPUBCheck, independent rendering, compressed reader and
  actual streaming narration all passed. The job failed later at step 39,
  `integration/offline/offline-browser.test.mjs:66`: an open native
  `#labPanel` modal blocked a pointer click on the unified search button.
  The release preparation step was skipped. The failure is not a release pass.
- Repair: dismiss the existing native word-study modal with its actual Close
  button and wait for it to be hidden before clicking unified Word Study /
  Concordance. All subsequent offline coverage, alignment, native search
  and both-reader tests remain intact. Syntax checked, and actual public
  predecessor's native dialog dismissal verified through the root Jude Compact
  route. The complete candidate browser suite still requires the hosted gate.
- Exact native digest:
  `3dbbd8da173c13e259c7c59f7cb017dfe180dc873a72bc925f821e2c164ffd3b`;
  exact full legacy digest:
  `9b3ffe0b42f8bfc06b65de968f7bf31ad8f5a5e8fc7af492eb06a82340c77281`.
  [Native receipt artifact](https://github.com/darethehair/DirectBible/actions/runs/51792552741/artifacts/17852842290)
  ZIP SHA-256
  `83334e06ff2b3d871a5d74818478dbe6aed6307ef61de04bee73e047cab91ded`;
  locally downloaded bytes matched, one receipt reported both audited widths.
- `integration/editorial_evidence.py` admits this one exact original
  receipt only after independent current native input fingerprint equality,
  exact authenticated owner/first-attempt producer metadata, the pinned
  artifact checksum, all original steps 1–38 (including two expected skips),
  both passed editorial viewports and evidence upload, the sole later failure
  at offline step 39, and release preparation skipped. No synthesized marker,
  arbitrary failed run, missing or changed proof, or changed reader input is
  admitted. `tests/test_v69_late_editorial_evidence.py` passes using the
  authentic receipt bytes and API metadata fixtures, including 27 rejection
  cases. This is not a change to the workflow YAML, immutable source,
  translation, voice data or release gates.
- The next exact source must run the ordinary reuse-only full verification
  under its existing 20-minute ceiling. No cold retry by default. All other
  verification steps and exact public artifact checks remain required. If
  native input or runner fingerprint changes, stop rather than repeat cold.

## Observed outcome — December 25, 2026

v0.3.69 is live: source `12b35fedb56e62abd5d9394b17417f8320220ea6`, tree `996c934077d852349112f477a6a1189d2d139457`, [owner-dispatched exact bounded gate 51799097397](https://github.com/darethehair/DirectBible/actions/runs/51799097397) succeeded in 16m 27s, reusing the authenticated completed native editorial audit from run 51792552741; all remaining reader, EPUB, narration, offline and packaging checks passed. Public-site `e4e5807afe213c09a443cbfff2d1fad7afe28384`, tree `e5387bccda015961d40cc52d06705c909e9f2cfb`, [Pages 51802046352](https://github.com/darethehair/DirectBible/actions/runs/51802046352) passed. All 160 changed/added public blobs matched expected Git hashes, 39 superseded corpus shards were removed, the complete 3,389-path tree matched, and live critical files matched the gate inventory. Live Chromium displayed the corrected Numbers 10:33 and returned six Immanuel results with complete 55,400-record coverage. The owner confirmed corrected text in Chrome and Firefox private browsing; the existing Firefox profile still showed old verse data while displaying v0.3.69 “Up to date”. Non-destructive release/cache consistency is an open regression, not a missing source correction. No recordings changed. Preserve private voices/settings and prior verified offline files. No new cold verification or unauthorized external contact.

## Native worker publication recovery — December 25, 2026

Publication follow-up: the original public tree omitted the already-gated native OT worker `ot/sw.js` because it was not a final-stage adapter change or root-inventory member. Its old cache identity and 39 superseded shard URLs explained the existing Firefox profile displaying old Numbers 10:33 with v0.3.69 “Up to date”; Chrome and Firefox private browsing showed the corrected text. The exact tested worker was independently reconstructed and authenticated against successful gate artifact 17854730770 (SHA-256 `7de8976b13450302436716d769d9791df79959b85b6118b74d7cffc31100016d`; all 197 data dependencies present). Only this file changed in [corrected public-site ef5b930](https://github.com/darethehair/DirectBible/commit/ef5b930d8409c83cf30bd05ee3628f4352d05e71), tree `75e3dc579444a02e4a63072eedbf03fd10527a12`; [Pages 51804624468](https://github.com/darethehair/DirectBible/actions/runs/51804624468) succeeded and ordinary live HTTPS matched the gated worker hash at 15:10 UTC. No new source, app build, corpus or recordings, and no user data clearing. At 15:12 UTC the owner confirmed that restarting normal Firefox after the worker restoration resolved the stale verse; no profile clearing was requested. Broader predecessor-upgrade regression tests remain follow-up. Future publication must enumerate and authenticate separately all changed pre-final-stage prerequisites (including both native service workers), verify each worker’s referenced corpus-index/shards, and exercise a predecessor-installed upgrade on both readers in Chromium/Firefox where practical; a fresh browser smoke or a root version label alone is inadequate.
