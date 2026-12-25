# Selected Scripture integrity review and Swete print-source errata — 2026-12-24/25

Status: evidence and proposed changes only. No corpus or original source input changed; the v0.3.68 application release preserves all accepted Scripture and source identity. Do not apply these source corrections through the ordinary English editorial overlay. The original digital source and printed edition must remain separately identified.

## Initial selected Genesis audit

Exact live v0.3.67 (source cb0fb5e4e00c1d16828cefa5e22619f4186bb88e; public-site 6dcc8a72ebb379e8ffaedcd457f16c004591c0c1). 38 native records (19 MT, 19 Swete): Genesis 12:1–3; 15:1–6; 22:1–2,11–18. Source-first Hebrew and Greek reviewed independently against exact deployed layers and pinned raw sources. 840 source components, 2,507 alignment edges, 2,520 accounting rows: spans, IDs, reciprocal links and supplied reasons passed. No material Direct English omission or cross-witness substitution identified in this selected scope, not a full-corpus claim.

- lxx/swete/Gen/15/2: Literal English "said" → "says", matching λέγει (present active indicative third singular); Direct already says. Exact component lxx/swete/Gen/15/2/src/1/1; stable IDs and links retained. The historical present can be translated past in idiomatic narrative but Literal should expose the native form.
- lxx/swete/Gen/12/1: δείξω (component lxx/swete/Gen/12/1/src/26/1, parent src/26) is future-indicative/aorist-subjunctive homographic; prospective relative ἢν ἄν favors V.AOR.ACT.SBJV.1SG over current V.FUT.ACT.IND.1SG. See [Smyth §§2545, 2565](https://grammars.alpheios.net/smyth/xhtml/body.1_div1.4_div2.30.html) and the separate native Gen 22:2 prospective construction. Retain English future sense, source letters and links.

Private reversible fixture changes only four JSON paths; inverse restored exact original digest and four deliberately injected errors were rejected. Neither proposal is applied. Prior audit register checked for duplicates. Approximate elapsed 359 seconds (active estimated 314 seconds, not independently timed).

## Bounded Swete source-transcription follow-up

Seven flagged Greek verses, 19 additional Greek context and seven mapped Hebrew context records checked against pinned raw TEI, exact live shards and the actual printed Swete volume. Separate review of all twelve occurrences in [audit 32](32-diplomatic-tyre-lookup.md) and [audit 70](70-swete-false-title-family-closeout.md). The earlier procedure appropriately preserved the raw source, but the 1901 print provides stronger evidence now. Visually inspected scan, not OCR: H. B. Swete, The Old Testament in Greek according to the Septuagint, volume I (Cambridge University Press, 1901), University of Toronto Robarts Library scan. Scan links only, no photos reproduced.

| Exact native occurrence | Pinned digital form | Visually confirmed print | Source scan |
|---|---|---|---|
| lxx/swete/Num/10/33/src/6/1 | Τυρίου | Κυρίου | [Scan](https://archive.org/details/oldtestamentingr01swetuoft/page/n309/mode/1up) |
| lxx/swete/Num/11/2/src/11/1 | Τύριον | Κύριον | [Scan](https://archive.org/details/oldtestamentingr01swetuoft/page/n309/mode/1up) |
| lxx/swete/Num/11/11/src/5/1 | Τύριον | Κύριον | [Scan](https://archive.org/details/oldtestamentingr01swetuoft/page/n310/mode/1up) |
| lxx/swete/Num/13/4/src/11/1 | Τυρίου | Κυρίου | [Scan](https://archive.org/details/oldtestamentingr01swetuoft/page/n313/mode/1up) |
| lxx/swete/Deut/3/12/src/34/1 | Γόδ | Γάδ | [Scan](https://archive.org/details/oldtestamentingr01swetuoft/page/n377/mode/1up) |
| lxx/swete/Num/3/4/src/6/1 | Τυρίου | Κυρίου | [p. 257](https://archive.org/details/oldtestamentingr01swetuoft/page/n288/mode/1up) |
| lxx/swete/Num/32/14/src/17/1 | Τυρίου | Κυρίου | [p. 328](https://archive.org/details/oldtestamentingr01swetuoft/page/n359/mode/1up) |
| lxx/swete/Num/32/32/src/5/1 | Τυρίου | Κυρίου | [p. 329](https://archive.org/details/oldtestamentingr01swetuoft/page/n360/mode/1up) |
| lxx/swete/Deut/1/43/src/12/1 | Τυρίου | Κυρίου | [p. 342](https://archive.org/details/oldtestamentingr01swetuoft/page/n373/mode/1up) |
| lxx/swete/1Sam/5/6/src/4/1 | Τυρίου | Κυρίου | [p. 554](https://archive.org/details/oldtestamentingr01swetuoft/page/n585/mode/1up) |
| lxx/swete/1Sam/6/2/src/17/1 | Τυρίου | Κυρίου | [p. 555](https://archive.org/details/oldtestamentingr01swetuoft/page/n586/mode/1up) |
| lxx/swete/1Sam/7/5/src/14/1 | Τύριον | Κύριον | [p. 557](https://archive.org/details/oldtestamentingr01swetuoft/page/n588/mode/1up) |
| lxx/swete/1Sam/7/6/src/10/1 | Τυρίου | Κυρίου | [p. 557](https://archive.org/details/oldtestamentingr01swetuoft/page/n588/mode/1up) |
| lxx/swete/1Sam/12/14/src/17/1 | Τυρίου | Κυρίου | [p. 567](https://archive.org/details/oldtestamentingr01swetuoft/page/n598/mode/1up) |
| lxx/swete/1Sam/16/14/src/13/1 | Τυρίου | Κυρίου | [p. 577](https://archive.org/details/oldtestamentingr01swetuoft/page/n608/mode/1up) |
| lxx/swete/1Sam/16/15/src/11/1 | Τυρίου | Κυρίου | [p. 577](https://archive.org/details/oldtestamentingr01swetuoft/page/n608/mode/1up) |
| lxx/swete/2Sam/6/9/src/17/1 | Τυρίου | Κυρίου | [p. 623](https://archive.org/details/oldtestamentingr01swetuoft/page/n654/mode/1up) |

**Result:** sixteen divine-title transcription defects (Τυρίου/Τύριον rather than printed Κυρίου/Κύριον) and one tribal-name defect (Γόδ rather than printed Γάδ). Four new title cases currently render Tyrian; twelve earlier diplomatic cases had title lookup withheld; restore Lord/κύριος only with a reviewed print-source errata overlay and appropriate metadata. Deuteronomy 3:12 should identify the tribe Gad, not a deity. Do not replace all Tyre-like words globally.

**Retained genuine witness spellings:** Deut 3:1 and 3:13 have Γὼγ/Γώγ in print ([p.345](https://archive.org/details/oldtestamentingr01swetuoft/page/n376/mode/1up), [p.346](https://archive.org/details/oldtestamentingr01swetuoft/page/n377/mode/1up)). Keep Gog; contextual same-king Og forms occur in 3:3,4,10,11. No MT harmonization.

**Separate possible source losses requiring full-verse source review:** Num 3:4 Abihu; Num 10:33 καὶ vs pinned κοὶ; Num 11:11 ἐπ’ ἐμέ; Deut 3:12 duplicate conjunction and name forms; Deut 3:13 περιχώρον and λογισθήσεται; 1 Sam 7:6 Mizpah and Israel; 1 Sam 12:14 serve; 2 Sam 6:9 Πῶς vs Ἠὼς. Do not reconstruct missing words or adjust wording silently.

The five-token new source correction private fixture was reversible, revalidated all thirty-three scoped records, preserved accounting and edges, and rejected three negative controls. All twelve earlier exact occurrence records and source/shard hashes also verified against actual print. Total follow-up elapsed 9m19s (active not precisely instrumented). Not a comprehensive source audit.

## Required process before applying

1. Keep raw pinned XML, original diplomatic reading and stable identifiers, with explicit reviewed print-based correction records. Obtain independent editorial review and scope approval for true source-identity changes; this is not the ordinary editorial overlay.
2. Reconcile occurrence and layer spans, morphology, transliteration, Literal and Direct English, notes and search/lexical indexes only for evidenced changes; keep legitimate Tyre and Gog readings and independent witness numbers.
3. Verify exact affected records and source manifest, prove unchanged accepted corpus, and perform the existing appropriate release gate. Source changes affect editorial evidence fingerprints; any cold verification requires explicit owner approval. Do not bypass the source identity gate.
4. Keep this catalog pending until verified and deployed; the v0.3.68 atlas/Christ chart release intentionally has no Scripture changes.

## December 25 owner-authorized candidate

The owner approved the documented LXX corrections where prerecorded audio is unchanged. Independent exact v0.3.68 review prepared 19 reversible before/after records. A narrow v0.3.69 candidate admits 16 native LXX records (13 Lord-title corrections, Gad, two Genesis editorial changes). Three title cases (Num 3:4; 1 Sam 7:6,12:14) are held for separate full-verse review because of confirmed source word omissions; no fabricated restoration. Other identified transcription fragments remain explicitly tracked. No MT, NT, Scroll, or prerecorded narration changes.

The reviewed patch records exact before and after hashes and field values, evidence and held cases; the normal editorial replay still authenticates immutable raw inputs and verifies ordinary source identity before the additional conditional Swete transformation. The independent original-source comparator verifies the exact reviewed output, reverses it to the exact ordinary-editorial preimage, then performs every existing source-identity check. No changes to workflow admission or raw assets. The nine touched shards preserve all 1,150 MT and 1,108 unrelated LXX records exactly. Changed native reader fingerprint is not equivalent to the previous release; explicit owner approval for the existing exact-SHA cold gate is required. This candidate is not yet published.


## Superseding full-verse review
All three held records were subsequently independently checked in enlarged printed page scans. The review restored Abioud in Numbers 3:4, two Massephath occurrences and Israel in 1 Samuel 7:6 (four native words including the preposition), and serve in 1 Samuel 12:14. These six genuinely printed words receive new stable occurrence IDs; all meaningful existing source IDs preserved, malformed OCR residue and redundant supplied placeholder explicitly accounted. The resulting preparation corrects 19 exact LXX records, including 16 divine-title forms, tribal Gad, and two Genesis editorial observations. Fifty actual focused observations passed in both desktop and phone-width browsers (25 occurrence probes per width including six restored words, morphology, forward/reverse links). Eleven touched shards retain 1,411 MT and 1,364 unrelated LXX records exactly. All prerecorded MT/NT text/audio and raw inputs unchanged. The earlier 16-record hold statement is historical, not current candidate scope. See [the current upstream comparison](72-swete-upstream-comparison.md) for 45 further title-error candidate verses (47 occurrences) requiring print verification; do not silently apply them. The required owner-authorized cold gate is still pending, no release claim.
