# Editorial browser comparison: keep the original release gate

The [matched GMKTec run](https://github.com/darethehair/DirectBible/actions/runs/49338574123)
compared the committed cold suite with guarded same-document navigation on
one staged revision. The SHA-256 of the staged tree was identical before
and after: `8169e8fb4f01932377ce7b3311e4d55c1ebf776a26538c77a03cd04cfc22859f`.
Both methods completed and emitted the same ordered observations:
779 desktop and 779 touch, 1,558 total per method.

| Browser verification method | Seconds |
| --- | ---: |
| Original | 789.097 |
| Guarded same-document variant | 791.831 |

No meaningful gain (0.35% longer for the guarded variant in this one pair).
The scoped 38-case cloud result (135.351s to 45.945s) did not generalize.
The original method remains the default. The experiment branch should not
be promoted. No shared GitHub workflow or runner configuration changed.

## Coverage controls

Both navigation paths detected a deliberately wrong English token and an
extra original-language link owner. A separate test disabled only a selected
fresh-link initialization and left hash navigation intact: the unguarded
warm test passed, while the original and guarded tests detected the broken
Swete Psalm 58:2 route. The guarded test passed healthy data on desktop and
touch and failed the altered route in both viewports. Retain cold startup
for changed verses and dedicated lookup/state cases; maintain comprehensive
checks for shared input changes and release boundaries.

A separate paired cloud probe confirmed the guard does permit same-document
navigation on eligible unchanged passages (two per viewport in a three-case
probe). That mechanism working is not evidence of a release speedup.

## Next candidate for efficiency: verified dependency identity

Compare the actual staged output, not just touched filenames. A fresh
source/structure audit stays mandatory. Audit known previous interactions
only when the exact fixture, staged book, shared assets and test environment
are identical, and prior exhaustive evidence is authenticated. Always run
new checks and those in changed books, plus retained cold-route controls.
Never reuse a previous passing result merely because its printed label matches.

A read-only triage of the two successful self-hosted full release logs
([predecessor](https://github.com/darethehair/DirectBible/actions/runs/49318250726),
[candidate](https://github.com/darethehair/DirectBible/actions/runs/49328442769))
found 974 of 1,558 observations in other OT books that might be eligible for
future proof-based reuse. This kept 56 new observations, 98 prior checks
in the changed Psalm book, 102 book/tradition route controls, 30 lookups and
298 NT observations. It is a prioritization count, not a skipping decision,
certificate, or measured speedup. A relevant shared dependency change,
missing evidence or release boundary must trigger an exhaustive check.
