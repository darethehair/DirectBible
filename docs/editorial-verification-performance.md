# Editorial browser verification performance

The December 14, 2026 successful combined reader run (49423352267) executed 946 logged editorial cases/groups on each of two viewports: desktop 549 seconds, mobile 747 seconds, sequentially. The ordinary application browser tests and EPUB validation are distinct.

The new runner strategy executes the same two viewports in independent Chromium processes (two workers total), waits for both, and fails if either fails. No editorial assertions are removed. Timing and exit status are logged separately.

Ordinary pushes may restore an exact successful audit marker from GitHub Actions cache. The fingerprint includes every staged native NT and OT file, editorial test source and fixtures, server code, verifier code, Python/platform/browser/package versions, and runner identity. A miss or invalid marker runs both viewports. No partial cache keys. Manual runs and explicit private publication requests always execute both viewport audits, regardless of cache. Core reader tests, source identity and editorial data checks, EPUB validation and release verification still run each time. The cache is a performance optimization, not release authorization.

A changed native corpus or browser code invalidates the complete fingerprint; changed-record-only validation is not yet implemented. Benchmark the concurrent full audit and a cache hit before claiming a measured speedup.

## Verified benchmark and integration

Runs 49437119616 (serial) and 49441697988 (parallel) both passed on identical 2,324 logged observations. The audit elapsed time fell from 37m17s to 19m24s (48% reduction). The parallel wrapper reported 1,165.6 seconds. The successful cache marker was saved; restoration on a subsequent identical build has not yet been demonstrated.

On December 15 the tested workflow was integrated with the newer main revision f61b7460, preserving its complete 6,151-line editorial test program except the same verified two-line viewport selector. The merged baseline needs a fresh full cold audit; no changed-record shortcut has been added. Private publication continues to force a full audit.
