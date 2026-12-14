# NT literal Greek carry-through and two reading mismatches

Scope: the exact reader pinned by DirectBible, DGTBible v0.157 at 6c388d2280b9b4bb6b65ea8704588d548cedbdea. This does not establish what the latest reader displays or which textual reading should be adopted. No protected edits.

All 174 occurrences from the prior exact Greek carry-through screen match positions marked **synthetic** in the bundled TAGNT-derived sources when compared in verse order. The direct layer has a linked token containing Latin letters for 169 positions; this is a link-presence check, not a semantic guarantee. Five have no such direct link:

| Reference | Shipped Greek carried into literal | Direct English check |
| --- | --- | --- |
| Luke 20:26 | τοῦ | Direct uses “a saying.” The article has no separate direct link; this alone is not a different Greek reading. |
| 1 Corinthians 2:1 | μαρτύριον | **Reading mismatch:** shipped Greek says “testimony”; direct “mystery” corresponds to a different reading. The noun has no direct link. |
| 2 Corinthians 1:7 | ἡ | Direct renders the clause “our hope for you is firm”; the literal layer leaves the initial clause in Greek, and the article has no separate direct link. |
| 1 Timothy 6:21 | Ἡ | Direct renders the closing “Grace be with you”; the literal layer leaves the closing phrase in Greek, and the article has no separate direct link. |
| Hebrews 2:9 | χωρὶς | **Reading mismatch:** the shipped Greek has χωρὶς θεοῦ (“apart from God”); direct “by the grace of God” corresponds to a different reading. The word has no direct link. |

Neither verse has an inline note. The separately loaded Hebrews 2:9 editorial note explicitly says the reader displays χάριτι θεοῦ (‘by the grace of God’) and describes χωρὶς θεοῦ as the alternative. The pinned reader actually displays χωρὶς θεοῦ. No separate editorial note is present for 1 Corinthians 2:1. Before any change, confirm the project’s intended source reading and the current reader’s state; then reconcile Greek, literal, direct, links, and any note together. Do not silently adopt either reading or infer a theological intent.

The 174-row comparison reuses the pinned alignment and TAGNT evidence without changing the source. Local evidence SHA-256: 2f363a21859cd921a39ba3054662482d41ed0382c456c6b1d19c8060b7fd8949.

## Exact upstream pin confirmed

The edition manifest points to Faithlife/SBLGNT revision d7f35adca9ec410e1d1499c63b4dd989d76c8d4d. The publisher’s [1 Corinthians running-text file](https://github.com/Faithlife/SBLGNT/blob/d7f35adca9ec410e1d1499c63b4dd989d76c8d4d/data/sblgnt/text/1Cor.txt#L32) at that exact revision has μαρτύριον, and its [Hebrews running-text file](https://github.com/Faithlife/SBLGNT/blob/d7f35adca9ec410e1d1499c63b4dd989d76c8d4d/data/sblgnt/text/Heb.txt#L23) has χωρὶς θεοῦ. The Greek display agrees with this pin in the two cases. If the owner retains the recorded source edition, the proposed repair is to bring the English, links, and notes into line with that edition, not change the Greek to match the English. No revision approved or applied.

I also compared all 7,939 displayed Greek NT verse records against the 27 running-text files at that same exact publisher pin. All verse IDs and normalized running-text strings matched, including punctuation after removing only apparatus marks and whitespace and normalizing Unicode/apostrophe forms. The 27 non-verse book headings were accounted for separately. This validates the displayed Greek legacy pin; it does not validate English meanings that differ from it. Publisher comparison evidence SHA-256 72f1be904c1e7f274d80d5194c33db573f22863b2075470f0d496720a3381aa4.
