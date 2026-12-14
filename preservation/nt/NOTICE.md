# Source Attributions

## SBL Greek New Testament (SBLGNT)

DGTBible includes Greek New Testament text from the **SBL Greek New Testament (SBLGNT)**.

SBLGNT © 2010 Society of Biblical Literature and Logos Bible Software.

Source: https://github.com/Faithlife/SBLGNT

Pinned SBLGNT revision used for the John 3 source snapshot:
`Faithlife/SBLGNT@d7f35adca9ec410e1d1499c63b4dd989d76c8d4d`

Licensed under the Creative Commons Attribution 4.0 International License (CC BY 4.0):
https://creativecommons.org/licenses/by/4.0/

DGTBible removes SBLGNT apparatus sigla from the displayed running Greek text for readability; the underlying wording is sourced from SBLGNT.

## STEPBible TAGNT

DGTBible uses word-level data derived from the **STEPBible Translators Amalgamated Greek New Testament (TAGNT)** as an authoring aid for alignment, transliteration, lexical identity, morphology, Strong's identifiers, and context-sensitive glosses.

Data created by **STEP Bible / STEPBible.org**, based on work at Tyndale House, Cambridge.

Primary source: https://github.com/STEPBible/STEPBible-Data

License: Creative Commons Attribution 4.0 International (CC BY 4.0).

Pinned upstream revision used for the John 1–2 authoring snapshot:
`STEPBible/STEPBible-Data@5de0a47f35f0fc13dfe1430d104e5db8a4285f9c`

For manageable per-verse extraction, DGTBible used the CC BY 4.0 parsed mirror:
https://github.com/GabeBrPierce/bible-interlinear

Pinned mirror revision:
`GabeBrPierce/bible-interlinear@2076684f9200eb1b119aa7effbf58f9ec571c0ca`

The preserved John 1–2 source snapshot is stored under `data/sources/`. DGTBible does not fetch STEPBible at runtime.

The displayed Greek remains SBLGNT. Where TAGNT's NA-based main line differs from SBLGNT, DGTBible aligns the auxiliary word data to the SBLGNT wording rather than replacing the displayed text.

## ZIP packages

