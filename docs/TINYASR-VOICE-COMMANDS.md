# DirectBible voice commands — reference and release history


## v0.3.111 English recognizer update (shipped and verified January 2)

Owner direction: leave Pocket TTS unchanged; update recognition only. DirectBible's prior English/Russian/Ukrainian model remains recognized as a legacy local download. The new English-only model has en-US/en-CA/en-GB/en-AU variants; this app uses en-CA with the previously tested single-thread greedy file decoder, unchanged wording/dispatch rules and explicit microphone entry. No continuous listening or activation during narration.

- Upstream [English model change](https://github.com/dkaraush/tinyasr/commit/17d480f8b9fba8cce6e46d91e4c66a339df0e00a) reports a six-dataset average word error rate from 12.74% to 9.38% (26.4% relative reduction); this is upstream's result, not DirectBible acceptance.
- DirectBible controlled test: identical 164 synthetic samples per engine, 138 commands (23 commands × three synthetic voices × clean and moderate noise/echo) and 26 negative/silence/noise samples. Existing vs new exact parsed command: clean 40/69 → 53/69, noisy 15/69 → 26/69, short commands 9/30 → 18/30, overall 55/138 → 79/138; both rejected all 26 negatives. Incorrect valid actions 9 → 6 (five → one automatically eligible; search remains review-only). Mean inference CPU time 687.0 → 482.5 ms per positive sample (29.8% lower). Warm engines, same input and parser, no real microphone or end-to-end navigation in this benchmark. It is deliberately challenging synthetic data, not a prediction of physical-device accuracy. Explicit chapter/verse is still preferred: “Play John one one” can become John 11.
- New exact source revision [e708d11](https://github.com/dkaraush/tinyasr/tree/e708d1154b5da759ca9badf4d0a34d5949860fa0); model and Silero LFS SHA-256 independently match [official HF model revision 92e3cd2](https://huggingface.co/TelegramMessenger/TinyASR/tree/92e3cd22052e233b2eec70f91f5fafb6ceda338b). GitHub CORS permits direct fetch. Apache-2.0 LICENSE bytes identical to prior pin, README explicitly includes model files; Silero MIT and YODAS v3 CC BY 3.0 notices retained. The existing adapted worker code originated at the historical pin, so attribution distinguishes adapter source from current runtime/model.

| New upstream path | Bytes | SHA-256 |
|---|---:|---|
| web/tinyasr.wasm | 1087561 | 5affc51b68e54fbfe0038413557565fa387c620930b450ea6370bdfc7f7953a7 |
| models/silero_vad.onnx.gz | 1936861 | 4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13 |
| models/en.tzf.gz | 35370459 | 90099a89382206519d84202a902d818cac6779187932e2b1f4571c48ba314574 |

38,394,881 bytes (36.62 MiB); new installation is labelled 37 MiB. Existing cache is separate by exact pin; explicit update reuses the verified byte-identical VAD when available, preserves the old model on failure or cancellation, and retires its cache only after all new bytes pass. Explicit removal removes these two ASR caches only. No model download on app startup or when opening the dialogue. A corrupt cache is rejected before WASM use. No change to TTS, audio packs, preferences, parser, or other caches. Physical microphone and device acceptance remain separate; routine hosted tests retain mocked routing plus exact bad-byte checks; no third-party binary download in routine CI.

Local candidate preflight: exact predecessor public tree and candidate adapter, Chromium 141 at 1280 and 390 px. Actual old and new pinned WASM/model bytes, real MediaRecorder path with the same synthetic fake-microphone file, deliberately disconnected browser for inference, legacy command recognized before upgrade, intentional corrupt new download preserves old readiness, successful new download reuses VAD and retires old cache, reload selects new model, no new upstream requests during offline inference, resulting John 3:16 command reviewed and executed after reconnect, OT Genesis route and offline new-engine recognition also passed. Explicit removal removed both ASR caches. Full existing voice-control/browser fixture suite passed both widths, including actual reader command routing, both Testaments, denied microphone, corrupted download, automatic dispatch and cancellation; newest model/language explicitly checked in synthetic worker fixture. No changes to source data: actual reviewed normalization script passed all 260 predecessor raw/decompressed and published gzip pins, plus map attribution. Version.py and inline JS syntax checks passed. Browser fixture blocked service workers; the authenticated hosted final offline and package stage subsequently passed. Physical microphones and tablet performance remain untested. [Owner-approved bounded run 53308400398](https://github.com/darethehair/DirectBible/actions/runs/53308400398) passed both jobs (native/compressed reader, EPUBCheck, independent render, editorial evidence reuse, actual streaming, authenticated reconstruction and offline/package checks; no cold audit). Exact source `6a9048ad51c65d7a44112e6903d540a3c71caec8`, tree `2e6060c1e9295fcdd49e3974e5bca39945f2aef1`; checkpoint artifact 18471266244 SHA-256 `2e850328c787adf87844aa2d4d72a2195ef04b333732b3350227a031412bbe7c` and interface artifact 18470918835 SHA-256 `1faf163923fda159e81d2f2022fb453ee065f6b1ebb81d7807688f370d4f8990`. Verified 4,461 checkpoint records (only stage index differs from v0.3.110), 155 final archive entries, 130 adapter receipts, 2,558 inventory entries, 589 native worker/dependencies, 260 exact NT raw/gzip pins and all 3,792 predecessor Git blobs. Four-path public delta, no removals; retained the previously verified unchanged streaming source-license file. Public commit `3f72fbbfa66154d4e430004899a836ae097971d0`, tree `fa98298a48311fea61d1cb149ffb4c4fe905cb07`; [Pages 53311931757](https://github.com/darethehair/DirectBible/actions/runs/53311931757) all three jobs passed. All four ordinary HTTPS files matched verified SHA-256 and sizes: CHANGELOG.md, index.html, offline-inventory.json and sw.js; 3,788 others unchanged. Actual HTTPS Chromium at 1280 and 390 px verified live version, old-download migration control, real John 3:16 and Genesis 1:2 reader routes, no automatic recognizer fetch, explicit removal. Live smoke used a presence-only cache fixture; actual offline WASM inference on identical pinned bytes was tested locally before release; physical microphone performance remains separate. 


**Shipped v0.3.105:** One-command Narrate/Play followed by an exact passage or same-book range uses validated native indexes and canonical rooted navigation, and waits for the actual exact rendered selection before dispatching the existing narrator. Current ordinary reader and exact range transport recognize short Pause, Resume and Stop; Pause while already paused leaves it paused. Extend optional automatic execution to clear spoken narration and combined commands; the broadened preference must be enabled once after upgrading, and typed/ambiguous/resource/search commands remain reviewed. Microphone ends before the command runs. Per owner direction, press the ordinary Pause button before using Listen during playback; no auto-pause, continuous listening, wake-word monitoring or background capture. Short Resume and Stop work after manual Pause and Listen. Future continuous-listening study requires explicit opt-in, echo rejection, device CPU/RAM/battery and false-trigger measurements. Existing native MT-anchored OT reference limits, narrator and display selection where applicable, source assets and physical-witness/plan safeguards remain. No Scripture, recordings, models, native baseline or workflow changes. Local targeted tests passed in the staged public-equivalent Chromium root at desktop 1280 and mobile 390, including controlled recognition, invalid commands, explicit review and the microphone guard; actual imported MT recorded narration started the selected range and paused/resumed/stopped. Physical microphone/Firefox/Pixel acceptance remains pending.

## Historical v0.3.103 initial candidate (superseded by release evidence below)

Base exact v0.3.102 source: `5c1e7e2eaa9492d7251d3a67f47b76b83ddec0e6`.
The candidate changes the root shell `integration/index.html`, adds focused
browser regression `integration/voice-command-browser.test.mjs`, and this
documentation. No native Scripture, data, narration assets, source baselines,
releases, version or workflow changed. Apply the append-only
`voice-command.fragment.html` before the final `</html>` in a concurrent
shell; **do not replace the whole shell if Isaiah or other changes are present**.
See exact hashes in the private archive.

## Behavior
- Launch Voice commands from Tools & Resources or either reader's Settings &
  tools. No microphone or recognizer network traffic at startup/opening.
- First use: explicit 34.55 MiB optional download directly from pinned upstream
  URLs, progress, cancellation, retry (reuses individually verified assets),
  removal of the private cache. Exact sizes and SHA-256 checked before caching
  and again before WASM initialization; network body memory is capped at
  expected byte count. Cache is revision-specific; no app corpus or recorded
  narration cache affected. No model, VAD or WASM included in this release.
- One explicit Start microphone action, browser permission, MediaRecorder,
  energy-based endpoint after speech plus 1.1s silence, 6s no-speech cancellation,
  15s recording cap, 30s microphone permission UI timeout, 90s worker call bound.
  Manual Stop & recognize and Cancel are available. Worker decodes locally with
  pinned single-thread WASM and Silero VAD; the silence endpoint is a separate
  browser RMS heuristic, not a claim of universal microphone accuracy.
- Always-visible recognized transcript and default explicit review. The user
  may opt in to automatic execution of unambiguous local navigation/display
  speech commands; typed commands, narration, search and resource commands
  always require review. Unsupported or invalid actions fail closed. Closing,
  cancellation, backgrounding or changed route invalidates capture/late results.
  No wake word, no continuous/background listening, no external audio or
  transcript transmission by TinyASR. OS dictation remains a separate optional
  typed-input facility governed by its operating system.
- Active narration is rejected before microphone request; recording also checks
  ongoing playback and aborts if it becomes active. Opening/closing the command
  dialog does not change the native player. Only explicit valid narration
  commands use its existing transport.
- The exact native reference index is authoritative: prototype overview counts
  are only syntax/disambiguation aids. No invented MT↔LXX or manuscript mapping.

## Command coverage: 11 parsed action categories

| Category | Real bridge | Proven in private tests / limits |
|---|---|---|
| Passage | Existing unified native lookup, actual native index validation | John 3:16, Genesis 1:2, cross-Testament, invalid bounds; natural numbers and aliases from prototype; MT-anchored OT only for this first installment. LXX-only native references require ordinary lookup. |
| Next/previous | Existing native navigation buttons | Study verse and Compact chapter tested; wrong mode refused, no forced mode change; range/plan/physical witness excluded. |
| Reading mode | Existing native mode buttons | Compact tested; Study and Chapter connected; preserved range/plan refused. |
| Witness | Existing visible OT reading-view checkboxes | MT/LXX hide/show and final-witness refusal tested 1280/390; Great Isaiah Scroll checkbox connected when present, final staged Isaiah/DSS coexistence still requires browser test. No papyrus or individual DSS switch. |
| Layers | Existing MT/LXX/NT layer checkbox + native change event | NT and MT tested; LXX uses same native control selection, final LXX test pending; Scroll/DSS/papyrus layer commands not wired. Cannot turn off the last layer. |
| Font size | Existing per-language range input and native events | English 150% both readers tested; other language sliders use same path, subject to actual minimum/step/max; font family not implemented. |
| Columns | Existing Compact one–four column control | One-column tested; requested count obeys actual responsive constraints; not outside Compact. |
| Narration | Existing real transport | OT actual recording pause/resume/stop and exact paused stream/time verified; NT transport connected, final NT recorded/live acceptance pending. Auto-run never permitted; invalid state rejected. |
| Search | Existing `window.dbOpenWordSearch(query,'all')` | Connected but needs final offline adapter / actual index results test. Explicit review only. |
| Resources | Existing canonical root route writer + applyRoute | Connected to known resource routes; full chart/resource smoke pending. Explicit review only. |
| Help | Dialog expands built-in supported examples | Local, no navigation. |

All command categories have actual limited handlers, not prototype simulated
state. Not every syntactically recognized command combination is supported:
witness-specific reading, ranges/plans, unavailable native labels, wrong
reader mode/language, native control increments and missing assets can be
rejected deliberately. Unqualified spoken or typed searches use all searchable layers in the existing concordance, preserving the user's witness selections; individual search types remain available manually. Existing manual controls
remain available. Additional witness-specific and export commands, browser-native
speech fallback (which may send audio externally), and uncertainty-aware
voice language beyond the English grammar are not offered.

## Rights and bytes
User-initiated direct upstream downloads only, not mirrored/distributed model
binaries. Exact TinyASR pin `c2e03f26442ab2e4b9e14c3919a85eede2f86d84`
declares Apache-2.0 for source and models; maintainer clarified the model license
in [issue 80](https://github.com/dkaraush/tinyasr/issues/80).
Official TelegramMessenger HF revision
`0b8ad96c026b90e3d47e20fa2b3d7b0c87a68239` has matching model/VAD LFS SHA.
Full Apache source license and upstream-adaptation notice embedded in dialog,
Silero MIT notice and training-data credit YODAS v3 (CC BY 3.0) also provided.
No training data is distributed. Rust compiler runtime notices need separate
verification before any future distribution of the WASM binary by DirectBible;
this user-initiated download is not mirroring.

| Pinned upstream path | Bytes | SHA256 |
|---|---:|---|
| web/tinyasr.wasm | 885977 | feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7 |
| models/silero_vad.onnx.gz | 1936861 | 4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13 |
| models/en-ru-uk.tzf.gz | 33400935 | 5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53 |

Total 36,223,773 bytes = 34.55 MiB. Direct raw path CORS confirmed; each byte
hash independently verified in private fixture stored only for local tests.

## Verification status
Actual local isolated Chromium native root staging on 1280/390 passed the ordinary
OT/NT navigation/mode/layer/column/witness checks, optional downloads not
requested at startup, bad-size fixture fails closed before microphone enablement,
invalid passage rejected. Exact final extended regression log is in archive.
Actual pinned WASM inference using a synthetic sample via Chromium fake
microphone (not a physical mic and not production hosting) recognized
“Open John 3, verse 16.” with networking deliberately disconnected, automatically
ended after silence without a Stop press, and followed real route after manual
review. Separate opt-in auto mode actually opens the real route after a single
Start click without Stop or Run click; cancellation prevents a late transcript
and navigation, with cached assets reused after reload. Existing checksum-
verified Genesis MT recorded transport checks verify exact paused stream and
time preserved through command dialog open/close and resume/stop via command.
Additional active-playback microphone guard check uses dummy cache presence
only to isolate guard from separately tested real asset loading.

No hosted run, build or publication. Physical Firefox and Pixel acceptance,
final native/compressed/fully staged offline route coverage (including resource
search and witness coexistence), actual NT transport and installed PWA cold
restart remain pending. Batch with the next authorized compatible release;
retain full release safeguards and update README, CHANGELOG, ROADMAP,
developer handoff, parity matrix and credits. Import the focused regression into
the existing native/compressed reader test harness, then run final offline search
and witness tests; not a request to trigger a standalone job.

Root additional preflight: clickable examples generated from supported grammar, review-only (no action until explicit run); search defaults to all searchable layers, preserving current witness filters, consistent with normal Concordance. Private actual final-adapter online browser smoke passed at 1280/390: help template, six Immanuel references, real methodology route, and enabling Scroll without dropping MT/LXX. Final disconnected typed command coverage added to existing offline test; actual installed app and physical device acceptance pending.

### v0.3.103 pre-release route synchronization repair

[First exact hosted attempt](https://github.com/darethehair/DirectBible/actions/runs/52865622591): native reader phase passed; compressed mobile reader timed out when restoring LXX after a rejected last-witness removal. The cold editorial audit and final checkpoint never started. A local actual compressed-reader stress test with CPU throttling reproduced the blank dialog before the fix. Instrumentation showed the native passage and witness remained stable, while the debounced shareable URL changed its `reading` query parameter between review and Run.

The voice bridge now checks the actual native document, route navigation generation, selected passage, mode and visible witnesses; it tolerates only delayed same-passage URL query normalization when that state is unchanged. Actual changed reader state or navigation still invalidates review with a clear message. A delayed close event cannot clear a reopened dialog. Added deterministic real-reader regression for URL catch-up and for rejection when a real witness changes after review. Complete focused desktop/mobile tests passed twice against the actual compressed public predecessor and candidate shell, and 12/12 rapid three-command witness cycles passed under 2× CPU throttling; no Scripture or audio assets changed. Hosted acceptance succeeded on the repaired exact candidate; see the evidence below.

**v0.3.103 exact release evidence (December 30 Manitoba / December 31 UTC):** [Owner-authorized cold run 52881289570](https://github.com/darethehair/DirectBible/actions/runs/52881289570) passed both the stage and final jobs. Source `196845618c0cb86b3fe01c164ffbabd85b4b2b13`, tree `32fe826b06bbbedba59a84d6e28257ec8ed44ff1`; immutable checkpoint 18296949816 SHA-256 `b97976c4b74b2e870a48b2007dcf10e62db5c446fbce35a799ba512bdc5ef51f`; final artifact 18296844391 SHA-256 `03dbc6c431eee3ac6079215850aa4d9913f761620f851cdab2de13e9c80e28b4`. First hosted resumable-stage reconstruction and authentication passed without repeating reader or editorial tests (no actual failed-final retry yet). All 2,558 offline inventory entries, 130 adapter receipts, 587 native worker dependency records and 260 normalized NT gzip pins verified; 22 optional image assets unchanged. Exact eight-path public delta, no removals or Scripture/audio data changes. Public commit `c1e591290daa19be4482ba75d65902e4b5f50e74`, tree `1b219f9380df569feaf158d2af05f9385a0f5433`; [Pages deployment 52887619259](https://github.com/darethehair/DirectBible/actions/runs/52887619259) passed all three jobs; all eight ordinary live HTTPS paths independently matched exact SHA-256 and byte lengths. The exact published file tree also passed local Chromium smoke checks at 1280 and 390 px: typed NT/OT passage navigation, MT/LXX selection, Scroll English alignment, joined native punctuation, and no automatic model requests. Direct headless browser HTTPS navigation was unavailable, so this UI smoke used the byte-verified local published copy. Actual physical Firefox/Pixel microphone and playback acceptance remain separate, as does an actual failed-final retry. No ASR binaries redistributed.

**Shipped and verified v0.3.104:** Narrate and Listen distinguish Scripture speech output from microphone input in the shared NT/OT reader toolbar, including Focus. Home offers Listen before a passage is opened. An explicit Listen opens setup if required, never downloads or records automatically on page load; an already-enabled Listen starts one command, with Stop listening or automatic silence endpoint. Narration settings replaces the old Listen-to-narration label. Typed commands and review remain available. Narrate is the canonical spoken start command, Play a compatibility synonym. Explicit same-book verse ranges such as John 3:16–18 or John 3:36–4:2 use the native passage lookup and exact endpoint validation, including cross-chapter spans. Ordinary passage-lookup context only; plans, physical witnesses and existing selected ranges retain native controls. No Scripture, audio, model binaries or native reader baseline changes.

**v0.3.104 first hosted attempt:** [Run 52957978116](https://github.com/darethehair/DirectBible/actions/runs/52957978116) failed in both native and compressed reader suites because the shared narration test helper still selected the obsolete exact "Listen" label. The new voice-command browser regression had passed at 1280 and 390 px. Repair updates that helper and every caller to use the exact "Narration settings" and "Narrate" accessible names, retaining Pause/Resume and every playback, import, corruption, witness and plan assertion. No runtime, Scripture, model, recording, workflow, or native editorial fingerprint input changed from the first candidate. Same-run final checkpoint was not issued, so the bounded stage must be rerun (no cold audit or bypass). Physical microphone/Firefox/Pixel acceptance remains separately pending. Local retest on the exact final-adapted compressed public-equivalent root: recorded-MT pilot and real official MT/NT streams at 390/1280 px, paused MT/LXX witness transitions at 390/1280 px, reading-plan audio at 390/820 px all passed; full test inventory checked for obsolete exact labels. Voice commands and complete final reader parity also passed for both NT/OT at 390/1280 px, including native lookups and cross-chapter ranges. This is targeted local evidence, not a complete hosted pass.

**v0.3.104 second hosted attempt:** [Run 52961017381](https://github.com/darethehair/DirectBible/actions/runs/52961017381) passed the repaired old selectors but both suites correctly rejected the actual NT/OT transport mismatch (NT Play, OT Narrate). The shared root presentation adapter now normalizes the NT native idle label and retry wording, preserves Pause/Resume and the existing native player, and recognizes both idle labels in the reading-plan failure guard. Preserve the parity comparison and require both panel transports to be exactly ‹, Narrate, ›, Stop. Exact reconstructed native stage verified the full panel layout on both readers at 390/1280 px, and exact reconstructed compressed stage verified 260 chapters, local voice commands and real MT/NT streaming at 390/1280 px. Local slower host revealed the established recorded-audio Next assertion could race natural progression; diagnostic captured verse 2 already paused, so retain real playback/import/corruption assertions and observe the actual active verse immediately before manual Next, with a browser-local observer verifying the precise next status independent of host delays. The corrected MT recorded-pilot test passed on the actual compressed stage at both widths. Native full local run encountered an unrelated desktop gesture timeout previously passed in both hosted attempts; not a complete hosted or local full pass. No native corpus, recordings, model assets, workflow or immutable baseline changes. No cold verification or checkpoint reuse across failed runs. The actual compressed main-body regression continued past the original parity failure: shared narration and voice-import layout, book-pack import/refusal, sticky controls, MT/LXX voice/source, and paused voice switching passed. Remaining unchanged reader checks are still required in the hosted gate.

**v0.3.104 — previous verified release (December 31, 2026):** [Owner-approved bounded run 52967595862](https://github.com/darethehair/DirectBible/actions/runs/52967595862) passed both the exact native/compressed reader/EPUB/streaming stage and independently reconstructed final offline/installer stage in 21m32s elapsed; the exact previously passed native editorial evidence was reused, no cold audit. Source `9688d6e4c1412071aacd91ee7396d9e6b5d86393`, tree `277b9d4fc05aaf0c33e6059ff0ba04e79e324256`; checkpoint 18332400785 SHA-256 `8707aec40938693b8b9cba725450772dc206cff2c323eadfd97b3e8d838d6b3d`; final interface artifact 18332860642 SHA-256 `60bca74269bf0eedc025dbb328337f97a3c2d6169e247f33c42e451eba1f0c9c`. Verified 2,558 offline files, 130 receipt entries, 587 native worker dependencies, 260 exact normalized NT chapters, 22 unchanged optional photo assets; four publication paths and no removals. Public commit `960f61bac182021e532fbd31a6e1e2f38618de23`, tree `a90c572294c904dca5283c53177db4efd910b83f`; [Pages deployment 52970838545](https://github.com/darethehair/DirectBible/actions/runs/52970838545) passed; all four ordinary live HTTPS paths match the verified byte lengths and SHA-256. Both prior failures and evidence are retained above. Narrate/Listen parity now includes idle native NT/OT panels in addition to the shared top toolbar; check both entry points, all visible panel controls and shared transport states for any terminology change. No Scripture, recordings, original reader baseline or model binaries changed. Physical microphone/Firefox/Pixel acceptance remains pending; local model recognition is optional and must not auto-start.

**v0.3.105 — previous verified release (December 31, 2026):** [Exact bounded verification run 53018183125](https://github.com/darethehair/DirectBible/actions/runs/53018183125) passed both jobs; authenticated interface artifact SHA-256 `b57fdacd17213d5f57a83a93a0005a9409148992b056800945352cf87e4e3fc4`. Source `cad9dac5cc737572a73a6a94dc6e7787051fecd2`; public-site `9be16ea7445de4a8ca82c355a0df6c61b14d56b5`; [Pages deployment 53022082750](https://github.com/darethehair/DirectBible/actions/runs/53022082750). Independently verified all 2,558 offline inventory entries, 130 update receipt entries, 587 worker dependencies, 260 normalized chapter pins, 22 unchanged optional photos and exactly four changed public paths (root, changelog, worker, inventory), no removals. Controlled speech recognition fixtures passed on desktop and mobile; physical microphone/Firefox/Pixel acceptance remains outstanding. No continuous microphone, no changes to Scripture or recorded voices; the broader automatic commands setting requires explicit opt-in.

**Shipped v0.3.106 — exact recognition aliases and chapter narration (December 31, 2026):** Owner observed that clearly spoken “Resume” was transcribed by TinyASR as “Resum.” and requested “Continue” as an additional synonym. The existing grammar accepts the exact normalized aliases `resum` and `continue` as `resume`, with the same optional narration/reading suffix and existing paused-only transport guard. Help lists Continue. Owner also observed “Play John won.” after saying “Play John 1”; interpret the numeral homophone `won` only in numeric reference fields after a known book, not in searches or general numeric settings. A chapter-only command must render and narrate the whole chapter, not just verse one. No fuzzy substring matching, no new audio capture or model changes, no auto-start when idle, unchanged one-time automatic-controls opt-in. Focused regression checks exercise both reader layouts, negative phrase and inactive-state controls, and whole-chapter NT and MT cases versus exact verse narration. Exact bounded verification now passed.

**v0.3.106 — previous verified release (December 31, 2026):** [Exact bounded verification run 53023611668](https://github.com/darethehair/DirectBible/actions/runs/53023611668) passed both jobs; authenticated interface artifact SHA-256 `a6938092d8e7bd50861b7d4386c3522cc76cba9e79996dfc486f2227acf49279`. Source `7172501127d2a89c4596d4e1c2d51d4065a9effa`; public-site `687150e5cdedc4083463481c3c61a44258ddcd2f`; [Pages deployment 53027187036](https://github.com/darethehair/DirectBible/actions/runs/53027187036). Independently verified 2,558 offline inventory entries, 130 update receipt entries, 587 worker dependencies, 260 normalized chapter pins, 22 unchanged optional photos, and exactly four changed public paths (root, changelog, worker, inventory) with no removals. Focused actual reader bridge at desktop 1280/mobile 390 with controlled recognition passed Resume, Resum, Continue, idle-state rejection, unrelated phrase rejection, John 1 whole chapter (all 51 verses), John 1:1 and 1:16, Genesis 1 whole chapter (31 verses). Search words and general numeric settings unchanged by homophone handling. No physical microphone, voice asset, translation or continuous-listening claims.

**Shipped v0.3.107 — unobtrusive automatic Listen (December 31, 2026):** With the existing explicit automatic spoken-command preference enabled and the local recognizer present, Home and both reader Listen buttons now use a compact nonmodal listening/recognizing indicator with Stop listening and Cancel; the initiating button shows active state. The same exact parser, command review policy, consent, cache integrity, bounded one-command capture, and native transport safeguards apply. Full dialog remains available intentionally through Settings → Voice commands and Home → Tools & Resources → Voice commands, or automatically for setup, review-required commands and errors. No recording during narration, no auto-microphone or continuous listening. In nonmodal mode cancel on stale reader/route, playback starting, hidden document or page exit; stop the microphone before dispatch. Existing reviewed/manual workflows remain. Focused recognition fixture tests cover supported and invalid commands, opt-out, genuine reader routes, explicit dialog and cancellation. Physical microphone acceptance remains separate.

**v0.3.107 — verified live release (December 31, 2026):** [Exact bounded verification run 53031038497](https://github.com/darethehair/DirectBible/actions/runs/53031038497) passed both jobs; authenticated interface artifact SHA-256 `f93ee35a2500eb67af600febd48b99b60e88b77fa1fa264c14c16a8d075fa8a1`. Source `aca7d0641bb4de44d53b46b7ef77ee8e3e793429`; public-site `84ef69753de1c17a5f80b3fee20b0399353daf1f`; [Pages deployment 53034456075](https://github.com/darethehair/DirectBible/actions/runs/53034456075). Independently verified 2,558 offline inventory entries, 130 update receipt entries, 587 worker dependencies, 260 normalized chapter pins, 22 unchanged optional photos, and exactly four changed public paths (root, changelog, worker, inventory) with no removals. Actual reader bridge and controlled recognition fixtures at 1280 and 390 verify automatic nonmodal Listen in Home, both readers and range, 14 valid narration/transport commands per layout, opt-in off and typed review, review-required search, invalid input, explicit settings/resources, cancellation and stale route invalidation, active-narration guard, missing model, permission denial and late-stream cancellation. Physical microphone acceptance remains separate. No ASR, voice assets, Scripture or continuous listening changes.

**January 1, 2027 — shipped v0.3.108:** The auto-run checkbox reads “Run voice commands automatically.” The separate adjacent arrow next to Listen opens the complete Voice commands dialog immediately; the main Listen button keeps its single-command behavior, including the six-second silence timeout. No continuous microphone operation or new wake-word engine is admitted. Existing resources and settings entry points, playback safety and review policy remain. Both exact bounded jobs and Pages deployment passed. Physical microphone acceptance remains separate.
