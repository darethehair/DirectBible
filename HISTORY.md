# DirectBible — project history

A selective record of major milestones and new capabilities, not a bug-fix log. Dates are calendar dates in Manitoba unless otherwise noted. Repository creation dates establish recorded project starts, not necessarily the first idea or work session.

| Date | Milestone | Evidence |
|---|---|---|
| 2026-11-22 | DGTBible repository created: Greek New Testament study project. | [Repository](https://github.com/darethehair/DGTBible) |
| 2026-11-29 | DGTBible-OT founded; Hebrew/Aramaic MT and Swete Greek LXX selected and first eight-layer Genesis prototype built. | [Dated checkpoint](https://github.com/darethehair/DGTBible-OT/blob/edc45dcd9c9eaa1b73f3e35df63eae6a16837652/CHECKPOINT.md) |
| 2026-12-12 | DirectBible repository created (December 13, 00:31 UTC), beginning the recorded unified project. | [Repository](https://github.com/darethehair/DirectBible) |
| 2026-12-13 | Final OT chapter, Malachi 3, integrated; both original projects now have complete Protestant canon coverage together. | [Final OT revision](https://github.com/darethehair/DGTBible-OT/commit/edc45dcd9c9eaa1b73f3e35df63eae6a16837652), [NT baseline](https://github.com/darethehair/DGTBible/tree/6c388d2280b9b4bb6b65ea8704588d548cedbdea) |
| 2026-12-16 | Public DirectBible v0.3.0: unified reader, manuscript views, publishing, divine names, historical Jerusalem, Paleo-Hebrew and shareable passage routes. | [Changelog](CHANGELOG.md), [Public app](https://darethehair.github.io/DirectBible/) |

The exact completion date of the NT translation and earlier conversation-only milestones still require archival research. Commit identifiers establish reproducible revisions; they are not assertions of cryptographic signatures or human working hours.

## Subsequent feature releases

Only explicitly selected, substantial improvements belong here. Release entries describe source releases, not proof of successful public deployment. Routine bug fixes remain in [CHANGELOG.md](CHANGELOG.md).

<!-- HISTORY-RELEASES -->

## Maintenance

When bumping a version using `python3 integration/version.py`, provide `--history-note "New capability or substantial improvement"` only for noteworthy improvements. The version tool adds the dated entry automatically, using the same version and date as the changelog. For mixed releases summarize only improvements. Omit the option for bug-fix-only releases. If a release is versioned manually, update this section in the same commit. Do not record unmerged proposals as completed milestones.
