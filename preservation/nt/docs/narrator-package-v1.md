# DGTBible personal narrator package v1

This specification is licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/) (CC BY 4.0). Credit **DGTBible contributors** and link to this specification when reusing it. This license applies only to this specification.

A personal narrator package is a single unencrypted ZIP32 archive. It contains a UTF-8 `manifest.json` at the root and one audio file per listed recording. ZIP entries may be stored or deflated. For already compressed audio, use stored entries. No account or external service is needed to import, store, export, or play a package.

## Manifest

```json
{
  "type": "dgtbible-narrator",
  "version": 1,
  "narrator": {
    "id": "personal-example",
    "name": "Example narrator",
    "corpus": "DGT-NT",
    "corpusVersion": "v0.93-reviewed-nt",
    "layer": "dgt",
    "format": "opus"
  },
  "recordings": [
    {
      "path": "John/001/001.opus",
      "bytes": 18000,
      "textSha256": "<64 lowercase hex characters>",
      "audioSha256": "<64 lowercase hex characters>"
    }
  ]
}
```

- An ID begins with `personal-` followed by 1–63 lowercase ASCII letters, digits or hyphens. The first character after the prefix is alphanumeric. Generate a UUID after the prefix for a new narrator when collision resistance matters. Reuse the same ID across incremental packages. Display names may contain Unicode and are trimmed to a nonempty name of at most 80 UTF-16 code units.
- Paths have the form `OSIS-book/CCC/VVV.ext`, using the corpus’s native chapter and verse numbers and three ASCII digits per component. Existing generator names such as `Matt`, `1Cor` and `Phlm` work without renaming. The importer also accepts DGT-NT catalog slugs. Each reference may occur once per package.
- The text checksum is SHA-256 of the exact UTF-8 source layer with no normalization or added newline. The supported layers are `dgt`, `greek`, `literal`, and `transliteration`. The transliteration uses the reviewed alignment tokens concatenated as `text + after`. Pronunciation corrections do not change the source checksum. The audio checksum covers the exact archived audio bytes.
- This release supports `opus` in an Ogg container. The format ID governs extension and MIME type. New formats can be added without changing existing paths or IDs.
- Corpus ID, text version, text layer and audio format are fixed for a narrator ID. The corpus identity scopes native references and provides a place for separate MT and LXX versification. This release validates against DGT-NT only.
- Limits are under 4 GiB compressed, at most 20,000 ZIP entries, a 16 MiB central directory, an 8 MiB manifest, and 32 MiB per recording. The importer processes one clip at a time. Directory entries are optional.

## Storage and compatibility

Hosted slots 01–04 retain their existing URLs, stored preferences and download cache keys. Personal recordings use an independent IndexedDB database. Each row uses its narrator ID and native reference and carries the source and audio checksums. Corpus, version, layer, and format come from its narrator record. Playback resolves either hosted or personal recordings through the same player. Browser storage policies can still evict either library.

An identical clip is skipped on incremental import. A different clip at the same reference is kept unless the user explicitly enables replacement and confirms the import. Each validated clip and its narrator metadata are saved together. If an import stops partway through, previously saved clips remain usable and reimport skips identical clips. A package containing a nonexistent verse or incorrect Scripture checksum is rejected before any audio is saved.

Browser export writes directly to a file where the file picker is supported. Other browsers use a ZIP download assembled as a Blob and may need more memory for large exports. Personal audio stays local. A reading plan backup references a narrator by ID, so transfer the narrator ZIP separately when moving that plan to another device.

## Generator export

```bash
python dgt_pocket.py --source "$DGT_SOURCE" \
  --output /data/DGTBible-Audio/dgt-audio-24k package 'John' \
  --slot 03 --narrator-id personal-example --name "Example narrator" \
  --file /data/tts-lab/example-john.zip
```

The exporter verifies source and audio checksums against the slot manifest and includes previously recorded verses in the requested selection. Use `NT` to package the entire library. Supply `--text-layer` if the slot uses a layer other than its default.
