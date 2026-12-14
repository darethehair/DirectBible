# Lexical and morphological metadata audit

Scope: the exact Hebrew/Aramaic MT and Swete OT readers and the pinned Greek NT reader. This inventory checks presence and traceability; counts are not proof that every tag is correct.

## Coverage and confidence

| Source | Source components | Morphology populated | Lemma populated | Meaning of coverage |
| --- | ---: | ---: | ---: | --- |
| MT Hebrew | 461,892 | 461,892 | 415,101 | OSHB-derived metadata; attachment and sense still matter. |
| MT Aramaic | 7,547 | 7,547 | 6,122 | OSHB-derived metadata with Aramaic language tags in the checked places. |
| Swete Greek | 469,650 | 469,650 | 469,650 | Project-authored `pilot-grc` data, not independently verified Rahlfs or TAGNT tagging. |

Many missing MT lemma IDs are valid suffix, article or particle components (e.g. `Sp3ms` on the masculine singular suffix at Genesis 1:11, and the Aramaic article at Ezra 4:8). Do not fill such entries with a convenient neighboring lemma. Some numeric Strong strings append a separate sense marker, including `oshb:2617 a` and `oshb:2617 b`. The similarly spelled proper names in 1 Kings 4:10 and 1 Chronicles 3:20 must not be swept into the *hesed* common-noun count. Greek's populated fields include 3,753 components assigned a fragment morphology class; some may represent damaged digitization and others need contextual judgment.

The NT source tables contain 137,793 rows, 137,617 with a populated Strong field and 137,617 with a morphology field; 191 table rows are flagged synthetic. These are counts in the packaged source tables, not one-to-one counts of unique shipped Greek occurrences. On exact verse order and matching normalized surface, the independent initial audit matched 7,895 of 7,939 verses; separate position checks and the 44 exceptions are described in [title contexts](02-title-contexts.md). A populated dictionary entry does not certify that the exact occurrence has that parsing. The literal carry-through list and synthetic positions in Romans 3:26 and 2 Timothy 2:14 remain separate evidence.

## Confirmed categories for later correction review

- Swete **2 Chronicles 36:22–23** names Cyrus while the shipped lemma maps him to the common title “Lord.” Do not mistake the name for a title because of the similar stem spelling. Swete **Job 9:18** labels a verb of allowing as *Theos*, and **Ezra 3:7** labels *drinks* as *Despotes*.
- Swete **Exodus 30:38**, **Daniel 3:6, 11** and related relative forms include a *Theos* tag on `ὅς` where the words introduce “who/whoever.” Some irregular fragments sharing that shape are a different problem: when a word is reconstructed from fragments, review the entire source association instead of removing all such tags. Swete **Ezekiel 40** has architectural occurrences with a similar false divine-lemma label.
- Swete **Numbers 32:14** retains `Τυρίου` as printed; its contextual reading as Tyre in direct English and the Kyrios metadata cannot both be treated as a certainty. Keep the source and existing note; review tagging and its confidence, not silent source modernization.

The shipped STEPBible dictionaries contain 9,345 Hebrew/Aramaic and 10,822 Greek entries from the pinned `5de0a47f35f0fc13dfe1430d104e5db8a4285f9c` revision. They are lookup resources and not occurrence verification. The separate provenance and rights pass will record the exact named source components and permitted fields. A label declaring unsupported parsing unavailable is preferable to inventing a fully parsed result.

Evidence inventory SHA-256 `a63d79ff174fe5b721a2d12a81b613ad30dd1f9c1c1c5cda83b644ac5ce7a959`. This is a bounded metadata audit: inventory plus verified error classes and examples, not complete linguistic recertification of all populated tags. The unreviewed long tail remains visible for follow-up.
