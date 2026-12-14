# OT occurrence alignment: structural census and semantic checks

Read-only on the exact pinned MT and Swete packages. This report distinguishes data integrity, semantic correctness, and browser fidelity. No fixes are applied or approved.

## Structural census

The 47.7-second independent scan covered 46,171 native rows, 939,089 source components (469,439 MT and 469,650 Swete), and all three target layers. Compared every provided source and target span to its actual Unicode code-point slice, verified unique source/component/target IDs, edge ownership and memberships, all source component statuses and nonempty omission reasons, supplied-token exclusivity and target-word coverage. Navigation/native row membership matched. No structural violation was reported by these checks. Each witness has exactly as many transliteration tokens as source components in this distribution.

Counts remain separate from language judgments. The scan yielded 3,172 repeated-source-lemma-to-shared-word review signals and 326 wide-edge signals under its declared thresholds (at least four source components or nine target tokens). Many are appropriate; number groups in MT Genesis 5 combine multiple components into one English quantity, and MT and Swete Leviticus 2:3 each link a repeated holiness expression into *most holy*. It is wrong to delete a shared edge simply because two occurrences share a token. Conversely, a formally valid singleton can point to the wrong noun, or a correct noun may point only to a preposition. Counts are review signals, not failing verses.

## Verified semantic problem cases

- **Direct Swete Exodus 23:13, 2 Chronicles 28:25, Job 6:10:** the named source occurrence reaches *of* or *to*, but not *gods/God* in the direct layer. The literal edges include the noun. Do not change the direct wording; propose an occurrence-specific link correction after confirming the neighboring adjective and pronoun links.
- **Direct MT Joshua 24:31:** the second Joshua token points to *he set it up*. The literal shows *Joshua* for that same occurrence. This needs a proposed English correction and matching occurrence links in tandem; not a renderer patch.
- **Direct Swete Nehemiah 20:33:** the source God occurrence reaches an incorrect English word, *service*. The literal has *God*. Preserve the original and transliteration. This is a wording finding with corresponding link implications, not a merely missing link.
- **Supplied/contextual case, Swete Deuteronomy 8:14:** conjectural *Egypt* appears in direct English while the printed source slot is defective `υ`; the note and lack of a lexical edge are appropriate, not source coverage failure.

## Browser evidence and remaining scope

With exact OT assets served locally, Chromium checked four cases at both 1280px and 390px widths in 19.8 seconds. Forward and reverse word links in Hebrew and Greek, transliteration highlights, separated RTL Hebrew/Aramaic rows in Daniel 2:4, and the shipped defective links at Exodus 23:13 and Joshua 24:31 behaved as these data encode. Matching the configured data does not demonstrate those defective links are linguistically correct. The automated interaction used pointer event simulation; it is not an exhaustive physical-device touch test. These are sample cases, not all-corpus human hover review. Continue evaluating ambiguous candidate alignments and lexeme metadata without redesigning the reader.

Structural summary SHA-256 `1387d3bccf632d98c451550a296172a8ef3dea7866fed74d79bd9dffe53ab6bc`; review TSV SHA-256 `5a804e6965c64a195ff0f7e6bd83aeed109db96987fcb37a4c3b912eb40d705d`.
