# Greek title carry-through: bounded release audit

The two originally registered NT examples remain corrected on the staged reader. At Romans 3:26, pinned θεοῦ (source ID `s5`) links to “God” in both literal and direct English; at 2 Timothy 2:14, pinned κυρίου (`s6`) links to “Lord” in both. Both keep their Greek source text.

## Reproducible surface checks

The [read-only audit](tools/audit-greek-title-carrythrough.py) takes a staged reader root: `python3 docs/editorial-audits/tools/audit-greek-title-carrythrough.py <staged-root>`. The [recorded JSON result](evidence/68-greek-title-carry-through-result.json) includes the input digest and controls. It walks the NT book and chapter manifests and the content-addressed OT verse parts. For each NT verse it looks for a matching Greek title surface left in literal English, including when there is no alignment link. The set consists of explicit θεός and κύριος inflections, normalized for case, accents and contiguous punctuation. A separate whole-word check looks for standalone “Yahweh” or “YHWH” in either English layer of each Greek witness.

On the locally staged editorial candidate (audit input digest `6a9dba5fb9dd1caa6206deaa6aa70dc72ac6a5317aa19cf983a5a267075c44dc`):

- 260 NT chapter files, 7,939 NT verse records and 2,021 matching Greek source tokens; no matching title surfaces left in NT literal English.
- 7,939 NT and 22,609 Swete records; no standalone “Yahweh” or “YHWH” in either Greek witness’s English layer.
- In-memory controls detected both linked and genuinely unlinked injected echoes and verified an English negative, Greek normalization and name word boundaries. No shipped data changed.

This confirms a **specific carry-through failure class** and two tracked examples. It does not certify every title’s translation, choice of lexical metadata, plural sense, or alignment, or classify ordinary personal and place names. It neither removes the shared release gate nor changes the MT naming policy.
