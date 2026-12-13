# DGTBible New Testament geography atlas

The atlas is available in Study mode via verse-specific Map links and the searchable Places Index, or as a [standalone atlas](https://darethehair.github.io/DGTBible/geography/nt.html). Search the whole NT, current book, chapter or verse; open a place or jump to an associated verse. Verses with several places can display them together. Local, Region, Wide, Locate, pan and continuous zoom support exploration.

## Reference review completed

The December 8, 2026 review resolved the defined forward and reverse queues against SBLGNT and pinned TAGNT evidence. The successful [verification workflow](https://github.com/darethehair/DGTBible/actions/runs/48207939218) records:

| Audit category | Count |
|---|---:|
| Explicit Greek-reviewed associations | 281 |
| Automatically Greek cross-checked associations | 527 |
| Excluded associations | 219 |
| Unresolved forward candidates | 0 |
| TAGNT location tokens accounted for | 930 |
| Covered aligned tokens | 828 |
| Contextually classified non-map tokens | 97 |
| Alignment exceptions resolved through explicit review | 5 |
| Unresolved reverse candidates | 0 |

These counts certify the defined internal audit, not exhaustive proof of every geographical allusion or external scholarly peer review. Forty-four verses have source alignment differences or unavailable TAGNT alignment; five location tokens among those differences were explicitly resolved. Automatic cross-checks are not individual reviews. Site identifications, source scores and verse-reference evidence are distinct. Source scores are not probabilities. Historical region markers for Judah, Israel, Zebulun and Naphtali are approximate reference points, not ancient or modern boundaries. Demonyms, symbolic references and interior structures are excluded when they do not directly name an appropriate terrestrial atlas place.

The protected Bible translation and alignment records are unchanged. The documented Acts 12:25 English/Greek discrepancy is outside the atlas audit and should be reviewed separately.

## Map sources and licenses

- [OpenBible.info Bible Geocoding Data](https://github.com/openbibleinfo/Bible-Geocoding-Data), pinned revision `7eb18a5ee62f27b9b93bd6689ea272d76dd23b8f`, CC BY 4.0. Place candidates retain source uncertainty. The supplemental regions are separately identified as DGTBible approximations.
- [Natural Earth 1:50m](https://www.naturalearthdata.com/downloads/50m-physical-vectors/), public domain, pinned revision `f1890d9f152c896d250a77557a5751a93d494776`. Land, lakes and reference cities provide context, not ancient political borders. The Sea of Galilee polygon includes separately attributed OpenStreetMap-derived geometry (ODbL 1.0).
- [Mapzen terrain tiles](https://registry.opendata.aws/terrain-tiles/): USGS/SRTM/GMTED and NOAA/ETOPO1. Regional shaded relief is built from z6 tiles; detailed online Terrarium tiles are shaded locally at up to z13. Terrain tiles use a bounded browser cache. [Source attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
- Optional modern map: [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), standard raster tiles requested on demand at up to z17. No bulk download or offline OSM prefetch. Attribution is shown in the map.
- Original code: repository MIT license.

The atlas uses Web Mercator and modern elevation and water geometry. It is not a reconstruction of biblical-era shorelines. The service worker caches the atlas shell and generated index, context and regional relief when available. Network failure falls back to bundled context/relief; unavailable requested places are never replaced by unrelated ones.

## Reproducible verification

Build with Python 3, Pillow and NumPy:

```sh
python3 scripts/build-nt-geography.py
python3 scripts/review-nt-geography.py --publish --print-queue
python3 scripts/build-nt-atlas-context.py
python3 scripts/build-nt-atlas-relief.py
node geography/test-nt-atlas.mjs
node --check geography/atlas.mjs
```

GitHub Actions also runs `geography/browser-test.cjs` using Chromium/Playwright. It verifies reader-to-map navigation (Rome), absence of the erroneous Rome link in Acts 19:40, all seven churches, wide zoom, terrain and modern tile painting, zoom/drag, network fallback, mobile overflow and runtime errors. Controlled tile fixtures test software behavior independently of third-party availability; subjective visual quality, live provider availability and offline use of a fully installed PWA on every device are not independently certified.

The original Galilee pilot remains a historical fallback. See [import checkpoint](IMPORT-CHECKPOINT.md) for its earlier state. OT integration is a separate phase.

## Biblical journeys (v0.139)

Select **Biblical journeys** in the atlas sidebar. Four Paul itineraries and a selected Mark itinerary for Jesus are supplied by `journeys.mjs`. Waypoints are DGTBible's original narrative annotations of the cited verses, resolved against the existing reviewed index; no external journey dataset or road-routing service is required. The data carry stable journey identifiers, ordered verse references, place names, travel types and explanatory notes for future timeline integration.

The tracks are schematic straight connections between known or approximate waypoints, not reconstructed ancient roads, coastal shipping routes or evidence of an exact visit to every named point. A missing coordinate breaks the line; alternative identifications are noted. Repeated visits are preserved in the ordered stop list. The Mark itinerary is selective, not a harmonization of the four Gospels. No date is invented for any stop. Planned but uncompleted destinations (e.g. Phoenix in Acts 27) are not plotted as visits.

Choose Previous or Next to step through the itinerary, Locate stop for local detail, Fit route for the complete track, or the verse link to read the passage. Choose Places only to resume ordinary atlas exploration. The automated tests check waypoint resolution and browser navigation. The existing Bible text and alignment are unchanged.

### Word-level map access

The word-information panel offers **Show map: Place** for a directly aligned selected word in Study, Chapter or Range mode when its exact Greek token position is positively reviewed or cross-checked in the geography index and mapped coordinates exist. The selection uses native occurrence IDs, not a global name or Strong's match, so other locations in the verse and unrelated names do not appear. Broad phrase-only and unverified associations are excluded. Existing verse-wide maps remain available.
