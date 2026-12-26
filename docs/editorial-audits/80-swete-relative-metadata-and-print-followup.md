# Swete relative-word metadata and printed-source follow-up (v0.3.76 candidate)

**Status: proposed, not yet deployed.** Baseline: [verified v0.3.75 source](https://github.com/darethehair/DirectBible/tree/fd41b5857b386ed851ca0c556097be8783572343). This is targeted source and occurrence review, not comprehensive retranslating or certification.

## Scope and evidence

The complete 22,958 LXX native-record corpus was screened for the selected relative-pronoun/adverb, negative and copula confusions. The reviewed proposals comprise 466 metadata occurrences and 27 print-affected records (465 unique native records after four overlaps); 463 are included in this candidate: 438 metadata-only records and 25 print-verified records, including four overlapping metadata/print records. Preserve authentic differences between Swete, MT, Old Greek Daniel and the other witnesses. Native identifiers, ordering and correspondence remain fixed. No MT, NT or Scroll text is changed by this LXX batch and no prerecorded LXX audio exists.

The sparse [exact correction spec](../../integration/swete-followup-exact.json) identifies the v0.3.75 full native record input and output SHA-256, every reviewed field delta and occurrence/source evidence. The production transform rejects unexpected preimages/output and metadata-only changes outside morphology/lemma identity. The independent source-identity verifier reverses the newest spec before earlier editorial transformations and verifies coverage. Six additional browser scenarios check exact source words, labels and bidirectional linkage at both existing viewport widths. This note does not claim a browser gate has passed before it actually does.

## Print-verified records

Direct comparison is to the corresponding historical printed Swete edition, not the reading found in a different critical edition. The complete URL, image digest and exact observed reading are recorded in the spec; the source digital artifact is not mutated.

| Native ID | Print observation | Printed source |
|---|---|---|
| lxx/swete-old-greek/Dan/7/5 | μετʼ αὐ- / τὴν ἄλλο θηρίον; τρία πλευρὰ ἦν | [Page image](https://iiif.archive.org/iiif/oldtestamenting03swet$572/full/1300,/0/default.jpg) |
| lxx/swete-old-greek/Dan/8/4 | καὶ οὐκ ἦν ὁ ῥυόμενος | [Page image](https://iiif.archive.org/iiif/oldtestamenting03swet$576/full/1300,/0/default.jpg) |
| lxx/swete-old-greek/Dan/8/5 | καὶ ἦν τοῦ τράγου κέρας | [Page image](https://iiif.archive.org/iiif/oldtestamenting03swet$576/full/1300,/0/default.jpg) |
| lxx/swete/1Chr/26/10 | ὅτι οὐκ ἦν πρωτότοκος | [Page image](https://iiif.archive.org/iiif/oldtestamenting02swet$72/full/1300,/0/default.jpg) |
| lxx/swete/1Kgs/10/5 | τοὺς οἰνοχόους αὐτοῦ; ἣν ἀνέφερεν | [Page image](https://iiif.archive.org/iiif/oldtestamentingr01swetuoft$731/full/1300,/0/default.jpg) |
| lxx/swete/2Chr/5/10 | οὐκ ἦν ἐν τῇ κιβωτῷ; ἃς; Χωρήβ | [Page image](https://iiif.archive.org/iiif/oldtestamenting02swet$87/full/1300,/0/default.jpg) |
| lxx/swete/2Chr/9/13 | ἦν ὁ σταθμὸς | [Page image](https://iiif.archive.org/iiif/oldtestamenting02swet$95/full/1300,/0/default.jpg) |
| lxx/swete/Ezek/23/39 | καὶ ἐν τῷ σφάζειν αὐ- / τοὺς τὰ τέκνα αὐτῶν | [Page image](https://iiif.archive.org/iiif/oldtestamenting03swet$458/full/1000,/0/default.jpg) |
| lxx/swete/Ezek/37/25 | Visually verified οὗ κατῴκησαν ἐκεῖ οἱ πατέρες and ὁ δοῦλός μου ἄρχων εἰς τὸν αἰῶνα. Two digital transcription defects; existing meaning preserved. | [Page image](https://iiif.archive.org/iiif/oldtestamenting03swet$491/full/1300,/0/default.jpg) |
| lxx/swete/Gen/40/9 | ἐν τῷ ὕπνῳ μου ἦν ἄμπελος | [Page image](https://iiif.archive.org/iiif/oldtestamentingr01swetuoft$110/full/1300,/0/default.jpg) |
| lxx/swete/Isa/30/32 | ὅθεν ἦν αὐτῶν ἡ ἐλπὶς; ἐφʼ ᾗ | [Page image](https://iiif.archive.org/iiif/oldtestamenting03swet$180/full/1300,/0/default.jpg) |
| lxx/swete/Jer/4/23 | Ἐπέβλεψα; οὐκ ἦν τὰ φῶτα | [Page image](https://iiif.archive.org/iiif/oldtestamenting03swet$256/full/1300,/0/default.jpg) |
| lxx/swete/Jer/4/25 | οὐκ ἦν ἄνθρωπος | [Page image](https://iiif.archive.org/iiif/oldtestamenting03swet$256/full/1300,/0/default.jpg) |
| lxx/swete/Jer/45/7 | ὁ βασιλεὺς ἦν ἐν τῇ πύλῃ | [Page image](https://iiif.archive.org/iiif/oldtestamenting03swet$356/full/1300,/0/default.jpg) |
| lxx/swete/Jer/52/19 | ἃ ἦν ἀργυρᾶ | [Page image](https://iiif.archive.org/iiif/oldtestamenting03swet$372/full/1300,/0/default.jpg) |
| lxx/swete/Jer/52/7 | ὃ ἦν κατὰ τὸν κῆπον; Χαλδαῖοι | [Page image](https://iiif.archive.org/iiif/oldtestamenting03swet$371/full/1300,/0/default.jpg) |
| lxx/swete/Job/1/1 | καὶ ἦν ὁ ἄνθρωπος | [Page image](https://iiif.archive.org/iiif/oldtestamenting02swet$541/full/1300,/0/default.jpg) |
| lxx/swete/Job/1/3 | καὶ ἦν τὰ κτήνη | [Page image](https://iiif.archive.org/iiif/oldtestamenting02swet$541/full/1300,/0/default.jpg) |
| lxx/swete/Mal/2/6 | νόμος ἀληθείας ἦν | [Page image](https://iiif.archive.org/iiif/oldtestamenting03swet$120/full/1300,/0/default.jpg) |
| lxx/swete/Nah/2/9 | οὐκ ἦν ὁ ἐπιβλέπων | [Page image](https://iiif.archive.org/iiif/oldtestamenting03swet$79/full/1300,/0/default.jpg) |
| lxx/swete/Ps/13/5 | οὗ οὐκ ἦν φόβος | [Page image](https://iiif.archive.org/iiif/oldtestamenting02swet$245/full/1300,/0/default.jpg) |
| lxx/swete/Ps/43/13 | καὶ οὐκ ἦν πλῆθος | [Page image](https://iiif.archive.org/iiif/oldtestamenting02swet$289/full/1300,/0/default.jpg) |
| lxx/swete/Ps/88/51 | οὗ ὑπέσχου | [Page image](https://iiif.archive.org/iiif/oldtestamenting02swet$354/full/1300,/0/default.jpg) |
| lxx/swete/Ps/88/52 | οὗ ὠνείδισαν … οὗ ὠνείδισαν | [Page image](https://iiif.archive.org/iiif/oldtestamenting02swet$354/full/1300,/0/default.jpg) |
| lxx/swete/Zech/3/3 | Ἰησοῦς ἦν ἐνδεδυμένος | [Page image](https://iiif.archive.org/iiif/oldtestamenting03swet$101/full/1300,/0/default.jpg) |

## Held separately

- 1 Kings 9:26: additional grammatical decision; do not force a neuter relative reading.
- 1 Kings 10:24: actual missing printed clause; substantive new wording requires a separate decision. Do not silently insert it.
- Four genitive-relative ambiguous occurrences (2 Samuel 15:20; 1 Chronicles 13:6, 22:14; Hosea 10:9) remain separately flagged, not forced.
- Audio-affecting MT and NT translation proposals are unrelated to this LXX correction batch; keep those and their recordings unchanged pending synchronized release.

## Acceptance

All 463 complete before/after records already passed exact local validation and reverse replay, plus negative test of a corrupted predecessor. Full pristine-input production staging, exact corpus comparison, derived whole-Bible search, and integrated desktop/mobile/offline acceptance are separate checks to record after execution. Do not treat this private candidate as public.


### Actual private production-data acceptance (December 26)

Entire canonical staging from pinned pristine files completed in 134 seconds. Independent source identity passed. Exact v0.3.75 comparison reversed each proposed record; 135 changed shards, 60 unchanged bytes, 122 canonical reversed shard hashes, 13 exact previous pristine shards decoded and compared without imposing canonical serialization. All 46,171 records accounted: 463 changes, 45,708 unchanged, including all 23,213 MT records and 33,233 unchanged neighbors in changed shards. Whole-Bible search built 55,400 native IDs in 47 seconds, including unchanged MT and Scroll payloads. Actual integrated browser gate remains pending.
