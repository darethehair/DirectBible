# DirectBible compact typography — source and editorial attribution

These are presentation-only annotations. DirectBible’s existing Scripture source text,
Direct English, transliteration, literal English, word identities and narration recordings
are not altered. Existing NT editorial paragraphing is retained. Paragraph breaks are
editorial reading aids, not assertions about the manuscript's physical paragraph layout.

## Paragraphs (OT)
- Open Scriptures Hebrew Bible (OSHB), underlying Westminster Leningrad Codex,
  [Open Scriptures Hebrew Bible](https://hb.openscriptures.org/), CC BY 4.0.
  Extracted explicit open/closed parashah markers from the project-pinned native OSIS;
  retained the within-verse and book-end markers separately rather than rounding them.
- American Standard Version, 1901, public-domain
  [USFM edition](https://ebible.org/details.php?id=eng-asv), downloaded archive
  SHA-256 63ca0576725ac651e2d5cb0d3d048e9cabb82864d539e79540fbbbcb85d293de.
  Only paragraph/space-marker references were used, no ASV translation wording.
- Copenhagen Alliance [versification specification](https://github.com/Copenhagen-Alliance/versification-specification/tree/519af776ab65d89a51e37f750779250f940459ef),
  pinned commit 519af776ab65d89a51e37f750779250f940459ef. Their data is licensed
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
  Adapted numeric-reference layout metadata is distributed under CC BY-SA 4.0;
  independently authored code remains under DirectBible's existing license.
- LXX: Swete as supplied in DirectBible's pinned source; Swete XML paragraphs
  do not reliably encode printed paragraph structure. The displayed segmentation is
  editorially derived from native correspondence plus independent contextual checks.
- Great Isaiah Scroll: existing 1QIsaᵃ native transcription and Direct English,
  with separately checked editorial boundaries. No MT text substituted for lacunae.

## Substantial quotations and words of Christ
Quotations are identified locally from balanced authored curly-double quotation
marks, ≥30 words spanning ≥2 native verses within a chapter; ambiguous/nested,
short and uncertain boundaries remain inline. No external translation wording imported.

MACULA Quotation and Speaker Data, © 2023 by Clear Bible, Inc, available at
https://github.com/Clear-Bible/speaker-quotations/ (pinned b09e308a3a1aafdb7d6c75baf0fe2a31d61601da),
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Includes Glyssen data, Copyright © 2014–2020 SIL LSDev and Faith Comes By Hearing,
[MIT license](https://github.com/sillsdev/Glyssen/blob/f6c5c8920079000fecdb281536e6e084bc96c481/LICENSE).
Compared independently with public-domain World English Bible red-letter USFM
metadata (https://ebible.org/details.php?id=engwebp). No WEB wording imported.
Adapted speaker metadata by matching native SBLGNT identities and exact DirectBible
English speech spans, checking context and withholding uncertain/misattributed spans.
This optional editorial layer does not imply exhaustive/certified speaker attribution.

## Coverage and reproducibility

The per-native-ID evidence and held cases are in [paragraph-evidence.json](paragraph-evidence.json);
source XML hashes in [typography-source-manifest.json](typography-source-manifest.json).
Of 46,171 native MT/LXX records across 929 MT-anchored chapters, 4,279 MT additional
breaks and 3,676 LXX additional breaks were selected; 262 additional Great Isaiah
Scroll narration-projection cues were selected. 90 within-verse MT markers were not
arbitrarily rounded to verse boundaries. This was a full native-ID scan and targeted
contextual review, not a claim that each editorial paragraph is uniquely correct.
737 LXX candidate mappings held rather than asserted. Existing NT editorial layout is unchanged.

The [quotation punctuation audit](typography-quote-audit.json) covers 54,110 NT/MT/LXX
Direct English verses; 1,375 substantial candidate blocks matched the conservative policy.
Separately screened 1,290 Scroll Direct English verses; 22 matched. The Scroll
projection only uses the actual extant Scroll data and does not fill Isaiah 2:10.

[Red-letter evidence](red-letter-evidence.json) covers all 7,939 native NT verses screened,
2,069 candidate union records, 2,024 included and 45 explicitly withheld (with reasons).
425 individual English speech-boundary reviews, 1,172 independently corroborated
whole-verse assignments, 427 independently corroborated partial spans. Exact Direct
English UTF-8 SHA-256, native identity and Unicode codepoint start/end checks guard each
display span; no fallback to a different verse or translation. This metadata is not
an exhaustive or infallible catalogue of Christ’s words. Ambiguous John 3/Revelation
speaker boundaries are intentionally not automatically asserted.

Local compact-root browser verification at 1280/390 CSS pixels: Acts 1 red speech off/on/off,
Greek→English restoration, native Genesis 1, Psalms 78, Exodus 38, 1 Kings 12, Daniel 3 MT
and LXX exact-text roundtrips. Existing controlled narration-follow fixture passed:
NT Greek, OT Hebrew→Greek, paused repaint without scroll, manual literal override
and independent Scroll English speech with exact native highlighting. No recording changes.

## Quotation lead-in layout follow-up

**Shipped and verified v0.3.87 (December 27):** Keep narrative lead-ins and their verse/connection markers at the ordinary paragraph margin, while only the actual substantial quotation is indented. Re-scan all 55,400 native Direct English verses across MT, LXX, NT and Scroll: 1,397 eligible blocks, 1,107 containing nonblank lead-ins, 106 closing narrative phrases. Local desktop and phone-width checks verify Acts 1:7, Genesis 1:14 (both witnesses), long wrapped John 21:17, visible/hidden verse numbers, closing phrases, red-letter toggles, alternate text layers and controlled narration/highlighting. No text, audio, source or rights changes. Owner-approved [bounded verification 52169189992](https://github.com/darethehair/DirectBible/actions/runs/52169189992) passed in 13m29s (parallel reader step 418s; final offline browser step 118s); [Pages deployment 52171027714](https://github.com/darethehair/DirectBible/actions/runs/52171027714) succeeded. Exact source `4273c46f03823f7c70cc2a184c3b918c4f1b6267`, tree `f250ff3907275863bd44f9d63b964b12444682d0`, public commit `1a63fd7b7f15df8ea29cf14b213bb168f2bf2812`, tree `95de80f329347c5db1df6f3387e4e26c97440bd7`. Artifact 18000547016 SHA-256 `0a3b1797be68b0b022b77ffc8b8b149762bc7d686010552f5b3db5d2904ae586`; 130 receipt files, 2,158 inventory records, 589 native dependency/worker hashes, all 260 NT pins and 3,392 public blobs reconciled; exactly four changed public files all matched live. No cold audit or workflow change. [Boundary audit](quote-boundary-audit.json). The quotation eligibility and all text/source/audio bytes are unchanged.

## Genesis 1 editorial sequence follow-up

For v0.3.88, the repeated divine utterances in native MT and LXX Genesis 1 use one contextual exception: all eleven authored balanced speech spans per witness are formatted consistently (including short/single-verse utterances), with narrative lead-ins and closing text unindented. No general quotation threshold change elsewhere. Verified live in v0.3.88 (see developer handoff).

Initial bounded v0.3.88 run 52176681354 correctly rejected a hit-testing regression at Genesis 1:26: the displaced narrative lead-in intercepted clicks on the adjacent connection marker. The candidate raises the positioned marker stacking order above the narrative box, leaving line positioning and source text unchanged. The unchanged existing connection-marker test and additional real pointer checks across both Genesis 1 witness columns at 1280 and 390 pixels passed locally. Exact repaired bounded verification passed.

Owner-approved [bounded verification 52189063818](https://github.com/darethehair/DirectBible/actions/runs/52189063818) passed in 17m35s (parallel reader step 569s; final offline browser step 152s); [Pages deployment 52191162097](https://github.com/darethehair/DirectBible/actions/runs/52191162097) succeeded. Exact source `052e8f473932e4b744341404bcd44e7fa513e20a`, tree `8a6ceb33944b37dd4337bf5d3d0260c7ca8b1c66`, public commit `7db429a4453d4d904b3a1a6360dc62ebcc77c072`, tree `31730d45c1c695e858790a23cb7266581fde29cd`. Artifact 18006924143 SHA-256 `06a668a3b84585f94941fd37ef73198be337b9caf8c1de0e445824b486a3a018`; 130 receipt files, 2,158 inventory records, 589 native dependency/worker hashes, all 260 NT pins and 3,392 public blobs reconciled; all five changed public files matched live. The initial gate 52176681354 failed on a genuine Genesis 1:26 connection-button pointer interception; stacking order fixed and real clicks tested across both witnesses and viewport widths. Run 52187491938 skipped before a runner started because the tag was missing; run 52187605866 passed compressed tests but failed the native timeline keyboard-pan assertion. Timeline production code was unchanged from v0.3.87; original isolated test passed 24/24 locally, and the focus/right-edge readiness and actual URL-change assertion passed 12/12 further 3x CPU-throttled tests. Final successor changes only that test relative to the previously approved repaired app. No cold audit or workflow change.


## Verified English reading faces (v0.3.94)

Literata, EB Garamond and Atkinson Hyperlegible regular Latin derivatives retain separate SIL Open Font License 1.1 notices and copyrights. They are based on pinned Google Fonts revision d50d12f162efc7bde4ce60f64b03949c56c9f317; [font provenance, exact checksums and source build instructions](https://github.com/darethehair/DirectBible/blob/b3093b5f0df35e9be920e91a4d9e0f31dd579614/integration/fonts/README.md). Locally bundled WOFF2 and equivalent TTF for PDF/EPUB; no external runtime connection, unchanged source Scripture and original-script typography. Actual browser rendering, PDF/EPUB, and disconnected reader use verified in v0.3.94.
