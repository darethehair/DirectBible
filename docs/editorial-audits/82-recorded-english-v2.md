# Reviewed Direct English corrections and synchronized recorded narration

## Scope (candidate; release verification pending)
Eight verse-level Direct English corrections are synchronized with their regenerated English recordings. The exact before/after wording and record fingerprints are pinned in the NT and MT editorial specifications. The remaining original-language witness records, source identities, unaffected verses and previously approved narration remain preserved. Three NT passages retain their existing Direct English and audio but gain explicit witness-specific translation notes, as authorized by the project owner.

- NT: John 5:2 (Bethesda, not Bethzatha according to the selected witness), John 8:6, 8:9, 8:10 (previously omitted language; textual variant boundaries preserved), Luke 8:43 (physicians/livelihood), Romans 14:21 (two additional alternatives), Revelation 18:3 (have fallen).
- MT: Exodus 4:9 (second explicit negative).
- Notes only: Luke 3:32 (Greek name Jobel and familiar English Obed); Acts 20:5 (Greek having come/approached); Romans 10:5 (singular Greek expression). Existing Direct wording and narration remain unchanged for these three.

The eight new recordings were supplied by the project owner, generated with the existing narrator/model settings. Their manifest identities, compressed bytes, Opus format, duration, full decode and exact text fingerprints were checked. The original recordings and original 66 book packs remain intact; only five replacement pack assets are required. 4,067 other clips in the affected books were byte-identical (4,075 total). The complete revised catalog still covers 66 books / 31,152 verse recordings. A versioned streaming overlay publishes only the eight changed clips and five new book manifests, preserving v1 stream paths and compatible offline cache identities for all unchanged clips. Original voice samples and private model profiles are not published.

The source anchor is an exact reproducible Scripture-data commit; it precedes the stream-catalog pin to avoid a circular dependency. It is not a claim about a publicly deployed revision. Actual release verification must validate this exact source anchor, catalog, every affected book manifest, and actual audio path/digests.

## Release preparation checks
- Compare exact raw native chapter, compressed payload and length for all 260 NT chapters before requesting the cold gate. Run the actual production `integration/offline/normalize_published.py` against a disposable complete normalized NT stage and the reviewed map context. This check is mandatory for every native NT data change, including metadata-only modifications. Verify unchanged chapter pins rather than regenerating blindly. Record exact preflight results.
- Verify MT reading plan source and native identity, all unchanged witness records, both-direction occurrence links, concordance/dictionary/statistics/whole-Bible search, and exact original source identities.
- Verify actual versioned assets are deployed, inventory and catalog SHA-256, five updated manifests, eight corrected verse text and audio fingerprints, unchanged predecessor v1 catalog and streams, whole-book offline preparation, partial cache reporting, online/offline transition and stale-text rejection; no silent voice substitution.
- Use the approved exact cold gate only for native text changes, no automatic cold retries; after success verify the actual deployed public bytes and add exact lineage/time evidence.

Further LXX source and metadata proposals are a distinct future batch, not part of this release.
