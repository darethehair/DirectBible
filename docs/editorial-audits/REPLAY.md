# Replaying DirectBible’s editorial work

This runbook preserves decisions made **after** the legacy readers were imported. It complements the legacy project archives; it is not evidence that a clean install can already be built without them.

## The inputs and decision record

- Use the exact DirectBible commit under review. Obtain the original NT and OT reader inputs from the revisions and archive hashes pinned in [the integration workflow](../../.github/workflows/reuse-readers.yml). The workflow names its unmodified staging input `pinned-original`; [editorial-inputs.json](../../integration/editorial-inputs.json) checks the specific files the editorial replay expects. Never feed an already corrected bundle back into the replay.
- Use the [issue register](issue-register.json) and linked audits to recover the exact native reference, disputed wording or link, decision, and reason. A flagged candidate, a reproduced defect, a justified shared link, and an unresolved reading are different states. Preserve them separately.
- Keep the pinned original text, source token IDs, segmentation, transliteration, independent versions, and native verse labels unchanged. Hebrew/Aramaic MT, Swete Greek OT, and Greek NT are independent witnesses. Never substitute a parallel witness's word, name, or verse number. A spelling or morphology overlay requires explicit evidence and its own reason.
- The MT divine-name review distinguishes names, titles and ordinary words: Yahweh and Yah stay distinct; God or gods, Lord, God Most High, God Almighty and Yahweh of hosts are assigned by the attested expression and context, never by global replacement. Do not import Hebrew divine names into a Greek reading just because the corresponding MT verse has them.
- Treat literal and direct English as separate layers. In each layer, link actual occurrences, not just matching spellings or lemmas. An English word may be supplied; a source token may lack a separately expressed direct-English word, with an explicit reason. Distinguish genuinely joint expressions from redundant links. Maintain both source-to-English and English-to-source behavior.

## Rebuild and verify

1. Stage the pinned readers and the DirectBible shell using the preparation steps in the workflow, before applying editorial changes. Keep the original input directory untouched. In a scratch workspace, replay the exact editorial commit:

   ```sh
   python3 integration/apply-editorial.py pinned-original integrated
   python3 integration/verify-source-identity.py pinned-original integrated
   ```

   The first command applies the versioned choices and rejects mismatched expected inputs. The second checks source identity and scope. Neither substitutes for linguistic review.
2. Use the workflow's local HTTP server and Playwright/Chromium steps to run `node integration/readers.test.mjs` and `DIRECTBIBLE_URL=http://127.0.0.1:8000 python3 integration/editorial-browser.py`. On a modified occurrence, check which English tokens light up from the source and which exact source tokens light up from English, including neighboring controls, desktop pointer and touch. Mere presence of the right link does not prove absence of an extra link.
3. Capture the input checksums, exact commit, affected records, disposition/rationale, build and verification timings if measured, and both exact-commit CI outcomes. Compare only the intended file and data scope before integrating. Recheck from the new base if concurrent work changed main. A preview or deployment is a distinct outcome, not implied by a passing build.
4. For a recovery drill, repeat the staging and replay in two clean directories. Compare reproducible source and reader-calculation artifacts by checksum; treat timestamped containers and provenance separately. Then reproduce a documented correction and deliberately insert a known unwanted link in a disposable copy: the targeted reverse test must reject the extra source token. Use an intentional shared expression as a control. A deterministic replay of archived authoring data proves reconstruction of those records, not that a new translator will reach the same decisions independently.

## Worked examples

| Native reference | Expected decision |
| --- | --- |
| Swete Psalm 5:10 | In “their mouth,” the explicit Greek genitive pronoun owns “their”; the noun owns “mouth”; the article remains as a separate literal association, not an extra direct link. In “with their tongues,” keep the dative's contribution to “with.” |
| Swete Psalm 140:5 | In “again and again,” there are two separate adverbs and an explicit conjunction; align all three exact occurrences. Keep the earlier conjunction distinct. |
| Swete Psalm 17:36 | Keep the underlying substantival construction together in “your right hand”; do not split it by applying the ordinary article + noun rule mechanically. |
| MT Job 18:15 | The existing broad direct group is compatible with the current English packaging; that judgment does not decide the interpretation of the Hebrew subject. Keep the open wording question separate. |

## Run the optimized screening pass

```sh
python3 integration/audit-possessive-links.py integrated/ot/corpus --book Ps > possessive-review.tsv
```

Without `--book` it scans all books but only the Greek OT layer. It reads compressed shards once, builds occurrence/edge indexes within each verse, and emits only the strict pattern: consecutive article, matching explicitly present noun, explicit genitive pronoun; a separately rendered literal article; a direct possessive shared only by that article and pronoun; and an immediately following direct English noun owned only by the original noun. The output is native ID, article/noun/pronoun component IDs, direct possessive slot, three Greek surfaces, English possessive and noun, plus a final count. It never edits data. Review the surviving cases in context and record exact source and target guards. Exceptions may fall outside the screen, and a candidate count is not an error or completion count. To repeat a historical count, run against the same pinned corpus, not against a later corrected one.

When optimizing any gate, compare old and new on the same package, introduce disposable known failures, and record the measurement boundary and outputs. Reuse a certified result only while exact dependencies and certified data remain unchanged; changes to shared processing code, integrity failures, or boundary certification still require the relevant wider checks.

Keep the screening tool itself reproducible with a small witness-backed check after reconstructing the editorial overlay:

```sh
python3 integration/test-possessive-audit.py pinned-original/ot/corpus integrated/ot/corpus
```

This checks that the ordinary Psalm 5:10 article/possessive signal appears before the correction and disappears afterward, leaves a substantival and a dative control out of this screen, and checks byte-identical triage output on repeated identical input.
