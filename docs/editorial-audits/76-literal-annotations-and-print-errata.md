# Literal annotations and Swete print-source errata (v0.3.72 candidate)

## Scope and evidence

Dec 25, 2026. Current verified v0.3.71 source: `7267048d8cc15096b8f51575c0c6e404782f19cf`; public commit `9ffb81105559c899dbd52b2a61f3fc5051f7477a`. This bounded audit followed a reader report of “Lord divine title suffix” in MT Isaiah 7:14. The full word-index scan screened 55,400 native records, not a complete linguistic review of the Bible. The reviewed exact set is 82 distinct records (23 MT, 59 LXX): 17 literal suffix leaks, 81 particle labels (79 ordinary editorial edge changes plus two in authenticated source errata), and three source-erratum records (one also overlaps the particle set). The inspected 16 authenticated native shards contain 4,821 records. All 82 changed records passed existing occurrence/offset/accounting validation, exact preservation of Direct English wording and edges, source component IDs, source artifact and native references; unrelated siblings are unchanged. Source edits are limited to three LXX records, reversible against exact canonical preimages. No prerecorded clips require regeneration. The final staged browser and full editorial/cold gates remain pending.

### Literal layer decisions

- 16 Adonai suffix labels in MT Isaiah: both lexical components align to the single English title “Lord”; the technical descriptor does not belong in translated text.
- MT Isaiah 19:17: both components of the object pronoun אֹתָהּ align to “it”; remove “feminine suffix.”
- 81 particles: the exact source form, morphology, stable occurrence IDs and literal edges were reviewed. Hebrew interrogative הֲ, Greek interrogative μή and relative/temporal/modal ἄν or ἐάν do not independently translate as the words “question particle,” “contingency particle,” or “potential particle.” Explicitly bracket these existing grammatical annotations and mark the relation grammatical, retaining the clause, wording, and force expressed in the surrounding translation. This follows existing bracketed object-marker conventions. Deliberately bracketed annotations and ordinary “marker” words were not removed. No inference that the full text is error-free. Grammar reference: [Gesenius §150](https://en.wikisource.org/wiki/Gesenius%27_Hebrew_Grammar/150); [Smyth, subjunctive with ἄν](https://grammars.alpheios.net/smyth/xhtml/body.1_div1.4_div2.20.html).

### Print confirmation, limited to specified readings

- LXX **Deut 28:20**, Swete 1901 vol. I p.398, [leaf n430](https://archive.org/details/oldtestamentingr01swetuoft/page/n430/mode/1up): printed ἐπὶ πάντα οὗ ἂν ἐπιβάλῃς, not ἐμ πάντα οὗ ἀν’. Restore proper preposition and particle, remove spurious apostrophe; parsing of relative οὗ corrected, not the negative οὐ. Direct English was already contextually correct. Local page SHA-256 `a00670ee8668fce8ae563fe9dfe521a20672d626a2c2d70173f52b2995d28c52`.
- LXX **Jer 51:14** (MT numbering 44:14), Swete 1905 vol. III, [PDF page 184](https://dir.sermon-online.com/greek/HenryBarclaySwete/Greek-The_Old_Testament_In_Greek_According_To_The_Septuagint_Part_3_1907.pdf#page=184): printed σεσωσμένος and line-divided ἐπι-λοίπων. Repair transcription and merge compound under original word container 7; preserve both source component IDs with explicit parent change (former container 8 retired) and both linked grammatical/lexical parts. “Remaining prefix remaining ones” becomes “remaining ones.” The earlier Swete scan corroborates [p.343](https://archive.org/details/oldtestamenting03swet/page/n367/mode/1up).
- LXX **Ezek 33:2**, Swete 1905 vol. III [PDF page 239](https://dir.sermon-online.com/greek/HenryBarclaySwete/Greek-The_Old_Testament_In_Greek_According_To_The_Septuagint_Part_3_1907.pdf#page=239): printed ἐφʼ ἣν ἂν ἐπάγω; transcription had ἂυ. Restore nu and romanization, bracket indefinite particle. Earlier scan corroborates [p.454](https://archive.org/details/oldtestamenting03swet/page/n478/mode/1up).
- Third-edition PDF SHA-256 `2907d3ec4009dffc274ac49bd08035653da3ea927925cc7eb3d71e9cbc2f370e`; the running-text page images were inspected directly, not inferred from OCR. The exact before/after manifests carry the cited edition and record digests. No new source images distributed.

## Native references (82)

- `lxx/swete/1Chr/19/3`
- `lxx/swete/1Kgs/11/38`
- `lxx/swete/Deut/17/10`
- `lxx/swete/Deut/17/11`
- `lxx/swete/Deut/17/12`
- `lxx/swete/Deut/17/20`
- `lxx/swete/Deut/17/8`
- `lxx/swete/Deut/17/9`
- `lxx/swete/Deut/18/18`
- `lxx/swete/Deut/18/19/p1`
- `lxx/swete/Deut/18/6`
- `lxx/swete/Deut/19/15`
- `lxx/swete/Deut/19/17`
- `lxx/swete/Deut/19/4`
- `lxx/swete/Deut/19/5`
- `lxx/swete/Deut/20/13`
- `lxx/swete/Deut/20/14`
- `lxx/swete/Deut/20/20`
- `lxx/swete/Deut/21/16`
- `lxx/swete/Deut/21/17`
- `lxx/swete/Deut/22/12`
- `lxx/swete/Deut/22/2`
- `lxx/swete/Deut/22/3`
- `lxx/swete/Deut/22/9`
- `lxx/swete/Deut/23/19`
- `lxx/swete/Deut/24/8`
- `lxx/swete/Deut/25/6`
- `lxx/swete/Deut/26/2`
- `lxx/swete/Deut/27/19`
- `lxx/swete/Deut/27/2`
- `lxx/swete/Deut/27/25`
- `lxx/swete/Deut/27/3`
- `lxx/swete/Deut/27/4`
- `lxx/swete/Deut/28/20`
- `lxx/swete/Deut/28/21`
- `lxx/swete/Deut/28/22`
- `lxx/swete/Deut/28/24`
- `lxx/swete/Deut/28/36`
- `lxx/swete/Deut/28/45`
- `lxx/swete/Deut/28/48`
- `lxx/swete/Deut/28/51`
- `lxx/swete/Deut/28/52`
- `lxx/swete/Deut/28/54`
- `lxx/swete/Deut/28/55`
- `lxx/swete/Deut/28/57`
- `lxx/swete/Deut/28/61`
- `lxx/swete/Deut/28/67`
- `lxx/swete/Ezek/33/2`
- `lxx/swete/Jer/51/14`
- `lxx/swete/Ps/104/45`
- `lxx/swete/Ps/107/7`
- `lxx/swete/Ps/109/1`
- `lxx/swete/Ps/118/101`
- `lxx/swete/Ps/118/11`
- `lxx/swete/Ps/118/71`
- `lxx/swete/Ps/118/80`
- `lxx/swete/Ps/118/92`
- `lxx/swete/Ps/124/3`
- `lxx/swete/Ps/91/8`
- `mt/wlc/1Chr/14/10`
- `mt/wlc/1Chr/17/6`
- `mt/wlc/1Chr/19/3`
- `mt/wlc/1Chr/21/17`
- `mt/wlc/1Chr/21/3`
- `mt/wlc/1Chr/22/18`
- `mt/wlc/Isa/10/12`
- `mt/wlc/Isa/10/23`
- `mt/wlc/Isa/10/24`
- `mt/wlc/Isa/19/17`
- `mt/wlc/Isa/3/15`
- `mt/wlc/Isa/3/17`
- `mt/wlc/Isa/3/18`
- `mt/wlc/Isa/4/4`
- `mt/wlc/Isa/6/1`
- `mt/wlc/Isa/6/11`
- `mt/wlc/Isa/6/8`
- `mt/wlc/Isa/7/14`
- `mt/wlc/Isa/7/20`
- `mt/wlc/Isa/7/7`
- `mt/wlc/Isa/8/7`
- `mt/wlc/Isa/9/16`
- `mt/wlc/Isa/9/7`

## Implementation and acceptance

- `integration/mt_titles.py`: exact MT allowlist and occurrence linking.
- `integration/apply-editorial.py`: exact reviewed particle annotations, coverage counts, and post-transform invariant prohibiting the identified unbracketed labels. Retain all previous verification and source checks.
- `integration/swete-print-errata.json`: retains all previous 70 records and adds 3 exact reversible print corrections. In Deut 28:20 preimage includes the two ordinary particle annotation changes already applied in stage order.
- Targeted regression inspected all actual native records in 16 affected shards and explicitly compared all Direct text/tokens and edges, verified source component IDs and unchanged siblings, ran existing occurrence validation and reversible print-record verification. Full stage must regenerate native worker dependencies, concordance projections, offline inventory, and verify all actual reader/exports before promoting. Broader phonology, morphology and translation audit remains open; external Leningrad rights remain on hold.

## Compatible manuscript retrieval correction

A Firefox v0.3.71 report for Greek Isaiah 7:14 showed only a neutral background and white verse zones. The current reader also reported Photograph unavailable in Chromium. The legacy full-page request advertised a 2,309,197-byte JPEG, but the observed transfer ended prematurely. The [official IIIF manifest](https://iiif.archive.org/iiif/3/codex-alexandrinus/manifest.json) declares Public Domain Mark 1.0; all 1,595 canvas IDs and dimensions (4096×6144) were individually matched to the same underlying JP2 filenames. For leaf n634 the exact indexed crop 2048,2258,1361,379 rendered 1100×306 and downloaded 57,590 bytes; Greek visual text was inspected. The new staged adapter keeps original URL, alignment and page labels, uses official bounded IIIF crops first, smaller full-page and legacy fallback, does not show overlays before successful image load, and retains explicit source-link recovery. Mocked local tests verified every manifest ID, exact crop, fallback, terminal failure, stale-load isolation and full-page highlight; additive actual reader regression covers Isaiah 7:14 and preserves prior Malachi test. No manuscript images are bundled, no rights-blocked images enabled, and the original NT provider stays unchanged. Hosted browser gate pending.

## First cold attempt and stage-sequence repair

Exact owner-dispatched run [51827549686](https://github.com/darethehair/DirectBible/actions/runs/51827549686), source `c71a6b9bdbe5761300966f4b5f9dca501249f7d2`, stopped at “Apply approved DirectBible editorial corrections” before starting the cold browser audit. The prior function `apply_names` called the Adonai repair internally, then the explicit production caller invoked it again. The exact first occurrence (Isaiah 3:15) had already been repaired, so the second call correctly rejected its changed preimage. Repair: `apply_names` retains its existing name/title work and returns its own change flag; the later combined literal metadata repair remains the sole invocation. No expectation, validation, source data, rights, test assertion or workflow safeguard removed.

Downloaded the 16 exact immutable baseline OT shards and checked their individual SHA-256 identities (not the already staged public data). Replayed the actual production OT transformation loop with the original metadata/prose and print-errata inputs. All 4,821 raw native records passed; all 82 reviewed edits matched the expected literal results, prior/new exact print preimages and reversal checks passed, all 4,739 other records equal their released predecessor records; Direct English and Direct edges still unchanged. New general-test regression `tests/test_literal_title_stage.py` verifies the actual pinned 17 MT records and the sequential production name/metadata calls; deliberately repeating the failed candidate's duplicate call reproduced the exact Isaiah 3:15 failure. Repaired test passes in under one second. A new exact owner cold admission is still required as the first failed run produced no reusable cold browser audit.

## Verified repaired release

**Shipped v0.3.72 (December 25):** 82 reviewed MT/LXX native records, including 17 stray suffix annotations, 81 explicit grammatical particle annotations, and three visually print-confirmed Greek transcription records (Deut 28:20, Jer 51:14, Ezek 33:2). Direct English and prerecorded audio unchanged; 4,739 other records in the affected shards unchanged. Restores Alexandrinus retrieval via the same facsimile’s official IIIF cropped-image service, with explicit fallback and loading/error handling. [Exact source](https://github.com/darethehair/DirectBible/tree/30b74728faee35a6b6b11e156e609e7e642a6bd6), tree `a474498efa2eef28b2ed06d7fc2fa12b5c9df2bd`; [owner-approved cold verification](https://github.com/darethehair/DirectBible/actions/runs/51828984450) passed all reader, editorial, EPUB, narration and offline checks after repair of the duplicate literal-title stage call. [Public commit](https://github.com/darethehair/DirectBible/tree/34e6f32d2b5bbcea633ed03d8f1a068aae31f6b9), tree `17b7f051a1d5a062c5b851c4e30c0e8edc58c5c6`, [Pages deployment](https://github.com/darethehair/DirectBible/actions/runs/51834013727); 3,389 public blobs verified, with 24 superseded content-addressed files replaced. Four SHA-256-authenticated hosted artifacts, exact prior native source provenance, all 73 print errata, 16 reconstructed exact output shards and final index, eight replaced word-search projections, two manuscript modules and the final native/root workers were verified. No audio or unrelated public bytes changed.

Public Pages run 51834013727 passed; 34/34 published changed or explicitly retained files matched the exact expected HTTPS SHA-256, and the complete public Git tree matched all 3,389 expected file paths. Live Chromium confirmed the mixed passage route (Isaiah 7:14 MT and LXX, Matthew 1:23 NT), corrected Literal Hebrew-Order English (“Lord himself”), and the actual same-facsimile IIIF region for Isaiah 7:14 loaded with natural dimensions 1100 × 306. The photo remains online-only. The app version is v0.3.72; no cold rerun or changed audio.
