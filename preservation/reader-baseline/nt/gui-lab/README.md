# DGTBible reader review · 12 December 2026

[Open the NT controls lab v0.3.12](https://darethehair.github.io/DGTBible/reader-lab.html)

## Current direction

Keep the production reader's appearance, navigation and Scripture presentation. The previous Read, Parallel and Focus experiment ended with v0.1.2. Its release is preserved in Git. The current lab reorganizes the NT supplementary controls and supports experimental on-device English and Greek narration and passage statistics. No OT publication is involved.

| Toolbar | Existing controls |
|---|---|
| Appearance | Width, theme, fonts, sizes, continuous verse numbers and preview |
| Grammar | Highlighting, combined settings, legend and grammar help |
| Word study | Concordance, search and pick from a verse |
| Explore | NT World, Places, timeline, passage timeline links and statistics |
| Listen | Unified player, live voice settings and offline audio |
| Plans | Today’s reading, settings, progress and import/export |

The lab has its own page but uses the same browser origin, reader scripts and storage. Changes to settings, last passage, plans, personal narrators and offline downloads carry over to the normal reader. Use a private window for an independent trial. The lab does not install a separate PWA.

## First visit

Inspected the published NT v0.157 (86fc84a) and OT v0.892 (1198693), including Chromium captures at 390, 800 and 1280 CSS pixels wide by 850 high. These are browser measurements, not physical device results. OT continues to change independently.

* At 390, NT document width reached 422. The verse selector ran off the right edge. The first verse heading barely reached the bottom after lookup, selectors, mode buttons, world, places, plan, audio, grammar and five expandable rows. At 1280 the opening Greek still sat in the bottom quarter. Give one passage button both typing and browsing in the final design.
* OT fit horizontally at 390. Its two groups of four layer switches filled the remaining space before Scripture. Offline setup status appeared beside the copy action. Put text choices in Study, move status to Downloads and surface a problem beside the action it affects.
* NT World, Places and a historical timeline enabled in Appearance offer related entry points with different scopes. Keep a global atlas and contextual passage links under clearly named Tools. Distinguish historical context from chronological reading order.
* Both apps have good foundations in local fonts, deep links and expandable panels. Repeating chapter navigation at both ends helps long chapters. Preserve that benefit. The costly repetition is at the top where multiple unrelated decisions precede reading.
* A returning reader should land at the passage. A first-time reader should find a book, read a paragraph and inspect one verse without configuring anything. Keep version details available under About and show actionable update failures.

## Inventory and acceptance checklist

Each row needs a production comparison before integration. The lab covers a subset. Source anchors include NT index.html, app.js, references.js, concordance.js, reading-dashboard.js, audio-player.js, offline-audio.js, narrator-packages.js, sw.js and OT pilot/demo/index.html, reader.mjs, corpus.mjs, lexicon.mjs, highlight.mjs and offline.js.

| Area | Existing behaviour to preserve and verify | Proposed home |
|---|---|---|
| Passage | Typed references, aliases, book/chapter/verse selectors, previous/next, grids, copy link, location restore, reload, browser history, invalid input, omitted verse numbers, multiple selections and cross-chapter ranges | One passage picker plus contextual share and navigation |
| Modes | Study, Chapter, Compact, continuous numbering, NT Chronological with eras and event headings, OT parallel or single tradition | Read and Study with remembered layout and reading order |
| Language | Original, transliteration, literal and direct English, independent OT layers, Hebrew RTL and Aramaic including Daniel 2:4, Swete Old Greek, differing numbering, gaps and many-to-many mappings | Study layer menu with separate source labels |
| Words | Hover, touch and keyboard links both ways, supplied English, phrase confidence, grammatical colours, legend, morphology and help | Selected word inspector with optional grammar overlay |
| Lookup | English/source word and phrase search, lemma and Strong’s lookup where supported, pick from verse, tradition filter, lexicon links, result paging and return | Search and word inspector. Preserve note links and variant sources. No standalone thematic cross-reference index confirmed in inspected readers. Track separately from reference parsing and concordance |
| Editorial | Translation notes, textual variants, source attribution and licences | Verse actions and About |
| Manuscripts | Sinaiticus, Leningrad and Alexandrinus, per-source toggles, verse and range crops, expanded pages, credits, missing scans and interrupted loads | Verse or selection actions. Load images only when opened |
| Geography and history | NT named places, all places, atlas, journey tracks, label density, terrain fallback, coordinates, historical timeline, event and writing dates | Tools and verse links. Check Acts 28:16, Revelation 1:11 and unrelated references |
| Plans | Canonical or chronological, length, start date, format, narrator, today, resume, per-verse progress, completion, reschedule, import/export and removal | Reading plan, with Today visible only when active |
| Listen | Recorded audio, experimental live Greek, choice and availability, play, stop, skip, previous/next, seek, speed, follow text, retry and hide. Missing audio must never complete a plan | Compact player on demand. Keep the passage visible |
| Storage | Scope and quota, download, pause/resume/cancel, refresh, audit/update, selective removal, personal ZIP import, replacement, export and deletion | Downloads and Voices with confirmation for destructive actions |
| PWA | Install, service worker scope, cache version, update status, offline restart, OT compressed book loading, interrupted downloads and stale data recovery | Status under Settings, with inline failures and retry |
| Appearance | System/light/dark, widths, script-specific local fonts and sizes, preview, reset and verse numbers | Aa with immediate preview |
| Accessibility | Verify labels, focus return, Escape, keyboard-only word selection, screen reader order, RTL, zoom, contrast, reduced motion and touch without hover | Shared native controls. Use text alongside ambiguous icons |

## Live and recorded narration

Choose Listen → Open player, select Live English or Live Greek in the Live narration group, enter a passage and press Play. Existing recorded narrators remain in the Prerecorded narration group. First use downloads about 179 MB. Voice settings provides the same device check, model loader and personal recording controls as the streaming experiment. To pick a built-in voice first, load the model there. For a personal voice, expand Personal voice and confirm permission, then record, import or use a saved recording. Cloning loads an additional encoder of about 39 MB. The streaming experiment and reader share local named voice profiles and risk history. Profiles can be saved, imported, exported and deleted; existing recordings remain separate from neural voice profiles. Restore the desired personal voice explicitly after reload. Model and voice quality should be checked on real devices.

Pause, change the narrator or use Voice settings, then press Resume. The lab retains the original selection, rebuilds it for the new voice and seeks to the same fraction of the current verse. Word timing can differ. If the verse is missing, playback skips forward. When nothing remains available, select another narrator. Stop or editing the passage clears the position. Run gui-lab/test-resume.py with the lab URL for a browser regression using local test audio of different durations.

English and Greek speeds are saved separately in the lab, from 0.5× through 2×. The player requests pitch preservation. If generation lags, try 0.8×. The reader buffers complete verses from streamed frames to support existing seeking, timing, speed and verse highlighting. It can start later than the standalone frame player. The reader uses single-threaded WASM when cross-origin isolation is unavailable. Closing voice settings ends active recording. Reload to release model memory. No model download is needed for recorded playback.

The Pages streaming build runs gui-lab/build-pocket.py to add the reader-only bridge to the same Vite entry and produce gui-lab/player.generated.js from audio-player.js. The production page never loads these adaptations. Run bash scripts/build-streaming-lab.sh before serving the reader locally. Do not commit generated bundles or weights.

## Production narration boundary

NT already persists dgt-audio-narrator, dgt-audio-rate and dgt-audio-scroll. Retain these and separate personal recordings from neural voice profiles. Let the streaming lab own synthesis, profile format and hardware checks. Store profile blobs locally by stable ID in IndexedDB, with export, rename and delete. Keep only small preferences and a compatibility result keyed by engine/model version and backend in settings. Reassess after material changes, allocation failure or explicit retry. A failed check should offer recorded playback and a short explanation. Keep logs and detailed checks in Diagnostics. Test missing profiles, unavailable storage, low memory and switching offline. No profile upload or model startup on opening Scripture.

## Statistics and offline reading

Explore → Statistics supports verse, selected passage, chapter, book and NT scopes. Bible totals are explicitly partial (NT only). Chapter, book and NT summaries are generated during the streaming build; arbitrary selections are calculated from local chapter records. Greek distinct forms are surface forms, not lemmas. Comma-separated duplicate references are counted once. The service worker precaches the lab shell and statistics index; neural speech model downloads remain opt-in. Offline reading does not imply that uninstalled neural voices or undownloaded recordings are available.

## Verification

PR #31 passed Chromium at 320, 390, 800 and 1280 CSS pixels and mocked-audio pause/resume tests. PR #32 passed the same suite in Chromium and Firefox, plus indexed/live chapter statistics equality, duplicate-reference handling, 260-chapter coverage and offline restart with statistics. Both passed NT integrity and concordance checks. These are automated checks, not a complete feature-parity certification or physical-device tests. Production replacement remains subject to owner approval.


Run gui-lab/smoke.py with Python Playwright and the URL of reader-lab.html on a build with generated indexes. Set BROWSER=firefox to test Firefox, or use the default Chromium. Set CHROMIUM for a custom browser executable. The PR streaming build also runs test-resume.py and test-statistics-offline.py. The smoke tests use clean contexts and block service workers. Compare reader-lab.html with index.html when upstream markup changes. Keep the lab entry at repository root so references, hash navigation and assets resolve in the same way as production.

Before any production switch, record pass/fail for every row on Linux Firefox and Chromium, Pixel 9a and the older Samsung tablet in both orientations. Include 200% zoom, TalkBack, long chapters, cold and warm loads, offline restart, memory use and model failure. Compare against production on the same device. Require unchanged protected bytes, existing repository gates, completed Pages deployment, public version check and explicit owner approval for replacement.
