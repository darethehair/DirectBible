# NT non-audio lexical and concordance follow-up

Prepared against the exact verified v0.3.75 application source and public corpus. This is a targeted source/word-study correction, not a retranslation. No Greek source, transliteration, Direct English, direct-link alignment or prerecorded audio change.

## Source and scope

- Pinned comparison: MorphGNT SBLGNT at `aaed91e57c8e4a8dc9a2383e129ca5e75fe6393d`; occurrence positions checked against actual native Greek.
- STEP Bible / Tyndale House, Cambridge TBESG, pinned revision `5de0a47f35f0fc13dfe1430d104e5db8a4285f9c`, Git blob `d61029c1f7aaaa629d272aa4bc2ba14678ede0de`, SHA-256 `734a5b64a1152f67604bf09d32f15c0ba537151961752fcf168087b41b4d93ea`, CC BY 4.0.
- 14 reviewed occurrence corrections in 11 verses; eight native records change, three need index only. Five previously missing index positions recovered; 14 compound, foreign, or not independently matched positions deliberately retained as unavailable.
- Native word IDs and Direct English hashes are pinned individually in the exact reversible plan. Existing recorded narration is unaffected.

| Reference | Native occurrence | Previous index | Corrected index | Evidence |
|---|---|---|---|---|
| James 1:25 | ποιήσει (w24) | G4160G — V-FAI-3S — work to be done | G4162 — N-DSF — doing | Dative feminine singular of ποίησις, governed by ἐν and τῇ. Not a future verb, despite homographic form. Pinned TBESG G4162 full entry explicitly cites James 1:25. |
| James 1:25 | αὐτοῦ (w25) | G0846 — P-GSM — by him | G0846 — P-GSM — of him | Dependent genitive of αὐτός belongs to the noun ποίησις; not a passive verbal agent. |
| John 1:33 | ᾔδειν (w3) | G1492H — V-2LAI-1S — knew | G1492I — V-2LAI-1S — knew | Imperfect-sense pluperfect of οἶδα: know, not see. |
| John 2:9 | ᾔδει (w12) | G1492H — V-2LAI-3S — he knew | G1492I — V-2LAI-3S — he knew | The banquet master did not know the origin; servants knew. |
| John 2:9 | ᾔδεισαν (w18) | G1492H — V-2LAI-3P — knew | G1492I — V-2LAI-3P — knew | The servants knew the origin. |
| John 8:11 | κρίνω· (w17) | Missing | G2919 — V-PAI-1S — am judging | Present indicative first singular in Οὐδὲ ἐγώ σε κρίνω. Same form and parse indexed four times. |
| John 8:19 | ᾔδειτε, (w21) | G1492H — V-2LAI-2P — you had known | G1492I — V-2LAI-2P — you had known | Conditional knowledge of Jesus and the Father, not seeing. |
| John 8:19 | ᾔδειτε. (w27) | G1492H — V-2LAI-2P — you have known. | G1492I — V-2LAI-2P — you have known. | Conditional knowledge of Jesus and the Father, not seeing. |
| John 11:41 | ὁ (w5) | G3757 — ADV — where | G3588 — T-NSM — the | Definite article introducing Jesus, not the adverb οὗ (where). |
| John 14:7 | ᾔδειτε· (s9) | Missing | G1492I — V-2LAI-2P — you would have known | Pluperfect indicative active second plural of οἶδα, knowledge in the conditional context; pinned TBESG G1492I (to know) rather than G1492H (see), consistent with verified same form. |
| John 21:17 | εἶπεν (s20) | Missing | G2036 — V-2AAI-3S — he said | Same lemma and morph indexed 611 other times, including the first εἶπεν in this verse. |
| John 21:25 | χωρήσειν (s20) | Missing | G5562 — V-FAN — to have room for | Future active infinitive of χωρέω; pinned dictionary includes this sense and verse, native authored metadata agrees. |
| Jude 1:5 | Ἰησοῦς (s10) | Missing | G2424G — N-NSM-P — Jesus | Actual SBLGNT Ἰησοῦς; not harmonized to alternate Lord reading or Joshua. G2424G indexed 458 other nominatives; G2424J is Jesus called Justus and G2424I Joshua. Preserve witness variant note. |
| Luke 2:36 | παρθενίας (w22) | G3932 — N-GSF — marriage | G3932 — N-GSF — virginity | Genitive of παρθενία, the actual word; the Direct rendering already says virginity. |

## James 1:25 dictionary correction

The source noun ποίησις (G4162) was absent from the trimmed NT dictionary. Add exactly its pinned TBESG entry. The source brief gloss “he did” conflicts with its own noun morphology and definition, which includes “a doing” and cites James 1:25. The displayed brief gloss is therefore modified to “a doing”; retain the original full definition, exact Greek headword and romanization, source revision, licensing and attribution. The separate possessive αὐτοῦ is rendered literally “of him,” not “by him.”

## Verification

Executed the production adapter against all 260 exact authenticated v0.3.75 compressed NT chapters (7,939 verses). Eight actual native changes, all other records identical after exact reverse checks; 14 index rows changed, coverage 137,722 → 137,727 of 137,741 lexical positions, 14 explicit gaps retained. All Greek, Direct and roman text and English/Greek/roman postings match; wrong preimage rejected. The existing source-identity gate reverses this follow-up before prior NT alignment repairs because John 11:41 overlaps the earlier repair. Add native word-panel checks at both 1280 and 390 px, including dictionary display for G4162. Actual browser/candidate combined production and deployment gate remain pending.

Exact production plan SHA-256: `4bf8373db219ba1be6183fc53183348af570bb4e21ada41c639239eba09c3a7e`
Derived concordance SHA-256: `82c06021973bd2b0caa7935e2d47c248dc6b9946e3ee305dd47b299cc6d9d6d1`
Derived lexicon SHA-256: `3525b796b972923578834765c30f7e219dd92bc6665639a5f323904c3451b4ea`

Combined v0.3.76 pristine-input production stage and independent source-identity gate also passed; exact concordance and lexicon SHA-256 match the independent actual v0.3.75 replay above. Eight raw NT chapter fingerprints changed relative to v0.3.75, all other 252 unchanged. No new Direct English changes. Browser/deployment verification pending.
