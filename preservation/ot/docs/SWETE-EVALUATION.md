# Swete candidate evaluation — 2026-11-29

Recommend the original First1KGreek TEI for the Genesis 1 pilot, pending owner approval. This is a candidate edition change from Rahlfs to Swete. It applies only to the experimental pilot.

## Provenance and reuse

Swete, *The Old Testament in Greek*, Cambridge University Press, 1901, volume 1. The [pinned First1KGreek TEI](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg001/tlg0527.tlg001.1st1K-grc1.xml), CTS `urn:cts:greekLit:tlg0527.tlg001.1st1K-grc1`, identifies the University of Leipzig digital edition (2015), credits Digital Divide Data for correction and encoding, links the printed scan, and declares [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The [Perseus edition page](https://beta.perseus.tufts.edu/urn%3Acts%3AGreekLit%3Atlg0527.tlg001.1st1K-grc1%3A1/) confirms these terms. They permit redistribution and commercial reuse with attribution, change notices and ShareAlike for adaptations. Recommend publishing the adapted pilot Greek dataset under CC BY-SA 4.0. Its attribution should identify Swete, First1KGreek/Open Greek and Latin, University of Leipzig and the TEI contributors.

## Checks

- Exact raw TEI SHA-256: `6e410d3e8eae24874f103b63047ac89c7227c2733474cddbb592cf6c37e717f3`. Parsed 50 chapter elements and verified ordered verse elements 1 through 31 in chapter 1. Full-book textual accuracy and full-corpus inventory remain outside this evaluation.
- Compared Nathan D. Smith's [word-list export at 26bad3e](https://github.com/nathans/lxx-swete/tree/26bad3eb42bba98471d154c954e36a6f30a0279d), which declares CC BY-SA 4.0 for its data. `data/01.Genesis.txt` SHA-256: `b5abf507f757de3c96f3e44944515dba46d6e5b9edd8e653d7ce6096588c5ce6`. Genesis 1 has 31 references and 753 rows. Rows contain a reference and surface text, with no lemma or morphology fields. This export strips some editorial markup and is useful as a comparison fixture, while the TEI preserves the markup.
- The spot checks retain the Greek day-two goodness in 1:8 and the single image expression in 1:27. Both digital forms have a repeated day noun in 1:31, and the TEI contains bracketed readings and apparent transcription anomalies elsewhere. The word list derives from the TEI, so agreement is no independent confirmation. Collate Genesis 1 against the linked printed scan before authoring. Keep the TEI immutable and document any verified transcription corrections separately from manuscript readings and editorial notation.
- Neither evaluated artifact supplies word-level parsing. Author and review Greek lemmas and morphology against the approved Swete text alongside translation and alignment. Avoid importing Rahlfs tags or assuming matching positions between editions. The source works for a chapter pilot with this manual step. Morphology effort and alternate-witness coverage still need evaluation before any scaling.

No edition pin was changed. No source data was committed or published. The Hebrew source and canonical scope stay as specified.
