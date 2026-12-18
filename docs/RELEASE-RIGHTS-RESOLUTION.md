# DirectBible v0.3.8 narrowed public scope (local review)

The authorized Masoretica data fallback and link-only manuscript print output
remain. A narrow additional publication option omits the static Mapzen
regional relief raster (source mosaic detail not recovered), changes Leningrad
reader photos to source/folio links without loading photos, and pauses the four
uncleared experimental lab modes (MMS Ancient Greek and Piper Greek low,
Greek medium, and Hebrew). The live map and ordinary base map remain, as
do independent Alexandrinus and Sinaiticus reader images, Greek PocketTTS
and English Kokoro in the lab, and existing live and personal audio.

- Leningrad archive upload Public Domain Mark is not a grant from Bruce E.
  Zuckerman/West Semitic Research when the photograph rights are in conflict.
  Retain the pinned MIT TEI geometry and full photo attribution; link to the
  credited external file and source collection. Never load/embed its raster.
- Keep documented prerecorded playback from the same existing
  DGTBible-Audio host and unchanged four slots. The December 15 audit branch
  is https://github.com/darethehair/DirectBible/tree/d097314171c5deb6186d2513d888b616bbbee859 ,
  especially docs/PUBLIC-RELEASE-RIGHTS.md and docs/narration-rights-review.md.
  Source terms: https://github.com/darethehair/DGTBible-Audio/blob/af58dd7d279f444560d75608716418c95d04c37b/README.md#licensing .
  Paul (VCTK p259), Anna (p228) and Greek transliteration remain app playback,
  not general redistribution or adaptation. Darren's noncommercial personal
  streaming/download/import rights carry over at the same origin with his
  owner confirmation; neither this nor the other slots is a license to
  clone voices or bundle recordings. Kyutai's code/voice mapping at
  https://github.com/kyutai-labs/pocket-tts/tree/046e5cbb9fe36424d36922533b6f93a05ea68aaf ,
  the University of Edinburgh VCTK release and Kyutai model terms are
  separate evidence, not licenses for new downstream recording uses.
- Optional lab exclusions do not affect prerecorded playback. The MMS
  conversion used an unpinned remote derivative, Piper Greek cards do not
  establish equivalent reviewed asset scope across both shipped lab presets,
  and the Hebrew SASPEECH model card defers to OpenSLR 134's custom
  noncommercial conditions. These model URLs are not reachable from the
  narrowed lab selector. The pinned Kokoro model is Apache-2.0 and the
  retained Pocket/streaming weights are separately source-pinned CC BY 4.0.
- Bundled MIT notices are exact upstream text. COI shim source matches
  thewh1teagle/pocket-tts-onnx 9860fc0fe0ee5ffb13a4bae2fb99e9bd913acbe5.
  The Hebrew WASM normalizer matches packed heb-tts-normalizer@0.2.0
  byte for byte (SHA-256 42d6777ef45c309eb805cc65207dda223a3444bebe587ddc177d843302eacd65).
- These are proposed scope changes, not authorization to release them.
  Compare exact package bytes and observe offline upgrade/worker renewal
  before publication. No change to hosted workflow or the public gate.
