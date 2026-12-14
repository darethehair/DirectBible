# Candidate source lock — 2026-11-29
Exact Git refs resolved via GitHub API; not a completed import or legal clearance.
| Repository | Commit | Intended use |
|---|---|---|
| openscriptures/morphhb | db6c5c9b46b8f39346f10915ddb1a70dcd429901 | WLC primary text; immutable upstream word IDs; morphology |
| OpenScriptorium/lxx-morph | c91f6b1e8fb3ba37df701e6ae31f675ace71a2b2 | Rahlfs 1935 candidate text, morphology, verse correspondence |
| STEPBible/STEPBible-Data | 5de0a47f35f0fc13dfe1430d104e5db8a4285f9c | TAHOT, TEHMC, TBESH, TVTMS supplementary only |

Reviewed pinned license statements: [OSHB](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/LICENSE.md), [LXX morphology](https://github.com/OpenScriptorium/lxx-morph/blob/c91f6b1e8fb3ba37df701e6ae31f675ace71a2b2/LICENSE-DATA), [STEP](https://github.com/STEPBible/STEPBible-Data/blob/5de0a47f35f0fc13dfe1430d104e5db8a4285f9c/README.md). OSHB declares WLC public domain, annotations CC BY 4.0; credit "Original work of the Open Scriptures Hebrew Bible available at https://github.com/openscriptures/morphhb". LXX provider declares Rahlfs public domain, derives transcription from Eliran Wong; morphology CC BY 4.0; credit Seth Kushniryk, CC BY 4.0, derived from Rahlfs Septuagint (Eliran Wong digital edition). STEPBible CC BY 4.0, credit STEP Bible (https://www.STEPBible.org), document changes. Exclude restricted CATSS/LXXM morphology. Verify upstream Wong provenance and jurisdictional rights before public redistribution; no unrestricted legal conclusion based on README alone.
[Pinned verse pairing README](https://github.com/OpenScriptorium/lxx-morph/blob/c91f6b1e8fb3ba37df701e6ae31f675ace71a2b2/db/seeds/mt_alignment/README.md) declares CC BY 4.0, credits TVTMS, uses English/KJV numbering on MT side, includes unmatched and divergent sections. It also documents statistical MT-LXX word links; these are NOT English translation alignments and must not be used as ground truth. Retain mapping provenance, validate against native references, distinguish excluded apocryphal material from canonical unmatched text. Review alternate Greek witnesses (Daniel, Judges, Joshua etc.) explicitly.
Remaining: download pinned archives, calculate SHA256 per archive and imported file, validate complete source inventory and language metadata, compare selected verses with independent source, verify upstream rights, owner approve component licenses. No raw corpus imported yet. Keep exact source files and immutable IDs; do not use TAHOT corrections to silently alter WLC. MACULA deferred; not needed for initial pilot.

## Pilot audit decision pending

The pinned [OpenScriptorium data license](https://github.com/OpenScriptorium/lxx-morph/blob/c91f6b1e8fb3ba37df701e6ae31f675ace71a2b2/LICENSE-DATA) grants CC BY 4.0 for its morphology and describes the printed Rahlfs edition as public domain. Its attribution identifies the digital edition as Eliran Wong's. Wong's [upstream README](https://github.com/eliranwong/LXX-Rahlfs-1935/blob/master/README.md) declares CC BY-NC-SA 4.0, identifies the main text as derived from CCAT, and requests a CCAT user declaration before downloading data. The [LXXM distribution notice](https://crosswire.org/sword/servlet/SwordMod.Verify?experimental=true&modName=LXXM&pkgType=raw) independently documents CCAT distribution conditions. Wong also documents CATSS adaptations toward Göttingen readings, so the exact relationship to the printed 1935 edition needs verification.

The morphology grant does not resolve the authorization or edition identity of the surface text bundled with it. Review printed-edition status by jurisdiction separately from the digital transcription and any later editorial changes. The Greek candidate is blocked for public redistribution pending documented clearance. Do not bundle it, the older experimental renderings, or a demo derived from it while that decision is pending.

Owner decision: retain the pin and pursue documented clearance for the exact transcription, or authorize investigation of a named alternative such as a pinned Swete transcription with a verified rights chain and compatible morphology. Approving investigation would not itself approve a replacement edition or release. No source archives were downloaded during this audit. Inventory, checksums and source comparison remain pending.

## Approved pilot inputs — 2026-11-29

The owner approved First1KGreek Swete for Genesis 1 and CC BY-SA 4.0 distribution of the adapted Greek pilot dataset. This supersedes Rahlfs for the experimental pilot only. See [the evaluation](SWETE-EVALUATION.md) and [the input lock](../sources/pilot-lock.json). The lock identifies the exact WLC Genesis and Daniel OSIS files and the exact Swete Genesis TEI file. SHA-256 values cover the complete upstream files. Raw files are retrieved into a local cache. Component licenses and attribution travel with the source metadata.

## Exodus source lock — 2026-12-03
The same upstream revisions and editions are retained. `wlc/Exod.xml` Git blob `9397e001f25d14353793a3924d4e9c605cecfc6c` (1,524,391 bytes), SHA-256 `04868367cdacb6ccdc61488e923e20f918172042e6437842a0621f63ac5b847f`; WLC public-domain text / OSHB CC BY 4.0 annotations. Swete Exodus `data/tlg0527/tlg002/tlg0527.tlg002.1st1K-grc1.xml` Git blob `7481f6808b6e9e3c66ea9685d1ac9fd99f7d15f2` (485,894 bytes), SHA-256 `11c5f357ec79815948c6a13b723c95a25328bb64f8f9861e168ee6cb74f8e2ec`; TEI header explicitly identifies Swete 1901, University of Leipzig and CC BY-SA 4.0. Both hashes computed from UTF-8 bytes verified against Git blob SHA-1. Native inventories: 1,213 Hebrew verse elements and 1,160 Greek verse elements (40 chapters; verify exact mapping during authoring). No printed scans used. Source anomalies remain diplomatic and documented.

## Daniel source decision — 2026-12-05

The owner approved **Swete’s Old Greek Daniel** as the primary Greek LXX witness alongside the existing WLC Hebrew and Aramaic pin. The [First1KGreek transcription](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg056/tlg0527.tlg056.1st1K-grc1.xml) identifies Swete’s 1905 volume and CC BY-SA 4.0 in its TEI header. Git blob `b76058d168bee73b68d1eaea1272475e6b7143a1`, SHA-256 `fa8160a315688cd94c30f534de26b9ec6250d4c41ab2059eafff3e43a5a6a465`. Source wording and native references are diplomatic, with textual uncertainties in notes.

Daniel’s Old Greek records use the `lxx/swete-old-greek/Dan/` namespace. A future Theodotion edition would use a separate pin, edition namespace, translation, and correspondence set. The existing reader selects the primary Greek witness. The standard reading sequence follows the Protestant scope, and the project records excluded native passages explicitly. Differences within corresponding canonical passages are retained.

### Daniel reading scope

The source lock covers the complete Old Greek TEI. The Protestant reading sequence excludes the Prayer of Azariah and the Song of the Three in native Old Greek 3:24–90, and the separate Susanna and Bel and the Dragon works. The furnace narrative resumes at native Greek 3:91. Canonical correspondence uses the underlying passage rather than the same verse number, and covers any canonical narrative that shares a verse number with an addition in another witness. The Old Greek details inside corresponding narrative passages remain part of the translation. Chapters 4 and 5 require explicit correspondence because the pin has suffixed labels, reordering, and gaps in its native numbering.

Old Greek Daniel 4 retains the TEI order of native 4:7, 4:9, 4:8 and the lettered native references 4:14a, 4:30a–c, and 4:34a–c. The pinned 4:34c record includes the circular letter and a supplementary banquet account that crosses a marginal chapter marker. Its text remains in its pinned native record and is distinguished from the narrative in native chapter 5.

Native Old Greek Daniel 5:31 records the transfer of the kingdom and corresponds to WLC Daniel 6:1. It belongs with the next MT chapter’s translation batch.

## Numbers source lock — 2026-12-06

Numbers retains the existing editions, immutable upstream revisions, and approved pilot license terms (no new source provider). WLC `wlc/Num.xml`, Git blob `15339e5a99c7900cf37810f8d6d7f18c59ad0aa0`, SHA-256 `02e4febfcc027d10b3e35e4f091eae67a40d26f37b6254faac6b4af053fe4896`; public-domain WLC text, OSHB CC BY 4.0 annotations with upstream attribution. First1KGreek Swete `data/tlg0527/tlg004/tlg0527.tlg004.1st1K-grc1.xml`, Git blob `6975f90aa51609e5c6870c6af1ddfff86dd45a50`, SHA-256 `78aa544fa5bdc31723404848adc637a795d2826a8941a2350137d21e2ef099b7`; its TEI identifies Swete (1901) and University of Leipzig CC BY-SA 4.0. Preserve native references and source wording. Raw digital inventory: 36 chapters in each, 1,289 MT and 1,285 Greek verse elements, before any required paragraph subdivision. Verify exact correspondence against the pinned digital inventories at book completion.

## Deuteronomy source lock — 2026-12-07

Deuteronomy retains the same WLC and Swete editions and immutable repository revisions. WLC `wlc/Deut.xml`, Git blob `6966deedd88043fbef5a124d50e346711f652efa`, SHA-256 `04f8087442a1e67a631cd70f2ac4e42fe0a780ae132edb165a3a29f3f290358f`; WLC text public domain and OSHB annotations CC BY 4.0 (see the pinned OSHB license). First1KGreek Swete `data/tlg0527/tlg005/tlg0527.tlg005.1st1K-grc1.xml`, Git blob `cb07482202593712833e683ab6bee8c8a1a98b2a`, SHA-256 `dc146a0f8906279494134040ae3727360cefcfedeeb931aeaec91cec03eb72fa`; TEI identifies Swete (1901) and the University of Leipzig CC BY-SA 4.0. Raw XML has 34 chapters in each tradition, with 959 MT and 948 Greek verse elements before any native paragraph subdivisions. Preserve the editions' independent references. The documented OSHB editorial notes about BHQ accents, punctuation and variant decisions are not additional running Hebrew words; exact lexical readings stay unchanged.


## Joshua source lock — 2026-12-07

The same approved WLC and Swete edition families and immutable upstream revisions continue. WLC `wlc/Josh.xml`, Git blob `8530c301a0211e8c7cb19ee868ca07bdac3aa2ab`, SHA-256 `a066200ab2269c0a86a2e9ba119a3d0fce8c5f7ecc44bb53ec134b83dffc6006`: public-domain WLC text and OSHB annotations CC BY 4.0. First1KGreek Swete `data/tlg0527/tlg006/tlg0527.tlg006.1st1K-grc1.xml`, Git blob `fcbabb9ce8408203d518316866d41bd9069d5a67`, SHA-256 `2d74abf95ff9250dbdd00eba4b948c218bf68fd9a63e587a07747040025b9476`: Swete 1901, University of Leipzig, CC BY-SA 4.0. The TEI identifies “Josue (Cod. Vaticanus + Cod. Alexandrinus)” and has one running edition. We do not merge witnesses independently or import other readings; preserve the one pinned running edition and distinguish textual apparatus from it. Both pins have 24 chapters: 658 WLC verse elements and 661 Swete verse elements before any paragraph subdivisions. Preserve native lettered references and verify exact scope and mapping at book completion.

## Judges source lock — 2026-12-07

Judges uses the same approved WLC and Swete edition families and the same immutable upstream revisions. WLC `wlc/Judg.xml` at OSHB `db6c5c9b46b8f39346f10915ddb1a70dcd429901`, Git blob `51062fc90a87e1cc2abedc78d8ec299cd154bbdf`, SHA-256 `3b3a909f04041dbd52dc6b7293a96ce75d94db8a90fdeda878943db7b8fac57f`: public-domain text and CC BY 4.0 annotations. The [First1KGreek Judges TEI](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg008/tlg0527.tlg008.1st1K-grc1.xml) identifies Swete (1901), specifically **Codex Alexandrinus**, and CC BY-SA 4.0. Git blob `763abe530e12c707dbe506c5b2968c94400ed5c6`; SHA-256 `3d9f8fb6efc66edda5014fa189271fab7fbde403b73f5aa6461958f77579ac24`. This is one published running Greek witness, not a blend with Vaticanus or an alternate Judges edition. Both files contain 21 chapters and 618 verse elements before any paragraph subdivisions. The lock carries the provider attribution.

At Judges 13:14, the pinned OSHB word `07Jv1` supplies Strong’s 6680 for the verb in צִוִּיתִ֖י/הָ, but no lemma number for the separately tagged `Pp3fs` object suffix. The importer recognizes only this exact book, reference, ID, base lemma and suffix tag as unnumbered, and retains two source components. The word, its order, the pin and its attribution are unchanged.

At Swete Judges 18:8 the exact apparatus tail following the footnote `Α`, before page 525, is excluded from running words by its SHA-256 fingerprint. The surrounding `Tt` and `ὑμεῖς κάθησθε` and native verse number are unchanged. At WLC Judges 18:30, word `07EnX` retains its marked suspended nun in Manasseh; its exact adjacent typography note is not repeated as text. Neither pinned file was edited.

## Ruth source lock — 2026-12-07

Ruth uses WLC `wlc/Ruth.xml` at the existing immutable OSHB revision `db6c5c9b46b8f39346f10915ddb1a70dcd429901` (Git blob `1f4a59a804900a13ace95054f60f854f15a53bb1`, SHA-256 `fb6a2660383c7176941cb87b2be182ef634b66d49d057635869f4d9cb1f0a11e`): public-domain text and CC BY 4.0 annotations. The [First1KGreek Ruth TEI](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg010/tlg0527.tlg010.1st1K-grc1.xml) identifies Swete, volume I (Cambridge, 1901), and CC BY-SA 4.0 (blob `7c6130fec1b1c1c1009b0a0bc888e82c0d235670`, SHA-256 `c69973e18bf87ba98e7fdef8ea0456a0d478b99b0291033da726f8acb648a484`). Both editions number 22, 23, 18 and 22 verses by chapter; each Greek verse has one paragraph. The lock credits the providers. The importer excludes exact WLC editorial notes about BHQ, including the vowel note at Ruth 3:4, without changing any running words.

## 1 Samuel source lock — 2026-12-07

The WLC source is `wlc/1Sam.xml` from the existing immutable OSHB revision `db6c5c9b46b8f39346f10915ddb1a70dcd429901` (Git blob `a098d99be40bc22a77a2abe646410b6f717fc788`, SHA-256 `960432732c22286b82d80b6b25af8d10dc5f2e82a4e5e48b2e3a1b1eea17f3cb`); its text is public domain and its annotations CC BY 4.0. The [First1KGreek 1 Kingdoms TEI](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg011/tlg0527.tlg011.1st1K-grc1.xml) is Swete volume I (Cambridge, 1901), CC BY-SA 4.0 (blob `9325eeb4f57f620a708b99a7b0e18cffdb7b5da7`, SHA-256 `445a1d88e416260803f1a6f8e52df1110aa991456238f283ac7cc6af6d769089`). Keep native Greek numbering and differences rather than reading another witness into Swete. The second paragraph of Greek 1:28 contains only II, preserved as a source marker without lexical or English layers. Greek 1:21 retains the fused surface Σηλὼμτὴν with independently linked source components.

The duplicated chapter numeral II at the start of Swete 1 Kingdoms 2:1 is retained as a source heading, never an English word. Its distinct counterpart in native 1:28 paragraph 2 remains preserved there.

Swete 1 Kingdoms 5:8 retains the printed B marker outside the lexical layers. The VI at the close of 5:12 and repeated at 6:1 is the chapter heading, not a counted or translated word. The pinned Greek stops after the article in 5:12 and begins 6:1 with “months”; neither missing expression is reconstructed from the apparatus.

Swete 1 Kingdoms 6:21 and 7:1 retain the repeated printed chapter heading VII as nonlexical. Greek 6:21 ends with the fragment ἀνα- before the marker; the missing end of the request is not taken from the other edition.

The corrupt printed book title and VIII at the page break inside Swete 8:2, the printed Β at 8:3, and the duplicated IX at 8:21/9:1 remain in the source layer only. Swete 8:21 includes the Keis genealogy opening; 9:1 begins inside it. The native record boundaries and all running words remain intact.

Swete 9:27 contains the start of the oil anointing after Samuel’s address; 10:1 continues it with the phrase “upon his head.” The printed X at the close of 9:27 and on 10:1 is not a lexical word. No running verse content is moved from its pinned native reference.

In Swete 1 Kingdoms 11:11, the apparatus spilled into the Greek paragraph between the printed XI and page 566 is excluded by one exact hash of the affected paragraph suffix and four matching milestone tails. The printed XI remains a nonlexical source marker. The preceding Greek dispersal phrase and the words after the marginal B, including the fragment σαν, retain their native verse and are not reconstructed from the apparatus.

Swete 13:1 is explicitly empty and remains a native record with no derived words. The Greek 13:21 record includes 13:22–23 material and a closing line repeated in 14:1. The split Greek components in native 13:10–11 preserve the exact fused original spellings and separate independently addressable meanings.

Swete 1 Kingdoms 16:5 retains the standalone printed B as a nonlexical source marker. The three pieces of the verb in 16:10 retain their pinned surfaces and point to the same English action. The incomplete readings in 16:1 and 16:19 and Τυρίου in 16:14–15 are noted without replacing the pinned Greek.

Swete 1 Kingdoms 17 has 33 native Greek verses: 1–11, 32–49, and 51–54. The absent 12–31, 50, and 55–58 remain unmatched, not filled from another witness. Swete 17:7 retains the fused καὶἡ with distinct linked/omitted components; its broken forehead expression at 17:49 is read from two pinned source pieces. Unfinished clauses and unidentified fragments remain documented in the verse notes.

Swete 1 Kingdoms 18:1 is an empty native verse element and remains a source record without running words. The pinned Greek omits 18:2–5, 10–11, 17–19, and 30. Swete 18:28 ends with the fear clause corresponding to the start of Hebrew 18:29. Greek 18:25 retains the fused εκδικῆτοῦ with distinct source components.

Swete 1 Kingdoms 19:24 paragraph 2 preserves the standalone XX as a printed chapter heading without lexical layers. Both native paragraphs remain separate records. Greek 19:10's missing noun after the article and Greek 19:17's incomplete clause are not filled from WLC.

Swete 1 Kingdoms 20:1 retains the attached printed chapter number XX as nonlexical before the name Ioanthan. Swete 20:25 retains the fused ἐπὶτὴν with distinct components. Native Swete 20:43 has no same-number MT record and is kept as a closing correspondence continuation to represent the native boundary; its wording corresponds to the opening narrative of MT 21:1, not an extra verse in chapter 21.

Swete 1 Kingdoms 22:23 retains the standalone XXIII as nonlexical at the end of its native verse. The opening of the Keilah report appears immediately before that heading and continues in Greek 23:1; the separate source references are not renumbered. The broken wording in Greek 22:8, 22:18 and 22:20 remains documented but is not filled from Hebrew.

Swete 1 Kingdoms 23:1 retains the attached XXIII as a nonlexical marker before ἐν. The missing reporting verb in 23:2, the incomplete syntax or damaged surfaces in 23:6, 23:15–16 and 23:24–25, and the two actions at the threshing floors remain visible or noted without substituting Hebrew. Native Greek 23:12 contains only the confinement answer; Greek 23:18 begins with the close of the speech corresponding to Hebrew 23:17.

Swete 1 Kingdoms 24:2 retains the printed B as a nonlexical marker. The source keeps mixed-script place-name spellings, the incomplete cave description at 24:4 and the missing addressee and noun at 24:5, and the two adjacent Greek killing infinitives at 24:11. Greek 24:14 introduces a saying but contains no proverb about wickedness.

Swete 1 Kingdoms 25:28 retains the standalone V as a nonlexical marker; the distinct Greek fragment ια remains in the running source without a guessed English noun. Incomplete forms at 25:29, 25:34 and 25:40 are noted. The one native Swete 25:43 includes the material of WLC 25:44. WLC 25:3 retains the three components of the written form; the direct layer uses the pinned Calebite reading, while the literal layer preserves what the written components say.

Swete 1 Kingdoms 26 retains the broken wording at 26:5, 26:10, 26:12 and 26:23 without borrowing from WLC. Both petitions and the doubled preposition in 26:24 remain separately addressable. The positive guarding phrase at 26:16 and the night raven at 26:20 are the readings of the pinned Greek.

Swete 1 Kingdoms 27:8 retains a fragment between repeated prepositions before Gelampsour, with no supplied third people group. The garment form in 27:9 is shortened and notes explain its contextual reading. Greek 27:11 retains the first-person verb, distinct from the Hebrew third-person description.

WLC 1 Samuel 28:8 retains written קסומי and its linked Qere קָסֳמִי; an exact OSHB Yathir note is editorial and does not contribute verse words. Swete 28 preserves incomplete forms in 28:3–4, 28:8, 28:10–11, 28:15, 28:19–20 and 28:23. Both damaged pieces of the word for dreams at 28:6 link to that single English word, and the Hebrew Urim and Greek clear signs stay distinct.

Swete 1 Kingdoms 29:4 retains an incomplete possessive phrase and 29:8 an isolated ἑ before enemies. The Greek ending of 29:6 is positive, with no equivalent of the Hebrew negative. The descriptions in Greek 29:9–10 retain gaps and are not completed from WLC.

Swete 1 Kingdoms 30:1 names Keeila for the arrival and Sekelak for the burning. Greek 30:5 retains its incomplete capture form; the paired pieces in 30:6 and 30:10 link to stoning and four hundred respectively. Greek 30:21 reads Beana rather than Bosor and reverses who asks about peace. The longer and differently named closing list is allowed to stand without substitution.

In Swete 1 Kingdoms 31:8, the pinned surface ἐπαύριον,ἔρχονται has separately linked components. Greek 31:9 keeps the two printed pieces of the dispatch verb. The incomplete expressions in 31:3, 31:10–12 are not filled from Hebrew. Swete 31:13 includes the opening transition also present at 2 Kingdoms 1:1, retained here at its pinned native reference.

## 2 Samuel source lock — 2026-12-07

The [Open Scriptures Hebrew Bible WLC 2 Samuel](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/2Sam.xml) uses the same immutable revision and attribution as 1 Samuel (Git blob `ae33a1ca6871cbf2ce849b5bebb8056c26e3b495`, SHA-256 `e7793e141ed94eadbd2dfb23936abbb4062e81a7dcd41114a6e36644f50b8333`), with public-domain text and CC BY 4.0 annotations. The [First1KGreek 2 Kingdoms TEI](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg012/tlg0527.tlg012.1st1K-grc1.xml) gives Swete volume I (Cambridge, 1901), CC BY-SA 4.0 (Git blob `2e4d121014e4b3a1a119c3930aabd0d04d5d0a6b`, SHA-256 `bfd1967042513a024858d5a15af9da9e783d8585f43cfda479c881ebd04662f1`). Both have 24 native chapters and 695 verse elements; Greek has two multi-paragraph verses, whose source boundaries are retained. The first Greek record repeats part of the transition at the end of native 1 Kingdoms 31:13; its own abbreviated ending and printed Β marker remain distinct. Preserve both native records.

The printed Β. inside Swete 2 Kingdoms 1:1 is nonlexical. The running place name there is truncated at Σεκ. The two fused Greek surfaces in 1:19 and 1:23 retain separate occurrence components; uncertain wording and the repetitions in 1:16, 1:21 and 1:24 are not replaced with the Hebrew.

Swete 2 Kingdoms 2:4 has two native paragraphs, both retained in the single correspondence span against Hebrew 2:4. The two fused surfaces in native 2:7 and 2:14 preserve separate components. Greek 2:22–23 divides the speech differently and contains gaps. Greek 2:32 includes the first part of the next sentence and retains the printed III as nonlexical, without moving any running words to 3:1.

Swete 2 Kingdoms 3:1 continues the sentence begun in native 2:32, with its attached III excluded from lexical layers. The standalone IV in 3:39 is likewise nonlexical. Joined source surfaces in 3:32–33 retain separate occurrence components. The named Greek speaker in 3:7 and the incomplete Greek constructions in 3:14 and 3:18 are not replaced with Hebrew readings.

Swete 2 Kingdoms 4:1 retains the printed IV as an attached nonlexical heading. The Greek gives Memphibosthe where the Hebrew calls him Saul’s son or Ish Bosheth, and retains the incomplete expressions at 4:4, 4:5, 4:7, 4:9 and 4:11. The doorkeeper’s account at 4:6 is distinct from the Hebrew, and the spring in 4:12 is not harmonized to the Hebrew pool.

WLC 2 Samuel 5:2, 5:8 and 5:24 preserve written forms and the linked OSHB Qere readings. Swete 2 Kingdoms 5 retains the isolated form after forty at 5:4, the separate fragments for craftsmen at 5:11, the incomplete clauses at 5:12–14, 5:17 and 5:23, and the extra names in 5:16. The Greek gives a dagger at 5:8, the grove of the weeping place at 5:24, and Gabaon and Gazera at 5:25; the Hebrew shaft, baca trees, Geba and Gezer remain distinct.

Swete 2 Kingdoms 6 retains the incomplete expressions in 6:2, 6:4–6, 6:10, 6:14–15, 6:17 and 6:19–20, including the article without an ark noun at 6:15. Swete 6:9 actually has Τυρίου, of Tyre. The Greek assembly count, dancing groups, garment, foods and wording of the exchange with Melchol remain distinct from WLC.

Swete 2 Kingdoms 7 retains the broken expressions in 7:10–12, 7:16 and 7:25, the distinct direction of the house-building claim at 7:11, and its shorter native 7:26. At 7:27 the two pieces of Almighty remain tied to one English term. The two joined surfaces at 7:28 retain identifiable occurrence components without changing the pinned source.

Swete 2 Kingdoms 8 has the second two-cord measure at 8:2, the explicit Euphrates at 8:3, the different chariot and horsemen totals, the added notices at 8:7–8, and Idoumaia and Gebelem rather than Aram and the Valley of Salt at 8:13. The printed parts of verbs in 8:2–3 and 8:5 are linked by occurrence, and ὀκτὼκαὶ at 8:13 has two components. Swete 8:18 distinguishes court chiefs from the Hebrew priests.

Swete 2 Kingdoms 9:1–2 retains separate lexical components within the joined surfaces μετ’αὐτοῦ and Σειβά;καὶ. The Greek names Amaer and Ameiel separately at 9:4–5, preserves the malformed repetition in 9:7, repeats the start of Seiba’s answer at 9:11, and ends its 9:12 with an article and no name. Greek 9:11 has the table of Daueid, distinct from WLC’s my table.

WLC 2 Samuel 10:9 preserves the written בישראל and the linked Qere ישראל. Swete 2 Kingdoms 10 retains the two joined forms at 10:3 and the other joined surfaces at 10:2, 10:4 and 10:13 with distinct occurrence components. Its repeated or incomplete clauses at 10:3, 10:6, 10:9 and 10:11 and its changes of person and number at 10:11, 10:14 and 10:17 are not harmonized to Hebrew. The Greek names Amalek where WLC names Maacah.

WLC 2 Samuel 11:1 preserves the marked spelling הַמַּלְאֿכִ֗ים. Direct English uses the annotated kings reading, while Literal keeps the written-form sense. The linked written and oral readings at WLC 11:24 are separately exported. Swete 2 Kingdoms 11 retains the different genealogy and long repeated speech at 11:21–22, the separate components of the joined words at 11:1, 11:22–23, and the first part of the following sentence before the standalone nonlexical XII at native 11:27.

Swete 2 Kingdoms 12:1 continues native 11:27 after the attached, nonlexical XII; its fourfold Hebrew versus sevenfold Greek contrast remains at 12:6. The Greek pardon verb at 12:13 uses two printed pieces; at 12:29 the extra μησεν is a fragment, not a second action. WLC 12:9, 12:20, 12:22, 12:24 and 12:31 export the distinct written and oral forms. Swete 12:30 names Melchol, and 12:31 has one group of iron instruments where WLC has two.

Swete 2 Kingdoms 13 retains the incomplete and repeated phrases at 13:1 and 13:15–16, the split sister at 13:2, wrist-length garment at 13:18–19, added material at 13:21, 13:27 and 13:34, and the joined conditional element at 13:28. WLC 13:8, 13:34 and 13:37 preserve written forms with separately exported Qere. Greek 13:39 explicitly says ceased; the difficult Hebrew verb is annotated independently.

WLC 2 Samuel 14:7, 14:11, 14:22 and 14:30 export the distinct written and oral forms. Swete 2 Kingdoms 14:14 has no negative in its final life and exile clauses, 14:17 reads sacrifices, and 14:27 preserves the incomplete wife clause and the name Abiathar. The native Greek has two days at 14:28 and adds the servants’ report at 14:30; the Hebrew written first person at 14:30 is not changed to the oral imperative.

WLC 2 Samuel 15:8, 15:20 and 15:28 separately export written and oral forms. Swete 2 Kingdoms 15 retains the joined surfaces at 15:8 and 15:30 and the two printed pieces of the verb in 15:5 and 15:8. Native 15:18 retains the longer procession and repeated troop descriptions, 15:20 retains its separate repetitions and explicit blessing, and 15:24 adds Baithar. The final conjunction at 15:37 stays at that reference before the nonlexical standalone XVI.

WLC 2 Samuel 16:2, 16:8, 16:10, 16:12 and 16:18 export the distinct written and oral forms. At 16:18 the Hebrew Direct renders the oral reading and the Literal retains the written negative. Swete 2 Kingdoms prints XVI attached at 16:1 and standalone XVII at 16:23; both are nonlexical. Swete has dates at 16:1–2, humiliation at 16:12, one acclamation at 16:16, and the first days at 16:23. The joined forms at 16:18 and 16:22 retain their separate components; the isolated lambda after house at 16:21 has no English equivalent.

WLC 2 Samuel 17:12 exports the written form and its linked oral reading separately. Swete 2 Kingdoms has an attached nonlexical XVII at 17:1 and initial nonlexical beta at 17:25. The broken proposal at 17:2, bride at 17:3, sow at 17:8, water expressions and the wording of 17:25 and 17:28–29 are preserved independently. The joined forms and the printed verb fragments do not transfer words across native boundaries.

WLC 2 Samuel 18:3, 18:8, 18:12, 18:13, 18:17, 18:18 and 18:20 export their written and oral readings. Swete 2 Kingdoms 18:6, 18:9, 18:14, 18:17–18 and 18:26 preserve the distinct locations, tree, actions, memorial wording and gate description. The printed verb fragments at 18:18 and 18:22 and the stray nu at 18:31 retain their individual occurrences. Swete 18:33 corresponds to WLC 19:1, not 18:32; the lament is paired at the next Hebrew chapter boundary under both native references.

WLC 2 Samuel 19:7, 19:19, 19:32 and 19:41 export their distinct written and oral readings; 19:20 retains the dotted departure verb. Swete 18:33 is paired with WLC 19:1. Its native 19:42 contains both WLC 19:43–44 exchanges and preserves attached ;43 and final XX as nonlexical marks. Swete's distinct notices, ferry language, grandson and nail-care readings, Barzillai narrative, and firstborn claim are not harmonized to the Hebrew.

WLC 2 Samuel 20:5, 20:8, 20:14, 20:23 and 20:25 export the distinct written and oral readings. Swete XX at 20:1 is nonlexical, and Ἰεσσαί.ἀνὴρ retains separate lexical components. The duplicated order at 20:4, joined sense of the two arrival fragments at 20:15, the longer proverb at 20:18, singular and repeated action at 20:22 and divergent official names at 20:23–26 remain distinct from WLC.

WLC 2 Samuel 21:4, 21:6, 21:9, 21:12, 21:16, 21:20 and 21:21 export their written and oral readings. At 21:12 one source note covers two adjacent written words and two oral words; all four upstream word IDs remain distinct in the export. Swete retains its distinct blame phrase at 21:1, Gabaon at 21:6, its additional report at 21:11, the different burial list and location at 21:14, and the independent names and locations at 21:18–21.

WLC 2 Samuel 22:8, 22:15, 22:23, 22:33, 22:34 and 22:51 separately export the written and oral readings. Swete retains its own death images, smoke in anger, the repeated Most High formula at 22:15, creator at 22:32, obedience at 22:36 and its distinct grammatical person and tense. Neither song is revised to match Psalm 18.

Swete 2 Kingdoms 23:5 has two native paragraphs. Its XML appends 23:30a and 23:31a after 23:39; there is no base 23:30. The lettered records are retained under their native numbers and paired with corresponding WLC roster lines. Swete also preserves the joined preposition and pronoun at 23:9, the repeated descent and Kadon at 23:13, the added roster heading at 23:23, and its own roster spellings. WLC 23:8, 23:9, 23:13, 23:18, 23:20, 23:21, 23:35 and 23:37 separately export the written and oral forms.

WLC 2 Samuel 24:14, 24:16, 24:18 and 24:22 separately export written and oral forms, including the two different written spellings of the floor owner's name. Swete 2 Kingdoms 24 has its own place list, three years at 24:13, a longer plague narrative at 24:15, and a note about Solomon enlarging the altar at 24:25. Its native last record is not extended into 3 Kingdoms.

## 1 Kings source lock — 2026-12-07

The [Open Scriptures Hebrew Bible WLC 1 Kings](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/1Kgs.xml) uses the same pinned revision, public-domain Hebrew text and CC BY 4.0 annotations (Git blob `f28c90fa0604154a92629d578da88c1cddae0263`, SHA-256 `832ba10f605dce34c4888ee0a795d91edc2b293391d6ae9c36c36c6350761a3e`). The [First1KGreek 3 Kingdoms TEI](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg013/tlg0527.tlg013.1st1K-grc1.xml) identifies H. B. Swete, volume I (Cambridge, 1901), and a CC BY-SA 4.0 licence (Git blob `07d1dfc82e329ba7ba2bb2e7d693f1406cdf471a`, SHA-256 `3bd50974a1da62204f3bc617b546511b538634dceeabaf58122f053eabcde1b7`). These inputs have 22 native chapters each: 817 WLC verse elements and 830 Greek verse elements. The Greek has two multi-paragraph records (2:46j and 4:30); chapter numbers, lettered records and paragraph boundaries are kept as native identifiers.

## 2 Kings source lock

The [Open Scriptures Hebrew Bible WLC 2 Kings](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/2Kgs.xml) retains the same source revision, public-domain text and CC BY 4.0 annotations (Git blob `2a7134748a7292c858c4ee913f6d5bfeb59d33fd`, SHA-256 `056db5393beaef0a1159d9bcaac7dfd865df9bab2eb240ea90e9fa3f0c0e7449`). The [First1KGreek 4 Kingdoms TEI](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg014/tlg0527.tlg014.1st1K-grc1.xml) uses H. B. Swete, Cambridge 1901, volume I, under CC BY-SA 4.0 (Git blob `92e8b4c23393432c260634892d0ae8194ad514ee`, SHA-256 `3eec1a02a061f9a6d9ec4311d355ef40866b5d710caf2d10152267babd53a3d5`). Both have 25 native chapters; the pinned files contain 719 MT and 721 Greek numbered or lettered verse elements. The Moab sentence recurs from native Greek 1 Kings 22:54 at native Greek 2 Kings 1:1; do not deduplicate these positions. Greek 1:18a–d are separate records with parallels later in the book. Preserve native labels and verse boundaries.

## 1 Chronicles source lock

The [Open Scriptures Hebrew Bible WLC 1 Chronicles](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/1Chr.xml) retains the same source revision, public-domain text and CC BY 4.0 annotations (Git blob `614ceb107774d9ed4010d3ecf33e46d189768a83`, SHA-256 `8b59992b6607c6ca0fc423813be8cc244f011c1da32bc8485c0c0f581a897ed4`). The [First1KGreek 1 Paralipomenon TEI](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg015/tlg0527.tlg015.1st1K-grc1.xml) uses H. B. Swete, Cambridge 1896, volume II, under CC BY-SA 4.0 (Git blob `2884f8fa48919aea2c58d666ece2f85750036b2d`, SHA-256 `0ddcd6201d3b3745611cf589801c528772c37e57580c5b8cf0ece26184d425a5`). Both have 29 native chapters; the pinned files contain 943 Hebrew and 922 Greek verse elements. Retain the independent native numbering and chapter boundaries, including nonconsecutive Greek identifiers and correspondences across sections.

## 2 Chronicles source lock

The [Open Scriptures Hebrew Bible WLC 2 Chronicles](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/2Chr.xml) uses the same pinned revision, public-domain text and CC BY 4.0 annotations (Git blob `52ff350ffcffaaa35ab22940d8f1f0d996746345`, SHA-256 `507294e8ca0fcf31ec25fe62fa24a7f2581f53116519bf08cfe96ff85e9c99fb`). The [First1KGreek 2 Paralipomenon TEI](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg016/tlg0527.tlg016.1st1K-grc1.xml) uses H. B. Swete, Cambridge 1896, volume II, under CC BY-SA 4.0 (Git blob `7407faffb495e15516c4a82c86cb58ee09e8008b`, SHA-256 `5513988b3e57eb0a889692b785092b683ad81564bbcbfd16e7723fd007c7481b`). Both have 36 native chapters; pinned files have 822 Hebrew and 827 Greek verse elements. Keep independent native numbering, including correspondences across chapter boundaries.

## Ezra source lock

The [Open Scriptures Hebrew Bible WLC Ezra](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Ezra.xml) retains the same revision, public-domain Hebrew and Aramaic text and CC BY 4.0 annotations (Git blob `86c6763390817450141661d48ef3c177dcb97ee8`, SHA-256 `fb28ff697d0ee17eba5b4db47fb7261ee1870cea0d5701bfc77c9e28d4138129`). The [First1KGreek Esdras B TEI](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg018/tlg0527.tlg018.1st1K-grc1.xml) uses H. B. Swete, Cambridge 1896, volume II, under CC BY-SA 4.0 (Git blob `4612e86331f880aeece4d0e1a49424f8e4a59c75`, SHA-256 `c2854296300a227c0c09cb39ea0743b933df0fd0ea1d1fb6d566c107ccf31250`). WLC Ezra contains 280 native verse elements; Ezra corresponds to Esdras B native chapters 1–10, containing 273 numbered Greek elements. Native Esdras B chapters 11–23 correspond to Nehemiah and are outside Ezra's inventory. Esdras A is a separate witness and is not substituted for Esdras B. Preserve Hebrew/Aramaic language changes, independent native Greek numbers and printed boundaries.

## Nehemiah source lock

[WLC Nehemiah](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Neh.xml) uses the same immutable Open Scriptures Hebrew Bible revision as Ezra: public-domain Hebrew with CC BY 4.0 annotations (Git blob `24319052ec0326b6ddaedb42f8607c2c21eb5b16`, SHA-256 `be082e95c206469122455b9849d4dd08da50c817732d8198c1beece90402801a`). The [Swete Esdras B TEI](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg018/tlg0527.tlg018.1st1K-grc1.xml) is exactly the Ezra-pinned First1KGreek file, H. B. Swete (1896), volume II, CC BY-SA 4.0 (Git blob `4612e86331f880aeece4d0e1a49424f8e4a59c75`, SHA-256 `c2854296300a227c0c09cb39ea0743b933df0fd0ea1d1fb6d566c107ccf31250`). Nehemiah's 13 MT chapters correspond to Esdras B native chapters 11–23. Keep those Greek chapter and verse references and map them to MT without renumbering. The pinned inputs have 405 Hebrew and 376 numbered Greek records in these ranges.

## Esther source lock — 2026-12-09

Esther retains the same approved WLC and Swete editions and immutable source revisions. [OSHB WLC Esther](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Esth.xml), Git blob `a644e4aedc0bcde6f609aff48bb17e3efa5d6fc1`, SHA-256 `f9b5b8adaf504dcac409bb6a27c9328967f47eeb4e920070cd53ef5301299019`: public-domain text and CC BY 4.0 annotations. [First1KGreek Swete Esther](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg019/tlg0527.tlg019.1st1K-grc1.xml), Git blob `c23197953e754f9fe8c01b13f7a4c1e12729731a`, SHA-256 `82f2b01ea74646fa0f6d3d80a7470a1edf8095a11fc1e13a10e2d88678de0cb4`: Swete volume II (Cambridge, 1896), transcription CC BY-SA 4.0. Both original files and all verse identifiers are pinned; no other witness is substituted.

The Protestant reading scope covers 167 WLC native records and the 161 Swete core records: numeric native references in 1–9 and the conclusion at native 10:1a–3a. The Greek additions outside this reading scope remain available in the pinned XML, not imported into the pilot translation. In particular, the expanded audience with the king is Addition D at native 4:1b–16b; the numbered Greek chapter 5 starts at 5:3. WLC 5:1–2 has no independent core Swete record; retain it as Hebrew-only with an explanatory reference to Addition D, not with fabricated Greek. Native 10:1–11 is the final addition, not a substitute for 10:1a–3a. Preserve differences in existing core Greek verse records and document any native gaps.

### Job

Job retains the same approved WLC and Swete editions and immutable repository revisions. [OSHB WLC Job](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Job.xml), Git blob `7145ccffb4bfe624c428acc90ecf3adf58974eab`, SHA-256 `7db3311184122f37a8fd52f3c7c0c4a6d2da7b77ee82f4fdb26bcba9171d297f`: public-domain text and CC BY 4.0 annotations. [First1KGreek Swete Job](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg032/tlg0527.tlg032.1st1K-grc1.xml), Git blob `ac50cb0679acb7093c428c46975288019b2367ae`, SHA-256 `b38bd7b2005362f43e639c79ba7c54056ecb1dcae97fc6b12001f7b985a03da5`: Swete volume II (Cambridge, 1896), transcription CC BY-SA 4.0. The pinned XML contains 1,070 WLC and 1,077 raw Swete verse elements across 42 chapters. The witnesses are independently translated; differences within corresponding verses are not harmonized and unresolved digital spellings remain visible and documented.

Swete Job 42:17a–e retains its native lettered epilogue after the paired death notice. It is visible as witness-only continuation, not an equivalent of additional Hebrew verses and not a source for changing the independently rendered Hebrew text. Printed verse letters do not enter any translated layer.

## Psalms source lock — 2026-12-09

[OSHB WLC Psalms](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Ps.xml), Git blob `5ab5d784cfbc879daac0587ceb350da3690526f6`, SHA-256 `f8ca52eb40aff5bbcc69f5d9a4e6a668d93a5756d616e233986fa6602abec334`. The running WLC text is public domain; OSHB annotations carry CC BY 4.0. [First1KGreek Swete Psalms](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg027/tlg0527.tlg027.1st1K-grc1.xml), Git blob `fd06aac52eb6e2a5b21c89b604b0ff0002bb0b44`, SHA-256 `a028f5bccc6f23ed0b77f9d578cb08b91ca7b6b4f6dda6ed24efe790a8a9987c`. The TEI identifies Swete, volume II (Cambridge, 1896), and CC BY-SA 4.0. These are the established immutable providers, editions and license terms.

The original WLC has 2,527 native verse elements across 150 chapters, including numbered headings. Swete has 2,514 verse elements over 151 independent native chapters; Psalm 151 is a separate supplemental psalm and remains outside the Protestant 150-Psalm reading scope. The selected Greek corpus therefore has 2,507 native verse elements before division into any explicit paragraph units. Five native Swete records (129:4–8) are nested in the XML under 129:3 and are counted separately. Preserve the original headings, numbering, wording and cross-chapter correspondence of the two traditions. The familiar one-number offset is not universal: Greek 9 spans MT 9–10, Greek 113 spans MT 114–115, Greek 114–115 correspond to MT 116, and Greek 146–147 correspond to MT 147.


Some Swete superscriptions occur in a chapter-level poetry block before the first numbered verse, rather than inside a verse. Keep those unnumbered headings separate from all numbered translation and word-link layers. Preserve the exact Greek and its English rendering in study notes or, for an already released verse, in this source ledger. Native Greek Psalm 14 (MT 15) has **Ψαλμὸς τῷ Δαυείδ.** (“A psalm for Dauid.”) before 14:1; it is not absent from the edition and is not part of that numbered verse. Native Greek Psalm 15 (MT 16) has **Στηλογραφία τῷ Δαυείδ.** (“An inscription for Dauid.”) before 15:1, preserved in its study note.

## Proverbs source lock — 2026-12-10

[OSHB WLC Proverbs](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Prov.xml), Git blob `c999b67fd1b44bb9474ee9a2b2d66c2453ffdd90`, SHA-256 `964f99c00239b53b854c4686c99490c8d1ac7664784a30afdfc23781a3abb161`. The WLC text is public domain, and the OSHB annotators license their work CC BY 4.0. [First1KGreek Swete Proverbs](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg029/tlg0527.tlg029.1st1K-grc1.xml), Git blob `96b0baf3510ef10621c31d53be89540e5dd00d14`, SHA-256 `d88896708e735578a1c1a5681f1a703d98e48de4d2877bc5d7fc5304493aa333`. The TEI credits Swete's 1896 volume II and licenses the transcription CC BY-SA 4.0.

The pinned input has 915 WLC verses across 31 Hebrew chapters and 928 Swete verse divisions across 29 independent native Greek chapters. Compare lexical correspondence rather than equating chapter or verse numbers. Preserve lettered verses, material transposed to different native chapters, and genuine one-witness material. For example, the pinned Swete Proverbs 1 skips native 1:16; do not manufacture the missing Greek number or renumber Greek 1:17.

## Ecclesiastes source lock — 2026-12-10

- [Open Scriptures Hebrew Bible, WLC Ecclesiastes](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Eccl.xml). The Hebrew text is public domain and the annotations are CC BY 4.0. Exact checksums are in `sources/pilot-lock.json`.
- Swete's *The Old Testament in Greek*, vol. II, third edition (1907), [OpenLXX diplomatic Ecclesiastes transcription](https://github.com/openlxx/openlxx.org/tree/3cdcb910b1574976428fc24c1914f42267411c47/data/sources/swete/pages/eccl), pinned CC0 1.0. The existing First1KGreek revision contains only catalogue metadata for Ecclesiastes, no Greek text. This book uses the documented 1907 edition; no previous Swete pin changes.
- [The deterministic derivation and leaf checksums](../sources/derived/ecclesiastes/) use the diplomatic files' native verse boundaries, omit nonlexical alternate reference markers, and join three checksum-checked printed line wraps. All 4,518 ordered Greek lexical tokens agree with the publisher's running-text TSV; its normalized verse references are not used. No OpenLXX morphology, English, correspondence data, scans or OCR are included.
- Both inputs contain 222 native verses. Preserve Swete 6:1–11 and 7:1–30, including Swete 7:1 within the last Hebrew 6 correspondence and the start of the counsel of Hebrew 8:1 at the end of Swete 7:30. Retain independent native chapter divisions; there is no Swete verse 6:12.

## Song of Songs source lock

[OSHB WLC Song of Songs](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Song.xml), Git blob `1feee17dd05ab7e51e5f6b684d092ef70e9aa0bc`: the Hebrew text is public domain and the annotations are CC BY 4.0. [First1KGreek Swete Song of Songs](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg031/tlg0527.tlg031.1st1K-grc1.xml), Git blob `bb028e88e09f49f7b7666e8f0bbce352e6e6069f`: 1896 volume II and a CC BY-SA 4.0 transcription. Exact SHA-256 pins are in the lock.

Each edition has eight native chapters. WLC has 117 verse records and the Swete TEI has 116 numbered wrappers. Swete 4:7 retains the inline mark 8 and the speech of Hebrew 4:8 without making a second copy. The opening invitation in Greek 5:1 parallels the close of Hebrew 4:16; keep it at its native location and cross-reference it. Greek 5:17 corresponds to Hebrew 6:1. The unwrapped line on page 516 continues Greek 6:12. MT 7:1–2 spans Greek 6:12 and 7:1, including the internal printed label (2) in 7:1. Nonlexical print markers do not become translation words.

## Isaiah source lock

[OSHB WLC Isaiah](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Isa.xml), Git blob `b64ca328892a998d0540b5a6bf89ac6a19b574b0`: public-domain Hebrew with CC BY 4.0 annotations. [First1KGreek Swete Isaiah](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg048/tlg0527.tlg048.1st1K-grc1.xml), Git blob `26f2aa30ab0d48889b8aaf5a6dcd15b0617d6d27`: 1905 volume III, CC BY-SA 4.0 transcription. SHA-256 pins are locked in the manifest.

The TEI has 66 chapters, but wrapper counting alone is not a native textual inventory. The words following the printed 10 inside native Greek 9:9 and the opening running-text wrapper labeled head at Greek chapter 32 require checked extraction and correspondence when those passages are reached. Do not assign new native verse numbers merely from Hebrew or omit running words at such boundaries.

- Isaiah 2:1 retains the nested Greek line “and concerning Jerusalem” in its native verse; 2:3 joins the printed split within ἔθνη by an exact guard. Native Greek chapter 2 ends at 2:21. Hebrew 2:22 is an explicit unmatched row, not a numbered Greek supplement.

- Isaiah 3:18 joins the exact pinned division μηνίσ κους as μηνίσκους. Unusual intact spellings, including Greek 3:12 and 3:17, are not replaced; their tentative interpretations are in the verse notes. WLC Isaiah 3:16 preserves both the written and oral readings.

- Isaiah 5 joins the exact divided forms ἔστ ιι (as ἔστιι) and σί plus a line break plus κερα; 5:25 joins the two sides of ἐπά. followed by ταξεν, treating its internal period as a non-running division mark. Other unusual intact spellings remain unchanged. The § Ζ at 5:2 is tagged marginal and stays out of running text. Hebrew 5:29 exports its written and oral forms.

- In Swete Isaiah 6:10 an editorial slash is retained as punctuation directly before the second word for “ears,” not as part of its lexical occurrence. Other unusual intact spellings are kept and discussed in the notes.

- Swete Isaiah 8:7 joins the exact divided noun τεῖ. plus the line break and χος; the internal mark is treated as a non-running division mark. Native Greek 8:22 and 9:1 are kept intact and jointly correspond to Hebrew 8:22–23. Greek 9:1 is not repeated in the next chapter’s correspondence.

- Swete Isaiah 9:9 includes a printed 10 before the bricks stanza. It stays at its native location as a nonlexical marker; the pinned file has no standalone 9:10 wrapper. Apparatus readings in 9:6 are not running text. WLC 9:5–6 exclude two exact editorial annotations without changing their running words; 9:2 and 9:6 export paired readings.

- Isaiah 10:12 splits the two jammed Greek preposition/article pairs under an exact guard, and 10:13 joins the exact split reporting verb εἶπ εν. This changes neither lexical letters nor native numbering. WLC 10:6, 10:13 and 10:32 export their written/oral readings.

Swete Isaiah 11:16 retains the pinned leading printed `¹6` outside lexical tokenization; the version does not create a new verse or alignment target.

Swete Isaiah 13:1 and 13:19 retain the pinned printed labels `¹` and `20` outside lexical tokenization. The visible mixed-script negative in 13:19 is left unchanged.

Swete Isaiah 15:2 joins the exact digital split `Μωαβ.` + `είτιδος` as one lexical occurrence `Μωαβείτιδος`, preserving the pinned letters.

Swete Isaiah 16:9–11 and 16:14 retain the pinned lexical letters with exact joins for split forms and one split of the two joined words `καὶτὰ`. The unusual resulting form `ὀλγοστὸς` is left unchanged.

Swete Isaiah has an unnumbered heading before native 15:1, **Τὸ ῥῆμα τὸ κατὰ τῆς Μωαβείτιδος.** (“The word against Moab.”). The inspection note about omitting a heading in Greek 15:1 refers to the numbered text only. Its unnumbered heading is preserved here without adding a verse or altering existing records. Similarly Swete’s **Τὸ ῥῆμα τὸ κατὰ Δαμασκοῦ.** (“The word against Damascus.”) is preserved outside numbered links in the study note to Isaiah 17:1. Swete Isaiah 17:9 joins the precisely split `κατέ.` + newline + `λιπον` without replacing the lexical letters.

Swete Isaiah 18:7 separates the exact pinned lexical join `λαοῦτεθλιμμένου` without changing either word’s letters.

Swete Isaiah 19:6, 19:17–18 and 19:20 use narrowly guarded lexical joins or splits. The chapter-level unnumbered **Ὅρασις Αἰγύπτου.** (“A vision of Egypt.”) stays outside verse text and alignments and is recorded in a study note.

Swete Isaiah 20:3–4 removes the two exact digital spaces inside `Αἰθίοψιν` and `νεανίοους`; both outputs retain the pinned lexical letters, including the unusual spellings.

Swete Isaiah 21 has an unnumbered wilderness heading preserved in a study note; native 21:10 paragraph 2 is itself the Idumea title, retained as an independent source paragraph paired with 21:11. Precisely scoped guards join the split form in 21:3 and separate the joined noun and its genitive in 21:7.

Swete Isaiah 22:22 joins the exact split `ἀνοί` + newline + `γων`. Swete 22:23 retains internal printed `24` and `²⁵` as nonlexical, corresponding to three numbered WLC verses. The unnumbered Greek heading **Τὸ ῥῆμα τῆς φάραγγος Σειών.** is recorded in the study note.

Swete Isaiah 23 preserves the unnumbered **Τὸ ῥῆμα Τύρου.** in the first study note. Exactly scoped joins cover split Greek forms in 23:2 and 23:9. The pinned spelling `Γύρου` in 23:16 remains unchanged.

Swete Isaiah 24 applies two exact lexical boundary guards: `πάνταἔσονται` is split in 24:13 and `ἀποκλεί` plus the separated `σουσιν` is joined in 24:22. All lexical letters and native verse references are unchanged.

Swete Isaiah 25:8 narrowly joins the pinned `θά.` plus line break plus `νατος` to `θάνατος` without changing its lexical letters or native reference. The unusual letter sequences in Swete 25:6 and 25:10 remain intact in source text.

In native Swete Isaiah 28:7, the exactly broken `κατεπι θησαν` is joined to `κατεπιθησαν` with no replacement of its letters. The exact adjacent punctuation/word `:νυκτὶ` at 28:19 is separated, retaining the punctuation and the original accent. Other unusual forms remain exact.

Swete Isaiah 30:6 joins the exact split `ἀσ πίδες` and 30:22 joins `περικε χρυσωμένα`, without changing letters. The wilderness-animal title in Swete 30:5 paragraph 2 is retained as its own native source paragraph and grouped with 30:6.

Swete’s Isaiah 32 unnumbered opening blessing is recorded exactly in the study note to native 32:1 and translated there, including an explanation of the printed `1` adjacent to Jerusalem. It remains outside numbered lexical spans. Unusual words in the numbered text, including `ἄρυβήσεται`, `σεται`, `ὡςς`, and `ἐπὶτες`, remain unmodified.

At WLC Isaiah 36:12 the written forms `23r46` and `23AnP` remain in the running Hebrew. The oral replacement for the first is `233dV`; the second replacement contains **both** `23Qsw` and `23CF2` (“water of their feet”). The reader exports the two oral components as one alternative to the latter written form; neither pinned source file is modified.

Swete Isaiah 37:10 and 37:14 contain attached printed labels `¹¹` (before `σὺ`) and `15` (before `καὶ`). The exact signs stay immediately before their following running words in the source display and are unlinked; no independent native Greek 37:11 or 37:15 record is manufactured.

Swete Isaiah 38:9 contains the exact nested title line `τῆς μαλακίας αὐτοῦ.`. The importer accepts that checked element and line under native 38:9 only, without adding an unnumbered or newly numbered record. The source’s `ἐπί λοιπον` in 38:12, `κἵλου` at 38:16, and `θιὲ` at 38:20 are retained.

Swete Isaiah 41:7 contains the exact line division `ἰσ χύρωσεν`. Only this identified division is normalized, giving the single lexical occurrence `ἰσχύρωσεν`; no Greek letter or native verse label is substituted.

The pinned Swete Isaiah 43:18 includes the printed sign `¹9` before `ἰδοὺ`. It remains visible as a nonlexical source mark within 43:18; only the following running word receives lexical links. No separate Greek 43:19 record is added.

WLC Isaiah 44:14 retains the small final nun inside `234cG` (אֹ֖רֶן); only the separate typography annotation is excluded. At 44:24, the pinned oral form `23BvR` (מֵאִתִּֽי) replaces both written components, `23Pzf` and `23yH3`. In Swete 44:12, exact `αὐτοῦκαὶ` is separated at its lexical boundary, without changing any letter or native verse label.

Swete Isaiah 47:7 has the exact printed `8` before `Νῦν`, displayed as an unlinked sign in its existing record. It corresponds to WLC 47:7–8; there is no separate native Swete 47:8. The pinned Greek `υῦν` in native 47:12 is retained and annotated as “now.”

In Swete Isaiah 48:13, the exact stray Latin `n` before `ἅμα` remains visible but receives no lexical link. Native Swete 48:20 displays its existing printed `20` as unlinked punctuation before `Ἔξελθε`; no new native record is created. The pinned Greek `πυεῦμα` at 48:16 is unchanged and explained in the study note.

The pinned Swete Isaiah 49:12 retains `¹³` as an unlinked sign before `εὐφραίνεσθε` in this same record; no separate native 49:13 is added. The exact divided `Εἶπ εν` in 49:14 is joined as `Εἶπεν` without replacing letters. WLC 49:5, 49:6 and 49:13 export their exact alternate readings while preserving the written forms.

The exactly divided `οὐ κ` before `ἦν ὁ ὑπακούων` in Swete Isaiah 50:2 is joined as `οὐκ` without changing letters or scope. The readings `παιδίας` and `παιδία` in 50:4–5 remain exact and are explained as instruction in context.

Swete Isaiah 52:2 includes the speech corresponding to WLC 52:3 without a distinct native 52:3. The WLC 52:5 paired reading retains written `235WL` + `23JfN` and oral `23VCc` + `23aeF`, with the attested maqqef on both sides; the other written/oral pair in the same verse remains separate.

The exact bare `Γ` between `εἰδὼς` and `φέρειν` in Swete Isaiah 53:3 is an apparatus sign, retained without lexical links. Swete 53:5’s exact `παιδία` is preserved and its contextual reading as discipline is explained in the study note.

In Swete Isaiah 59:17 the pinned transcription divides the noun as `ἐκδι.` at the line break and `κήσεως` at the next line. The importer joins only that exact pair at this reference as `ἐκδικήσεως`, preserving all lexical letters and one linkable occurrence.

In Swete Isaiah 64:5 the pinned text divides the adjective as `δί καιον`. The importer joins this exact division there as `δίκαιον`, without altering its letters. The chapter’s native Swete 64:1 is already paired with WLC 63:19. The following 11 WLC verses pair with Swete 64:2–12 without renumbering either witness.

Swete Isaiah 65:20 retains the exact printed `²¹` before `καὶ` and `²²` before `οὐ` as nonlexical labels in that native record. The single Greek verse corresponds to WLC 65:20–22; no Greek 65:21 or 65:22 native record is manufactured. WLC 65:4 and 65:7 preserve their written and oral forms separately.

The whole-Isaiah source inventory leaves the exact unnumbered Swete 32 opening blessing outside numbered coverage, matching its existing study-note treatment. The narrow inventory guard checks the whole heading text at `32:head` before skipping that unnumbered element. No numbered source record is excluded.


## Jeremiah source lock — 2026-12-11

Jeremiah retains the approved Westminster Leningrad Codex and Swete edition families and the immutable OSHB and First1KGreek revisions already used for Isaiah. WLC `wlc/Jer.xml` is Git blob `de440367b576a694094ab7c6e6a861481c8c7f0d`, SHA-256 `1a7ad7bc26a2cae1d3964230e8eb73043bc1f32505cb86cd69a25261dc39f493`; the underlying text is public domain and OSHB annotations are CC BY 4.0. Swete 1905 volume III Jeremiah, `tlg0527.tlg049.1st1K-grc1.xml`, is Git blob `a9a6d49374808e6fc2437b72e0a3beac81bf95c7`, SHA-256 `6beecdc05482e53bd899d49274e323c234ccad9e6aadd1d89dc98c4f5ee1c6d5`; its TEI header identifies CC BY-SA 4.0. Both pinned sources contain 52 chapter divisions. Keep the native witnesses separate; the Greek oracle ordering is not the Hebrew ordering, and the counts of raw verse elements are not used as correspondence. The range becomes available only as reviewed and verified.

In Swete Jeremiah 1:2, the importer rejoins only the exact typographical division `Ἰ ωσεία`, retaining all letters. It leaves the pinned `ούδα` in 1:2 and `Χελκίουυ` in 1:1 intact and glosses them contextually. The marginal capital B in verse 1 is TEI apparatus, not a running word.

Jeremiah 3:5 retains the exact written and oral readings while excluding the separate OSHB yathir explanation from the running Hebrew. In Swete 3:20 the precisely delimited digital division `ἡθέ. τησεν` is rejoined as `ἡθέτησεν`, retaining every letter; only the internal line-division mark and whitespace are removed.

Swete Jeremiah 4:23 preserves the exact isolated initial `Ἐ` before `ἔβλεψα` as a nonlexical source mark rather than assigning it an invented gloss. In 4:31, the exact sequence `Σειών·ἐκλυθήσεται` is separated at its existing Greek punctuation; both words and the punctuation remain unchanged. No other letter or grammar anomaly is silently regularized.

In Jeremiah 6:29 the WLC written word `מ/אשת/ם` (24qeA) has two oral words `מֵ/אֵ֖שׁ` (243Hf) and `תַּ֣ם` (247G6). The guarded exporter retains both oral components with their individual source IDs and preserves the written word as the running source. No part of either reading is discarded.

## Lamentations source lock

The [OSHB WLC Lamentations](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Lam.xml) is Git blob `c971eb03fbe9562c19e206e013bf657cfba948e8`, public-domain Hebrew with CC BY 4.0 annotations. The [First1KGreek Swete Lamentations](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg051/tlg0527.tlg051.1st1K-grc1.xml) is Git blob `e2c02ab1441d7890b28053d6144edf43d2abced2`, 1905 volume III, with CC BY-SA 4.0 transcription. SHA-256 pins are recorded in the manifest. The Greek prologue before native 1:1 is independent of the Hebrew acrostic opening. Preserve it separately and do not silently assign it a verse label.

## Ezekiel source lock

The [OSHB WLC Ezekiel](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Ezek.xml) is Git blob `2b9cdaab9f434201f69d5a0d747d8a567f4b9432`, public-domain Hebrew with CC BY 4.0 annotations. The [First1KGreek Swete Ezekiel](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg053/tlg0527.tlg053.1st1K-grc1.xml) is Git blob `a2b50dcb20a314663c8020a29838434f12c3f6a6`, 1905 volume III, with CC BY-SA 4.0 transcription. SHA-256 pins are recorded in the manifest. Retain the independent native verse numbers.

## Hosea source lock

The [OSHB WLC Hosea](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Hos.xml) is Git blob `4e737ff7ae7bdf9f21a9c85eaa6e023005ed51cd`, public-domain Hebrew with CC BY 4.0 annotations. The [First1KGreek Swete Hosea](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg036/tlg0527.tlg036.1st1K-grc1.xml) is Git blob `66ecbeb97ff1df9eee8065aabd5f34bd09941ae2`, 1905 volume III, CC BY-SA 4.0 transcription. SHA-256 pins are in the manifest. The reader retains each edition’s independent native verse references.

## Joel source lock

The [OSHB WLC Joel](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Joel.xml) is Git blob `d1a160746190931dccd91014499558fae735586a`, public-domain Hebrew with CC BY 4.0 annotations. The [First1KGreek Swete Joel](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg039/tlg0527.tlg039.1st1K-grc1.xml) is Git blob `73583fa38e3c30f545f114eff6b5f8b1467a611c`, 1905 volume III, CC BY-SA 4.0 transcription. SHA-256 pins are in the manifest. The reader retains each edition’s independent native verse references.

## Amos source lock

The [OSHB WLC Amos](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Amos.xml) is Git blob `686510536da8691f7015ade8e472c17f8c50683f`, public-domain Hebrew with CC BY 4.0 annotations. The [First1KGreek Swete Amos](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg037/tlg0527.tlg037.1st1K-grc1.xml) is Git blob `a4c981601156fb07530931b3c24e3f81a98ac024`, 1905 volume III, CC BY-SA 4.0 transcription. SHA-256 pins are in the manifest. The reader retains each edition’s independent native verse references.

The eight exact Q/U notes in the pinned Amos Hebrew XML are edition comparison annotations, not running words or oral readings. In Amos 6:14 the compound `l/935` remains associated with the single Hebrew proper-name segment `לְּב֥וֹא`; the preceding `מִ` retains its own source segment and lemma. Neither handling changes the manuscript letters.

In Swete Amos 4:7 and 4:13 the exact joined sequences `μηνῶντοῦ`, `βρέξωμερlς`, and `ἐπιβαίνωνἐπὶἐπὶ` retain their displayed letters and adjacency while separately identifying their constituent occurrences. The repeated preposition is visible in the source and accounted for explicitly in English. The mixed-script parcel noun remains diplomatic.

In native Swete Amos 6:10, `καὶλήμψονται` remains joined in the display, with distinct conjunction and verb links. The pre-existing transcription division of `ἐκθλί ψουσιν` at 6:14 remains visible, and both pieces correspond to the same English verb. The attached numeric marks in native Swete 8:1, `(1)` and `¹`, stay visible but nonlexical. These narrowly guarded source-handling changes were reviewed together to avoid a second shared-importer release for the Amos 8 marks.

## Obadiah source lock

The [OSHB WLC Obadiah](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Obad.xml) is Git blob `17496d001587f142484239a7337380c68a30e77e`, public-domain Hebrew with CC BY 4.0 annotations. The [First1KGreek Swete Obadiah](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg040/tlg0527.tlg040.1st1K-grc1.xml) is Git blob `965c3866a6fe9c75f53265a803776d31a156334d`, 1905 volume III, CC BY-SA 4.0 transcription. SHA-256 pins are in the manifest. The reader retains each edition’s independent native verse references.

The three exact Q/U/C comparison notes in the pinned Obadiah Hebrew text (1:1, 1:17, 1:18) remain non-running annotations. The actual written/oral distinction at 1:11 is preserved separately.

## Jonah source lock

The [OSHB WLC Jonah](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Jonah.xml) is Git blob `158c18ecbf3026fa845105d34b8766d89bcd039e`, public-domain Hebrew with CC BY 4.0 annotations. The [First1KGreek Swete Jonah](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg041/tlg0527.tlg041.1st1K-grc1.xml) is Git blob `189ca0ca03993390bdd2e696da04594c26d00cfc`, 1905 volume III, CC BY-SA 4.0 transcription. SHA-256 pins are in the manifest. The reader retains each edition’s independent native verse references.

## Micah source lock

The [OSHB WLC Micah](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Mic.xml) is Git blob `91f1eb9525085bdf34d5554d93e38943ea350452`, public-domain Hebrew with CC BY 4.0 annotations. The [First1KGreek Swete Micah](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg038/tlg0527.tlg038.1st1K-grc1.xml) is Git blob `65ed25535ea997078c22a59564ceb1a45a49fd1c`, 1905 volume III, CC BY-SA 4.0 transcription. SHA-256 pins are in the manifest. The reader retains each edition’s independent native verse references.

## Nahum source lock

The [OSHB WLC Nahum](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Nah.xml) is Git blob `dc0341e8b053449e92daae8197cd28240fd57d00`, public-domain Hebrew with CC BY 4.0 annotations. The [First1KGreek Swete Nahum](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg042/tlg0527.tlg042.1st1K-grc1.xml) is Git blob `7934f90770e2cbbb7b7f0382cec2255be7415074`, 1905 volume III, CC BY-SA 4.0 transcription. SHA-256 pins are in the manifest. The reader retains each edition’s independent native verse references.

## Habakkuk source lock

The [OSHB WLC Habakkuk](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Hab.xml) is Git blob `f64d893d18e79842e85b6457ea643008a81a8f9c`, public-domain Hebrew with CC BY 4.0 annotations. The [First1KGreek Swete Habakkuk](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg043/tlg0527.tlg043.1st1K-grc1.xml) is Git blob `f79dba2b6e3654f1cdc8aaf1d920566d0ebd0f0d`, 1905 volume III, CC BY-SA 4.0 transcription. SHA-256 pins are in the manifest. The reader retains each edition’s independent native verse references.

## Zephaniah source lock

The [OSHB WLC Zephaniah](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Zeph.xml) is Git blob `db77292abc38d6c4655c892f080246883b8180a3`, public-domain Hebrew with CC BY 4.0 annotations. The [First1KGreek Swete Zephaniah](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg044/tlg0527.tlg044.1st1K-grc1.xml) is Git blob `dcf241f944b25dc48bf9de1dd99fb0b2d1ec1e2d`, 1905 volume III, CC BY-SA 4.0 transcription. SHA-256 pins are in the manifest. The reader retains each edition’s independent native verse references.

## Haggai source lock

The [OSHB WLC Haggai](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Hag.xml) is Git blob `f2334fa92e2229a8da8b68d3386335e9836a18ac`, public-domain Hebrew with CC BY 4.0 annotations. The [First1KGreek Swete Haggai](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg045/tlg0527.tlg045.1st1K-grc1.xml) is Git blob `6a839041f25b660fa3d045f194e6226e351006e4`, 1905 volume III, CC BY-SA 4.0 transcription. SHA-256 pins are in the manifest. The reader retains each edition’s independent native verse references.

## Zechariah source lock

The [OSHB WLC Zechariah](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Zech.xml) is Git blob `d2b0328e0611559396df3c1acbe9d8abe7238199`, public-domain Hebrew with CC BY 4.0 annotations. The [First1KGreek Swete Zechariah](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg046/tlg0527.tlg046.1st1K-grc1.xml) is Git blob `14b10f9bb1b3c8e65337775f8a9d0de118699cb3`, 1905 volume III, CC BY-SA 4.0 transcription. SHA-256 pins are in the manifest. The reader retains each edition’s independent native verse references.

## Malachi source lock

The [OSHB WLC Malachi](https://github.com/openscriptures/morphhb/blob/db6c5c9b46b8f39346f10915ddb1a70dcd429901/wlc/Mal.xml) is Git blob `cbc6a0ee566e2911b2c8c4a229d8ee4af82b587b`, public-domain Hebrew with CC BY 4.0 annotations. The [First1KGreek Swete Malachi](https://github.com/OpenGreekAndLatin/First1KGreek/blob/eb81494731fd632f582c4b94634127bdbd596b43/data/tlg0527/tlg047/tlg0527.tlg047.1st1K-grc1.xml) is Git blob `b6060df7687a44d899620de67edd1b5e7dc1b52d`, 1905 volume III, CC BY-SA 4.0 transcription. SHA-256 pins are in the manifest. The reader retains each edition’s independent native verse references.
