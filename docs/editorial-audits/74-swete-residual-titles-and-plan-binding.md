# Residual printed Swete title review and reading-plan binding — December 25, 2026

The v0.3.69 first exact gate [51789419007](https://github.com/darethehair/DirectBible/actions/runs/51789419007) on cf9ca403316a3029328fc99de71148ca0971933d passed general verification, preservation, Scripture connections, divine names, editorial application/source identity, and narration playback tests preceding the failure. It stopped in the native-reader plan playback test because the plan weights retained the old full corpus index fingerprint cd4c5778950c3076477c5bdc36326105f5a400ab8b0f2da9af25e3843bfde0e2, while the authenticated hosted editorial output had 6ca4e5517bbdaee969d5f8fdc1b5b2bf7f3a84698c5c9bda0ff95e8ad14083f3. The full cold browser audit **never started**. No publication or automatic retry.

## Reading-plan fix

The existing reading-plan payload is weighted by the canonical MT Direct English text, not by LXX titles. Independently verified all 23,213 MT word counts (whitespace-separated Direct English) and native sequence using SHA-256-verified public v0.3.68 shards (194 shards including MT). The ordered native IDs now carry their own digest. At editorial staging, validate those IDs and every existing weight against the actual staged MT records, then bind the original strict full-index SHA-256 check to the newly generated index. The browser still rejects stale or unknown bytes; reordered MT IDs, a changed MT word count, missing IDs or malformed weights fail closed before native browser verification. Changed MT plans require review rather than silently changing reading allocations or progress. Real exact plan logic verified a 31,152-record combined OT/NT catalog, first day queue Genesis 1:1–31, 2:1–25, 3:1–24 and rejection of the stale predecessor index. Browser automation binary unavailable locally, so actual native-reader/browser verification is required on the successor.

## Residual title scan

An independently targeted accent/case-folded search for tau-rho title-like forms across all 39 pinned source inventory entries covered 38 First1KGreek XML files (locked SHA-256 verified) and the separate pinned Ecclesiastes source (26 OpenLXX text pages, exact Git blob hashes; zero matches). Verified the 222 public Ecclesiastes native Greek verses separately. Genuine Tyre/Tyrian forms in their own geographic contexts are retained (e.g. Joshua 19:29,35; 1 Kings 7:2; Ezekiel 28:2); no blanket replacement. Six further native Swete verses not identified by the upstream delta have seven misread title forms, independently checked in the printed 1901 Swete scan. Two omitted printed words in the same clauses are also restored with exact source and layer links. The approved earlier 64 records remain unchanged.

| Native verse | Print evidence | Correction |
|---|---|---|
| Deut 1:45 | [p.342 / n373](https://archive.org/details/oldtestamentingr01swetuoft/page/n373/mode/1up) | ἔναντι Κυρίου τοῦ θεοῦ ἡμῶν; Τυροῦ→Κυρίου, Tyre→the Lord |
| Deut 8:6 | [p.359 / n390](https://archive.org/details/oldtestamentingr01swetuoft/page/n390/mode/1up) | Κυρίου; restore πορεύεσθαι and link pre-existing “to walk” |
| Deut 12:18 | [p.369 / n400](https://archive.org/details/oldtestamentingr01swetuoft/page/n400/mode/1up) | ἐναντίον Κυρίου τοῦ θεοῦ σου (twice) |
| Deut 27:9 | [p.396 / n427](https://archive.org/details/oldtestamentingr01swetuoft/page/n427/mode/1up) | εἰς λαὸν Κυρίῳ; restore literal title and native ownership of supplied Direct English |
| Deut 32:9 | [p.411 / n442](https://archive.org/details/oldtestamentingr01swetuoft/page/n442/mode/1up) | καὶ ἐγενήθη μερὶς Κυρίου λαὸς αὐτοῦ Ἰακώβ, σχοίνισμα κληρονομίας αὐτοῦ Ἰσραήλ; restore Jacob, retain Israel |
| Num 29:12 | [p.320 / n351](https://archive.org/details/oldtestamentingr01swetuoft/page/n351/mode/1up) | ἑορτὴν Κυρίου ἑπτὰ ἡμέρας; Τυροῦ→Κυρίου, Tyre→the Lord |

All correction records carry exact reversible field patches, pre/post hashes, print evidence, stable native IDs, token offsets, morphology, linkage and accounting. These six records alter Direct English in three only; no MT, NT, Scroll or prerecorded audio changes. No other suspected divine-title τυρ forms were identified in this bounded inventory search. This does not certify unrelated OCR issues; preserve separately reported candidates and verify actual print before altering any additional record.

The successor remains v0.3.69; no second cold run or publication began as part of this repair. No workflow or admission changes.

## Final successor fixture

All 70 reviewed records replay and reverse exactly. The 39 affected public native shards retain 4,810 unaffected MT records and 4,667 unaffected LXX records unchanged. The final exact staged index SHA-256 is 9f1132bc1823783864db1d2f4c56082f1cc2cee5a6df0c3556802ee704eb7c79. The reading-plan bind validates 23,213 MT counts and native IDs; the four new targeted unit cases and existing concordance unit suite pass. Nine additional source occurrences (seven titles plus two restored words) extend the existing actual reader gate without weakening assertions.