Personal narrator import and export use [zip.js 2.8.11](https://github.com/gildas-lormeau/zip.js), distributed under its [BSD license](vendor/zip-LICENSE.txt).

## Grammar visualization inspiration

The optional combined verb overlay was inspired by Biblearc EQUIP's [A Method to Mark the Greek Text](https://s3.amazonaws.com/cdn.gospelpaths.com/tenants/5/1668631913297-AMETHODTOMARKTHEGREEKTEXT.pdf). DGTBible uses independently authored software, explanations, and colour palettes with its existing TAGNT morphology data. The reference document and its graphics are not distributed as part of DGTBible.

## Optional Codex Sinaiticus manuscript viewer

Physical-line index derived from *A Transcription of the Codex Sinaiticus*, v1.95 (30 August 2024), Codex Sinaiticus Project / ITSEE, University of Birmingham. Pinned XML: https://github.com/itsee-birmingham/codex-sinaiticus/blob/af1633b5102cbe6200e79053cc618ac447e1bb16/sinaiticus_full_v195.xml . The source permits noncommercial reuse with attribution and ShareAlike; the generated manuscript-engine/data/ index is CC BY-NC-SA 3.0, https://creativecommons.org/licenses/by-nc-sa/3.0/ . The index contains physical line locations, not the transcription's text.

Photographs: Codex Sinaiticus Project via Theosis Library (https://theosislibrary.com/sources/), CC BY-NC-SA 3.0 for academic/noncommercial study as identified by that provider. Photographs are not bundled. Crop geometry is approximate and may include adjacent words; it does not modify SBLGNT or DGT. See manuscript-engine/README.md for details. The independently authored engine and Bible app retain their existing software licensing.

## STEPBible TBESG Greek dictionary

The optional word information displays a derived, plain-text extract from the **Translators Brief lexicon of Extended Strongs for Greek (TBESG)**, created by [STEP Bible](https://www.stepbible.org/) based on work at Tyndale House, Cambridge (primarily edited Abbott-Smith). [Source repository](https://github.com/STEPBible/STEPBible-Data), pinned revision `5de0a47f35f0fc13dfe1430d104e5db8a4285f9c`, Git blob `d61029c1f7aaaa629d272aa4bc2ba14678ede0de`. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). `scripts/build-nt-lexicon.py` selects verified NT lexical IDs, retains separate dictionary senses, converts markup to plain text, and creates `nt-lexicon.json` at build time. No original dictionary file is mirrored and no definitions are rewritten. The contextual TAGNT gloss is distinct from the dictionary's range of senses. Bible Hub links are optional external references, not bundled content or an endorsement.

## Neural speech

- **Pocket TTS** by Kyutai (Manu Orsini, Simon Rouard, Gabriel De Marmiesse, Václav Volhejn, Neil Zeghidour, Alexandre Défossez): [model](https://huggingface.co/kyutai/pocket-tts), weights [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Greek adaptation** by Myned AI: [Greek model](https://huggingface.co/myned-ai/pocket-tts-greek), weights CC BY 4.0. Kostas and Eleni are derived from Mozilla Common Voice reference recordings (CC0 according to the upstream model card). The training data also includes third-party podcasts; this notice relies on the upstream published weight license and is not an independent clearance of the training corpus.
- **Browser ONNX/int8 conversion** by JustDataPlease: [model bundle, pinned revision](https://huggingface.co/justdataplz/pocket-tts-web/tree/6b4b63629eade4a8fe97304421305ebe1d3e0deb), CC BY 4.0. The English comparison uses its English bundle and prebuilt Alba (Alba Mackenna), Jane, George and Michael voices; the upstream card credits Alba Mackenna and VCTK (CC BY 4.0). No custom voice cloning is enabled in this browser experiment.
- **Browser inference code:** [JustDataPlease pocket-core](https://github.com/justdataplease/art-history-museum/blob/cecb7cefa7d3c789e86a6da832a598f776b6471f/public/voice/pocket-core.js), [MIT license](pronunciation-lab/POCKET-CORE-LICENSE.txt); based on lookbe/pocket-tts-onnx-export (MIT), KevinAHM/pocket-tts-web (Apache 2.0), and Kyutai Pocket TTS. ONNX Runtime Web 1.22.0 (Microsoft), [MIT license](pronunciation-lab/ONNXRUNTIME-LICENSE.txt), [third-party notices](pronunciation-lab/ONNXRUNTIME-THIRD-PARTY-NOTICES.txt).
- DGTBible adds browser worker orchestration, Greek monotonic speech-only normalization, WAV encoding and playback integration. The source Scripture is unchanged. Model assets are downloaded directly to local browser storage from the pinned upstream bundle, not bundled into the reader. Synthesized speech is not an authentic recording of a real speaker or event. Do not use these voices to impersonate a real person; custom voice cloning requires explicit lawful consent.
- **Experimental Hebrew:** Piper SASPEECH [dataset terms](https://www.openslr.org/134) are non-commercial; production adoption is deferred pending clearance or a suitable alternative. The Hebrew voice is not a native Aramaic model. MMS Ancient Greek is also CC BY-NC 4.0 and remains a separate lab experiment. See [lab notes](pronunciation-lab/README.md) for other experimental voices and sources.

### Independent streaming speech lab
Experimental browser library from [thewh1teagle/pocket-tts-onnx](https://github.com/thewh1teagle/pocket-tts-onnx/tree/9860fc0fe0ee5ffb13a4bae2fb99e9bd913acbe5) (CC BY 4.0), built from that exact code revision. The model files are downloaded directly from [the upstream model repository](https://huggingface.co/thewh1teagle/pocket-tts-onnx), declared CC BY 4.0; the current upstream manifest selects model assets, and production use requires a fixed audited weights revision and review of the original cloning-model access conditions. Hebrew phonetics use ReNikud (declared CC BY 4.0) and eSpeak NG for Latin runs. The standalone experiment distributes the upstream runtime components under their respective licenses; see the generated third-party license directory. Local voice prompts are not uploaded; users must own the voice or have explicit permission. No claim of historical Hebrew or Aramaic accuracy. DGTBible's independent UI code remains MIT. No changes to Scripture or the production audio engine.
