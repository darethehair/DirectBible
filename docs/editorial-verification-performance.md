# Editorial browser verification performance

The December 14, 2026 successful combined reader run (49423352267) executed 946 logged editorial cases/groups on each of two viewports: desktop 549 seconds, mobile 747 seconds, sequentially. The ordinary application browser tests and EPUB validation are distinct.

The new runner strategy executes the same two viewports in independent Chromium processes (two workers total), waits for both, and fails if either fails. No editorial assertions are removed. Timing and exit status are logged separately.

Ordinary pushes may restore an exact successful audit marker from GitHub Actions cache. The fingerprint includes every staged native NT and OT file, editorial test source and fixtures, server code, verifier code, Python/platform/browser/package versions, and runner identity. A miss or invalid marker runs both viewports. No partial cache keys. Manual runs and explicit private publication requests always execute both viewport audits, regardless of cache. Core reader tests, source identity and editorial data checks, EPUB validation and release verification still run each time. The cache is a performance optimization, not release authorization.

A changed native corpus or browser code invalidates the complete fingerprint; changed-record-only validation is not yet implemented. Benchmark the concurrent full audit and a cache hit before claiming a measured speedup.
