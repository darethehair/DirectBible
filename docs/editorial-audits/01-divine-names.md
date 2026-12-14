# DirectBible editorial audit checkpoint

**Scope:** Pinned AIDBT content for the private DirectBible project. This is an audit, not a change to the Scripture text, app behavior, publishing, or legacy repositories. The separately managed application and PDF/EPUB work can consume the results, but is not included here.

## Verified audit inputs

- Hebrew/Aramaic MT and Swete OT: DGTBible-OT `edc45dcd9c9eaa1b73f3e35df63eae6a16837652`, v0.1002. Swete Daniel is Old Greek rather than Theodotion. Corpus delivery archive SHA-256 `d2dfb8e0ac650a413a98d395d5698f49a3a7828a991cf6869252b97b12e5959b`; 1,156 reader files verified byte for byte against GitHub's integration provenance.
- Greek NT: DGTBible `6c388d2280b9b4bb6b65ea8704588d548cedbdea`, v0.157, the exact NT distribution pinned by DirectBible. All 1,265 staged files match the GitHub integration provenance. Later upstream work, if any, is not silently substituted.
- [Verified integration run](https://github.com/darethehair/DirectBible/actions/runs/49185732854). Scope and provenance are private; no native text or external licensed sources are being redistributed or rewritten here.

## Order of work

1. Complete and verify editorial introductions and overviews; confirm canonical coverage against the native readers, separately from content review.
2. Audit divine names and titles by source occurrence, English layer and linkage, preserving MT, Swete and NT differences. Screen first, then perform occurrence-context review and record only supported findings.
3. Audit OT translation consistency without rewriting legitimate local variants.
4. Audit native-token alignments by edition and English (literal/direct) and transliteration target, including legitimate supplied English.
5. Audit lexical and morphological metadata and its attachment to the correct occurrence.
6. Audit independent MT/Swete native versification and explicit correspondences.
7. Review translation notes and propose only supportable additions or corrections.
8. Inventory exact textual and linguistic sources, editions, versions, attribution, licenses and open redistribution questions.
9. Prepare integration readiness evidence and an explicit open-issues list.

Only the draft work, approved evidence and the checkpoint are updated by this audit. Candidate flags are not established errors, and verified findings are not approval to revise protected translation data. An unresolved interpretation remains unresolved. Maintain the named revision as evidence even if the other app work advances. Continue normal pause/stop/checkpoint rules and provide progress at meaningful milestones.

## Introductions and summaries complete

Private DirectBible v0.2.106, revision [5676633](https://github.com/darethehair/DirectBible/commit/567663356d4c41121fc48ca42103981957b0827b), has all 66 introductions and 1,189 chapter overviews. Coverage was checked against the exact pinned NT and OT packages: 260 NT chapters/7,939 verse records; 929 OT chapters/23,213 MT verse records; 506 selected Swete range endpoints checked against their native verses. The independently edited books passed their browser samples on desktop and mobile. A fresh combined-reader browser regression on the exact packages also passed in 14.4 seconds. This validates the overview feature, not the completeness or correctness of the translation audit. The exact coverage report SHA-256 is `706513bca65f6ef2c445168ab644ae33e04de542657e4dc7e842a72ae5d13cc6`.

## Divine names and titles: first evidence checkpoint

**In progress. No corrections submitted against either baseline.**

The reviewed 32.7-second read-only occurrence screen scanned all 23,213 MT, 22,958 Swete and 7,939 NT records. It recorded 24,927 candidate source occurrences and 49,854 corresponding literal/direct English evidence rows (TSV SHA-256 `dfbc4a0643d51e714d911b663a0625db4ce6fdff7395830c216520e3206e52b5`). Candidate counts include generic titles, source homographs and doubtful metadata: they are not counts of mistakes or certified divine referents. The screen distinguishes source occurrence links from broad links, normalized Greek surface fallbacks from exact matched tags, and full versus short Hebrew names. Greek NT sequence alignment was exact in 7,895 of 7,939 records; 44 lack a unique exact sequence. Even within an exact verse sequence, a missing or synthetic tag is not occurrence evidence. Compound-name proximities are only leads until phrase syntax and historical reference have been checked.

### Findings confirmed on exact shipped records

- **MT divine-name convention differs at the Genesis boundary.** The occurrence screen found 6,827 lexically tagged YHWH occurrences plus one surface-confirmed element in the compound name at Exodus 17:15 (the pinned tag is `oshb:3071+`). All 153 screened occurrences rendered by a form of *LORD* instead of *Yahweh* in direct English are in protected Genesis. In 152 of those the literal layer also has *LORD*. In Genesis 27:27, the same Hebrew occurrence 01aVU/1 links independently to *Yahweh* in literal and *the LORD* in direct. Genesis 2:4 and 4:26 illustrate the older convention; in Genesis 15:2 it also yields *My Lord LORD*, although both Hebrew elements remain distinct. Exodus 3:15 uses *Yahweh* in both layers. This is an edition consistency issue, not evidence that either naming convention is intrinsically wrong. Preserve Genesis pending explicit approval of a policy; any cross-book proposal must keep Adonai distinct and handle compound names in context.
- **Short-name false lead:** Joel 1:3's similarly spelled `יהָ` component is tagged `Sp3fs` and corresponds to the feminine pronominal object in *tell … about it*, not Yah. The 50 lemma-backed short-name occurrences all have screen-recognized short wording on both linked English layers; that count is not yet an exhaustive contextual certification.
- **NT literal and metadata issues are separate from rendering in direct English.** In the exact reader at Romans 3:26 and 2 Timothy 2:14 the aligned literal token remains Greek (`θεοῦ`, `κυρίου`, respectively), while the independently linked direct words are *God* and *Lord*. The positions have no verified TAGNT occurrence tag and are represented as synthetic. Inspect authoring and upstream evidence during the metadata phase before proposing a repair; do not infer an identity policy or replace the pinned Greek.
- **Swete lemma labels can misclassify real non-title occurrences.** At Swete 2 Chronicles 36:22 the pinned `Κύρου`, translated *Cyrus*, is labeled as the Lord lemma in the shipped metadata. At Swete Ezekiel 40:7 `θὲ/θεὲ` occur in the measuring sequence for a side chamber, not as forms of God. Preserve the reading and route the lemma problem to metadata review rather than changing English to force agreement with the label.

### Open next passes; not approved changes

Reconcile the shared YHWH links, short-name and compound-name contexts against the pinned sources; then resolve source/layer exceptions and representative semantic distinctions in Hebrew and Aramaic (*El*, *Elohim*, *Eloah*, *Adonai*, *El Elyon*, *El Shaddai*, *Yahweh of hosts*, Daniel forms) and Greek titles. Separately check apparent absent renderings against explicit omission accounting and Swete source fragments. Do not replace human *lord*, pagan *god/goddess*, or architectural/onomastic forms because a dictionary tag resembles a title. Check the 44 Greek NT sequence exceptions and other unverified positions before certifying occurrence coverage. Record supported evidence, proposed edits, and approved edits as separate states; the last two are empty at this checkpoint.
