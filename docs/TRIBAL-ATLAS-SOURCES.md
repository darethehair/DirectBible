# Joshua tribal allotments and city overlays — editorial method and sources

The historical layer is an **illustrative geographical envelope of named textual
allocations**, not a reconstructed survey or a political claim. Joshua 13–19
describes allotments of land and settlements differently for different tribes.
Some boundaries are detailed, others are settlement lists. Statements of
non-dispossession (e.g. Joshua 13:13, 15:63, 16:10, 17:12–13) distinguish a
textual allocation from established occupation. No attempt is made to assign
a definitive chronology/date to these map polygons.

## Source and attribution

- DirectBible native Hebrew/Aramaic MT (WLC/OSHB) and Swete LXX, exact v0.3.87
  release source [4273c46f](https://github.com/darethehair/DirectBible/tree/4273c46f03823f7c70cc2a184c3b918c4f1b6267):
  Joshua 13–21. Existing source licenses and attribution remain unchanged.
  Read both witnesses independently; matching numbered verses are context
  comparisons and do not establish identity where names differ.
- OpenBible.info, [Bible-Geocoding-Data at 7eb18a5](https://github.com/openbibleinfo/Bible-Geocoding-Data/tree/7eb18a5ee62f27b9b93bd6689ea272d76dd23b8f),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Indigenous
  source lists and candidate modern site coordinates are adapted as named
  factual point anchors. Candidate scores are source-specific evidence,
  not statistical archaeological probabilities. The exact modern record ID,
  basis, coordinates and native citation are retained. No source photographs,
  English Bible wording, upstream region polygons, atlas artwork or OSM
  geometry were extracted from this geocoding dataset. A commercial map
  coordinate and a low-confidence OSM-derived candidate were withheld.
  GeoNames point records (CC BY 4.0) via OpenBible.info are credited to
  [GeoNames](https://www.geonames.org/export/); other source identities
  remain recorded in the point provenance.
- Natural Earth 1:10m basic global river centerlines, pinned
  [f1890d9f](https://github.com/nvkelso/natural-earth-vector/tree/f1890d9f152c896d250a77557a5751a93d494776),
  [public domain terms](https://www.naturalearthdata.com/about/terms-of-use/):
  Jordan river line only (not lake centerline); generalized modern physical
  context and not an ancient boundary. No European supplementary river data
  used. Existing underlying Natural Earth coast, Sea of Galilee ODbL
  OpenStreetMap geometry, NOAA NCEI ETOPO 2022 relief and Mapzen/USGS/NOAA
  tiles retain their existing separate credits and licenses.
- Thomas B. Dozeman, [Joshua, Oxford Bibliographies](https://doi.org/10.1093/obo/9780195393361-0133),
  contextual reading of chapters 13–19 (territories), 20–21 (refuge and Levitical
  cities). No book/map artwork or authored wording reproduced.

Exact pinned input checksums:
- ancient.jsonl Git blob b127b4446c6f4ba36ec62dde290c752afeb51bf3, SHA-256 b8187aa4737e8517ccc090f765d2be11da4c548cd2a59d3cdcb62e952cb8c0f2
- modern.jsonl Git blob 9da83575127fc5aa1dab7aff61e01d4bc5ac9fdc, SHA-256 da731f6e110bac4ea66a9f037a0a31cfb11c4f1efc1206aa9e109092b2c60087
- source.jsonl Git blob da2267ee47a3f2efc824d8746b56281a5227f564, SHA-256 b93709cfd947430a3befe3a02a82787ef589c3223c903f4f234adaa46727856a
- Natural Earth global rivers .shp SHA-256 f9a1cf6d9f58c0a6f182a7f25771a03e0a48026253d4484aab782b2586354d78, .dbf SHA-256 68079fde5fde6167d0c7c4f03e498164badcc3b687a93c436278ade83882b564.

## Geometry and uncertainty

The durable [territory evidence](tribal-atlas-territories.json) contains all
13 allocation records (including the two halves of Manasseh), 114 individually
identified verse/coordinate anchor records, original georeferenced polygon
rings, visual buffer distances and native witness reference lists. A small
buffered convex envelope connects factual anchor neighborhoods for display.
Its vertices are derived calculations, not purported sites or measurements
of historic borders. Buffer distances are editorial presentation choices,
not archaeological confidence radii. Some regions overlap because the text
describes shared or non-dispossessed locations. All outline edges dashed.
Land/lake clip uses existing geographical context. Simeon is a town cluster
within Judah, not an asserted separate surveyed territory; Dan's western
allocation is separate from the later northern settlement marker. Swete
Joshua 19:47 describes Judah settling Lacheis, so no Dan speech/identity
match is silently imported into that witness. The layer does not assert that
the full polygons were occupied at one time.

The [city evidence](tribal-atlas-cities.json) records all 48 MT Levitical city
assignments (Aaron 13, other Kohath 10, Gershon 13, Merari 12). Six refuge
cities are explicitly named in both MT and LXX Joshua 20:7–8. Twenty-one sites
have visible established/probable/proposed point identifiers, 27 remain
list-only, with alternatives rather than invented mapping. Bezer is a disputed
proposal; other refuge cities are labeled according to the factual evidence.
No coordinate is made up for an unknown city; modern geographic coordinates
must not imply the surveyed ancient city's exact placement.

Joshua 21 comparisons: Swete 21:22 omits an explicit Kibzaim name;
21:25 has Iebatha rather than MT second Gath-Rimmon; 21:34–35 has
different Zebulun names and three cities; 21:36 adds Meiso and Iazer.
The MT city catalogue is explicitly identified as MT; the independent LXX
native verses are presented as comparison, not automatic place equivalence.
The earlier atlas and its native references remain intact.

## Acceptance evidence (candidate)

Actual local root tests: 1280 and 390 CSS pixels, light/dark; all 13 clickable
areas, 48 city list assignments, 21 visible positions, six refuge markers,
source links, area/city selection, viewport/share persistence and independent
fill/boundary/city/water switches. Existing atlas terrain fallback, native
route and search checks retained. Joshua 13:15 opens the atlas with Reuben
highlighted; the region opens the exact native Scripture reference again.
The existing final-stage offline tests are extended to open Joshua layers in
a disconnected new page and follow native passage links, and must pass the
normal bounded gate. No source Scripture, recording, manuscript or font assets
changed. Genesis 1 contextual quotation consistency is a separate presentation
fix in the same candidate: all 11 repeated divine utterances in *each* native
witness use consistent formatting; global length threshold remains intact.

Local verified disconnected acceptance: a real OT + Scroll package was
prepared with the candidate inventory and hash-pinned service worker; a new
page without network access loaded the thirteen regions and shaded relief,
listed all 48 city assignments, selected the disputed Bezer location, and
opened native Joshua 20:8. This is local evidence, not a substitute for the
actual bounded deployment gate. Existing controlled narration fixtures
also passed after the Genesis contextual quotation change.

## Published evidence

Owner-approved [bounded verification 52189063818](https://github.com/darethehair/DirectBible/actions/runs/52189063818) passed in 17m35s (parallel reader step 569s; final offline browser step 152s); [Pages deployment 52191162097](https://github.com/darethehair/DirectBible/actions/runs/52191162097) succeeded. Exact source `052e8f473932e4b744341404bcd44e7fa513e20a`, tree `8a6ceb33944b37dd4337bf5d3d0260c7ca8b1c66`, public commit `7db429a4453d4d904b3a1a6360dc62ebcc77c072`, tree `31730d45c1c695e858790a23cb7266581fde29cd`. Artifact 18006924143 SHA-256 `06a668a3b84585f94941fd37ef73198be337b9caf8c1de0e445824b486a3a018`; 130 receipt files, 2,158 inventory records, 589 native dependency/worker hashes, all 260 NT pins and 3,392 public blobs reconciled; all five changed public files matched live. The initial gate 52176681354 failed on a genuine Genesis 1:26 connection-button pointer interception; stacking order fixed and real clicks tested across both witnesses and viewport widths. Run 52187491938 skipped before a runner started because the tag was missing; run 52187605866 passed compressed tests but failed the native timeline keyboard-pan assertion. Timeline production code was unchanged from v0.3.87; original isolated test passed 24/24 locally, and the focus/right-edge readiness and actual URL-change assertion passed 12/12 further 3x CPU-throttled tests. Final successor changes only that test relative to the previously approved repaired app. No cold audit or workflow change.


## v0.3.89 verified live: adjoining schematic allotments (owner approved December 27)

The earlier buffered footprints were deliberately illustrative but excessive in
overlap (about 89.8% of the Benjamin footprint overlapped Judah; summing
pairwise overlaps excluding nested Simeon yielded approximately 5,408 km² in
a local equirectangular projection). This is a property of the map geometry,
not ancient territory area. Joshua 18:11 places Benjamin between Judah and
Joseph. Joshua 19:9 places Simeon within Judah; Joshua 16:9 and 17:8–11
distinguish separately assigned towns from surrounding tribal lands.

The refinement retains all 114 original named anchors, all 13 old envelopes
as evidenceEnvelope, all native witness references, 48 Levitical assignments,
21 mapped positions, six refuge marks, later Dan, the existing terrain,
and the OT atlas context. The display has 12 adjoining main polygons
without positive-area pairwise intersection and a distinct hatched Simeon
inside Judah. It does not claim all territory was simultaneously occupied or
that outer boundaries are established. Previous unnamed gaps remain blank.

- Original overlap partition of existing evidence footprints only:
  source-informed shared lines for Judah/Benjamin (Josh 15:5–11; 18:15–19),
  Benjamin/Ephraim (16:1–3; 18:12–14), Ephraim/Manasseh (16:8–9; 17:8–10),
  using named border landmarks. Other overlap cells resolve by nearest
  nonshared source anchor among eligible original regions; no claim of exact
  historical borders. Manasseh's special town assignments are excluded from
  interior-owner anchor votes. Where no unique point remains, a derived
  representative interior point is used only as geometric support, never
  shown as an archaeological site. Keep 17 approximate shared interfaces
  dashed and visibly separate the nested Simeon town group.
- Seven separate city diamonds: the six Manasseh towns in Joshua 17:11 and
  Tappuah (17:8, with 16:9 context). The host description for the six towns
  stays collective Issachar/Asher; point positions remain approximate and
  no invented enclave radius is drawn. LXX links are contextual comparisons.
- Original reproducible generator: [tribal-atlas-partition.py](tribal-atlas-partition.py),
  Shapely 2.2.0, no app runtime dependency. Use exact [v0.3.88 evidence
  file](https://github.com/darethehair/DirectBible/blob/fa40a85c951557676b8cf60571348cc5b7ab850f/docs/tribal-atlas-territories.json)
  as territories-old.json input, then run python docs/tribal-atlas-partition.py --input territories-old.json
  --output docs/tribal-atlas-territories.json. All geometries valid, zero
  overlap among main polygons, Simeon fully contained, one connected polygon
  per region. Original footprint union differs by ~0.29 km² only due to
  numerical precision in partition; not a historical measurement.
- Local actual Chromium 1280/390 tests passed the full prior OT atlas helper,
  10 shared terrain-engine tests, new seven town points, selected native
  Scripture links and return state, shared boundary and city toggles, and
  Simeon hatch. Actual disconnected new page from verified OT + Scroll
  package showed 13 areas, 7 town diamonds, 48 Levitical assignments, relief,
  exact Joshua 17:11 and disputed Bezer 20:8 links. A dependency-free
  deterministic geometry regression checks embedded JSON, no proper edge
  crossings or interior vertices between main areas, and Simeon containment.
  Final bounded release verification passed.

Owner-approved [bounded verification 52194095930](https://github.com/darethehair/DirectBible/actions/runs/52194095930) passed in 18m09s (parallel reader step 581s; final offline browser step 155s); [Pages deployment 52196482728](https://github.com/darethehair/DirectBible/actions/runs/52196482728) succeeded. Exact source 1157ec8c88351a9d69a3a39936426a13aa2b523e, tree 6b829437ddbde4717aa33b8c065679ebf2b8581e, public commit 13a415c139a537b9564193fe52d10d57a7c3bc37, tree 6d783d4a27d63c5cf4d23bba7e98d64f205c3141. Artifact 18009748471 SHA-256 685e1b98604ebf0b7081922d54ba463972d6be4fec6326f1cab8e6e934a5988b; 130 receipt files, 2,158 inventory records, 589 native dependency/worker hashes, all 260 NT pins and 3,392 public blobs reconciled; all five changed public files matched live. No cold audit or workflow change.
