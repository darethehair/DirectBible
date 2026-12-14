# DirectBible editorial corrections: first verified batch

Scope: DirectBible only. The build verifies and records the pinned NT/OT inputs before applying this edition's corrections. The original archives, original-language text, transliteration, native verse IDs, correspondence, and the legacy repositories are unchanged. This is not permission to redistribute any upstream work.

| Witness and reference | Correction |
| --- | --- |
| SBLGNT 1 Corinthians 2:1 | Greek **μαρτύριον** (s16) now renders **testimony** in both English layers; links and metadata identify that same occurrence. |
| SBLGNT Hebrews 2:9 | Greek **χωρὶς θεοῦ** renders **apart from God** in both layers. The linked preposition and God retain separate occurrence IDs. The note distinguishes the pinned reading from the alternative **χάριτι θεοῦ**, without resolving theological implications. |
| MT Joshua 24:31 | The second Joshua occurrence (06sh6/1) now links separately to **Joshua**. The adjacent conjunction has its own **and** link. |
| MT Nehemiah 7:69 | Literal **thirty and five hundreds** replaces **three and five hundreds**. The note explains 530 priestly garments, unchanged in direct English, and distinguishes Swete 17:70's thirty. |
| Swete Nehemiah 20:33 | Direct English now reads **house of our God** and links God to the existing θεοῦ occurrence. |
| Swete Exodus 23:13, 2 Chronicles 28:25, Job 6:10 | The noun **gods/God** now links to the original noun alongside its English connector, not to the adjacent adjective or to a supplied token. |
| Swete Malachi 2:14 | **Covenant** links to διαθήκης; **your** remains linked to σοῦ. |
| Swete Isaiah 40:10 | Both original occurrences of Lord remain, and each now links to its own direct English **Lord**. |
| MT 1 Samuel 20:25 | The duplicate supplied **the** was removed; the source-linked article and wall remain. |

## Verification and staging

The correction generator rejects unexpected upstream SHA-256 inputs, validates affected OT graph edges and accounting, and checks that pinned source records and both-testament native references are unchanged. The assisted NT forms, morphology and all non-English concordance postings are unchanged; the revised English postings and affected statistics are regenerated. The provenance artifact records exact upstream and resulting data hashes. Both native reader service workers identify the separately staged editorial cache.

Desktop and mobile tests cover the new wording, the Hebrews note, and forward and reverse occurrence highlighting, including the two separate Lords in Isaiah 40:10. Separate later batches are needed for the comprehensive divine-name policy and the remaining alignment and metadata queues.
