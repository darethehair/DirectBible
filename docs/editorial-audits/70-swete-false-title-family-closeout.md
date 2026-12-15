# Swete false-title family: original review closed

The [original lemma-family review](11-swete-lemma-families.md) identified 120
occurrences for context review, not 120 defects. Reconciliation uses exact
native verse and source-occurrence IDs against the staged Swete witness, including Old Greek Daniel.
The [record-level evidence](evidence/70-swete-false-title-family-result.json)
records the pinned spelling, old label, current lemma and morphology for
each occurrence. The approved metadata patch in the pre-closeout revision
has Git blob `07e662b11598a6244fe9576322b51584e9eadb15`.

| Result | Occurrences |
| --- | ---: |
| Previously corrected to an appropriate lemma | 48 |
| Ambiguous lemma intentionally withheld | 13 |
| Existing annotation retained in context | 59 |
| **Total reviewed** | **120** |

The 13 withheld labels are 12 Tyre-shaped spellings and the form Κύρου at
Swete 1 Samuel 28:6. Withholding a label does not erase or normalize the
original. Sixteen retained title spellings without earlier verse notes were
checked against the immediate Greek context; their reasons are in the
evidence. For example, in 1 Samuel 23:4 the irregular form describes whom
David asks, and the regular Κύριος appears in the reply clause.

The [read-only replay](tools/audit-swete-false-title-family.py) checks the
content-addressed staged verse parts and each of the 120 exact occurrences,
including pinned surface, lemma, morphology and adjudication category.
Run it with the staged reader root and the evidence JSON as arguments.
This closeout changes no runtime Scripture, alignment or metadata.
It does not certify all Swete metadata, settle the separate person/English
wording question at Job 6:13, or resolve the contracted verbal form at
Leviticus 19:13. These are not newly classified as repairs by this audit.
