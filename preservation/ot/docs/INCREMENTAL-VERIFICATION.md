# Incremental release verification

This is a release optimization, not a reduction in linguistic review. Read
AGENTS.md first. New chapters still receive complete independent native-source
preflight, separate linguistic review, exact Unicode and occurrence checks,
targeted regression tests, and the independent structural audit.

An eligible release is one direct successor commit, adding exactly the
immediate next chapter of the current book. The prepared source scope belongs
in pilot/release-scope/<book-slug>-<Hebrew-chapter>.json. It declares the OSIS
book code, Hebrew chapter number, independently established Greek native
labels (including paragraph identifiers where needed), and a boundary flag.
A focused test, needed for newly encountered linguistic or rendering cases,
can be added as pilot/demo/chapter-regressions/<book-slug>-<chapter>.mjs
with mappingPrefix and check({verses, correspondence}) exports; the full
suite also runs these same modules. Decide scope from the pinned sources
before preflight, not by inferring it from released English or row counts.

The prior result is obtained from the successful audit/deployment workflow on
the exact previous main commit (or retained exact locally verified artifact
for pre-push work). Its certificate binds the index SHA-256 and verification
runtime. Do not mint a certificate from unaudited data; never trust an
uncertified download merely because it has a version label. The Git change
guard permits only the new independently scoped chapter, its new test and
progress docs. Any other change, missing certificate or integrity failure
forces the full workflow.

Two independently produced focused builds must agree. Repackage only the
current book and small correspondence catalog. Hash the actual output parts,
verify the old book chunks and navigation, prove exact prior records in
the repackaged book and all prior mappings, and confirm the new delta equals
the independently built chapter. Verify global unique native IDs, ordering
and correspondence coverage. Run the same per-record assertions that the
full suite calls, on the new published records. The publisher still uses the
unchanged split format and content-addressed files. Reuse never substitutes
for checks on new work, source pin verification or official Pages validation.

A new book, the final OT release, a change in any shared input or runtime, an
unsupported boundary, or a failed proof requires exhaustive verification.
For an eligible Minor Prophet closure (excluding the final OT book), the
ordinary checksum and exact-delta proof must pass first. Then enumerate all
pinned native records for the completed book, open every published part for
that book, and verify complete exact coverage and correspondence once per
record. Run the independent structural audit, shared per-record checks,
named passage regressions and standalone regressions across the whole book;
do not just test the final chapter. Closed books outside that scope may be
reused only with the normal exact preservation proof. The last Hebrew
chapter is detected from the source and the declared boundary must agree.
A full audit remains mandatory after the final book. Intentional revisions to earlier
chapters require their existing authorization and verification process.

For local use, verify_incremental_release.py accepts the exact predecessor and
candidate commits (or use the focused comparison in a separate candidate
checkout), source cache, predecessor artifact directory, clean candidate
corpus output directory and scratch directory. The predecessor layout matches
the official artifact: corpus/index.json, its gzip files, and
release-verification.json. Keep an independently trusted binding between that
artifact and the exact preceding audited commit. A refusal is not a pass:
use the original deterministic full build, baseline checks, split, full
regressions, independent audit, repeated build, and prior preservation check.

For a full gate following an incremental release, restore_full_from_split.py
can recover the certified old monolith when needed for prior comparison. It
streams the already authenticated content-addressed parts into canonical
order; it does not reinterpret or recompile previous translations.
