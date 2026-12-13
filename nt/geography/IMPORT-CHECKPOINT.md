# Full NT geography import — checkpoint

Verified first complete import: 178 geographical records, 715 verses, 1,017
verse/place associations, zero unmatched verse references (7,939 NT verse
records); [successful workflow](https://github.com/darethehair/DGTBible/actions/runs/48100938921).

v0.130 connects the generated source-derived index to the existing reader and
atlas, builds wider pinned Natural Earth context automatically, adds a searchable
place list and current-verse filtering, and caches generated data when available.
The Galilee pilot remains the fallback. Pages now generates and tests both datasets
before publishing. No certified translation or alignment changes.

For local testing run:
```
python3 scripts/build-nt-geography.py
python3 scripts/build-nt-atlas-context.py
node geography/test.mjs
node geography/test-nt-atlas.mjs
python3 -m http.server 8000
```
The generated data is not a manually Greek-verified occurrence index. Source
scores are not probabilities; regional representative coordinates are not
precise sites. Full source geometry for regions and roads, terrain beyond the
Galilee pilot, and real-browser acceptance testing remain outstanding.
Next: confirm CI and deployed assets, inspect representative maps (Rome,
Athens, Jerusalem, Capernaum, multiple locations), then review ambiguous
associations and exact Greek occurrence links in targeted batches.
Do not repeat completed translation reviews or import work.

## v0.131 Rome regression

User reported that Acts 28:16 opened a map of Bethsaida. The atlas previously silently substituted a default Galilee marker when a requested place was missing. The reader now uses a distinct versioned atlas entry point, the atlas rejects mismatched or missing requested IDs instead of substituting a place, and the geography verification workflow tests the actual reader dialog with Chromium (Rome and missing-data scenarios). The exact cause of the user's browser's stale/missing data was not reproduced locally. Verify browser CI and Pages deployment before claiming the issue resolved.

## v0.132 regional terrain

User requested elevation on zoom-out. Added bundled Mapzen z6 regional hypsometric relief with hillshade, land clipping and offline caching. Changed the Chromium test runner to Ubuntu 24.04 because the v0.131 browser test could not install on Ubuntu 26.04. The Pages workflow now runs the actual browser regression before deployment as well as the geography workflow. Both build and real browser results remain to be verified.

## v0.133 Greek review and grouped maps

Integrated the previously verified association audit. Added explicit SBLGNT evidence and exclusion/acceptance decisions for Rome (Acts 19:40 excluded; 19:21 and 28:16 retained) and all seven cities in Revelation 1:11 and their individual church addresses. The independent TAGNT `-L` location morphology reverse scan produces a review report for source-aligned Greek tokens not accounted for by forward candidates, with tentative same-Strong's suggestions. Automated matches do not certify Greek occurrences. Reader/atlas now have an all-places-in-verse view and provisional/Greek-reviewed annotations; browser tests cover Rome exclusion and all seven cities simultaneously. Review queues, source coverage and browser verification remain to be evaluated; next inspect the report and resolve actual forward/reverse discrepancies in batches. No translation or alignment files changed.
