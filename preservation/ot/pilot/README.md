# Genesis pilot reader

Run from the repository root with Python 3.10+ and Node.js:

```sh
python3 tools/fetch_pilot_sources.py /tmp/dgt-sources
python3 tools/build_first_verse.py /tmp/dgt-sources pilot/demo/verse.json
node pilot/demo/highlight.test.mjs pilot/demo/verse.json
python3 -m http.server --directory pilot/demo 8000
```

Open http://localhost:8000/. The source lock verifies the raw XML before the build. The generated verse JSON includes the decoded running text, stable occurrence IDs, subword spans, morphology, layer text, explicit edges and omissions. In the Hebrew display, OSIS segmentation slashes are metadata and the visible split is selectable within the word. Greek morphology is independently authored for this verse.

The Greek pilot data is CC BY-SA 4.0 and includes changes to the First1KGreek data in the form of verse extraction, tokenization and added linguistic layers. The Hebrew annotations retain the Open Scriptures Hebrew Bible CC BY 4.0 attribution. The generated file is a build artifact.

The default command builds the first-verse fixture. The chapter build is experimental and has a separate review report.

Add `--chapter-batch` to the build command to preview the reviewed drafts of Genesis 1–50. The test command checks extra regressions when those verses are present.

For new verse pairs, `genesis-*-authoring-*.json` uses one pipe-delimited
transliteration and literal-English slot per pinned source component, in
source order. Use `~reason` for a literal omission. Write direct English in
reading order using `slot:text`, `slot,slot:text` for a shared rendering,
plain punctuation, or `+:text~reason` for
supplied English. List any unused direct slots with their omission reasons.
The builder resolves slots to stable component IDs and rejects incomplete
accounting. Slots depend on the exact pinned source and its segmentation.
In the literal layer, a `+` slot shares the preceding gloss with the next
component of a split word. For joined Greek words, supply a list of
`[surface, lemma, morphology]` components in the morphology slot. The
surfaces must concatenate to the exact pinned token. The builder checks each
running layer for common editorial descriptions. Put explanations in notes
or metadata.

The chapter preview accepts independent Hebrew MT and Greek LXX layer toggles
and three reading views. The Daniel 2:4 sample is available from the controls.
It shows the WLC written reading in the original layer, keeps the alternate
reading in Translation notes, and explicitly labels the Hebrew and Biblical
Aramaic spans. It uses the existing Hebrew layer controls.

Genesis 5 uses separate MT and LXX genealogy templates for 26 verse pairs.
After editing the templates or either lexical table, regenerate the
repeated rows with `python3 tools/build_genesis5_authoring.py /tmp/dgt-sources`.
The six remaining pairs have individually authored rows. The reader pairs
MT 5:32 with Swete 6:1 (paragraph 1), retaining both native references.

The deployed reader uses bounded gzip JSON arrays under `corpus/`, indexed by
`corpus/index.json`. They reconstruct the same compiled translation records, IDs
and correspondence as the compact full build. The audit verifies exact reassembly;
GitHub Pages ships only the parts, and offline setup caches the whole deployed set
before announcing it is ready. For local preview, generate the parts using
`python3 tools/split_preview_corpus.py FULL_JSON pilot/demo/corpus` with a
`--chapter-batch` build and a fresh output directory. The small single-verse
fixture above remains usable without the parts.
