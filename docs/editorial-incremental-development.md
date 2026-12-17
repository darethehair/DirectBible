# Guarded incremental editorial development (pilot)

This is an opt-in development gate, **not release certification**. It is deliberately narrower than the long-term goal: initial scope is existing OT direct/literal prose and alignment cases, at most 50 changed native verses, with a committed independently reviewed before/after row inventory. NT, lexical/grammar metadata, edits embedded inside Python, changes to the regression suite, and unknown dependencies require full checks. The existing exact cold receipt shadow remains observational; no partial receipt is emitted or promoted.

## Hosted operation (after validation and integration only)

* Work from current, fully verified main; create a `dot-incremental/*` branch only for a small eligible batch. Ordinary `dot/*` branches, main, manual dispatch, publication requests, book boundaries and final combined releases retain full verification. Do not use the opt-in prefix for a boundary or release.
* Only modifications of `integration/prose-duplicate-corrections.json` or `integration/reviewed-prose-corrections.json`, with an added/modified `integration/incremental-editorial-reviewed.json`, are eligible. The latter is a map from native witness verse ID to `{"before":"<canonical row SHA-256>","after":"<canonical row SHA-256>"}`. Produce the before hash from the independently verified predecessor and the after hash from the independently reviewed intended record; do not bless a failed actual output by copying its hash. The canonical hash is `editorial_incremental.row_digest`. Review linguistic content and exact forward/reverse alignment before submitting.
* The workflow stages both current main and the candidate with the existing pinned inputs, editorial adapter and source identity checks. It restores only the exact predecessor cache key and validates its both-width marker. The existing cache's provenance/trust boundary is unchanged. A missing, incompatible or malformed marker, unavailable baseline, ambiguity, unexpected source or generated-file change, missing mapped browser regression, or unsupported input selects the original full workflow. There is no cross-revision production cache marker.
* Compare all staged files; the sole normalized runtime exceptions are verified content-addressed OT verse chunks, their index filenames and corresponding generated service-worker entries/cache suffix. Other index data (navigation, correspondence), source text, non-English layers, shared data and runtime files must match. Generated editorial provenance is diagnostic and not a browser input. Each changed row must match the reviewed hash. Full non-browser structural/source identity/general tests remain mandatory.
* Reuse the mapped existing browser assertions at both wide and narrow viewports for every changed native verse; retain unmapped inline cases, all NT cases and fragment controls. Existing browser mapping is pinned to its reviewed script hash: a changed test suite forces full until mapping is reviewed. The pilot never weakens an assertion. A browser failure is a failed job, not a signal to accept reduced evidence.
* The reduced tier runs the existing feature-level native reader interactions and does not create release ZIPs, installable artifacts, publication or an editorial pass marker. If the targeted preflight changes after tier selection, fail the job rather than run an incomplete full gate. A full verification is still required for merge/release certification under current policy.

## Local pilot

In a clean candidate checkout, stage the predecessor and candidate independently using the existing full staging/source identity steps. Obtain the predecessor marker only by genuinely running `editorial-verification.py run` against its exact staged fingerprint in the same verified environment. Run all existing non-browser checks separately. Then:

```sh
python3 integration/editorial_incremental.py /path/to/predecessor /path/to/candidate \
  /path/to/real-predecessor-pass.json integration/incremental-editorial-reviewed.json \
  --base-revision FULL_PREDECESSOR_SHA --candidate-revision FULL_CANDIDATE_SHA
```

The tool binds its own loopback server to the candidate directory. `--preflight` checks eligibility without launching browser observations; `--full` forces the original complete editorial suite. Local fallback runs the original full *editorial browser* suite only; it is not a full release workflow. There is no emitted release pass marker.

## Test and activation status

The local fixture suite checks exact selection, wrong wording, extra reverse owner, missing expectation, altered source, non-English layer, extra/removed verse, shared engine, changed navigation, changed service worker, corrupted chunk, missing baseline evidence, forced full, unknown case scope, and fail-closed recheck. It also loads the actual current browser case inventory. Run:

```sh
PYTHONPATH=integration python3 -m unittest discover -s integration -p test_editorial_incremental.py -v
```

These are scope/fault-injection tests, not a real staged corpus browser run or an elapsed-time benchmark. YAML and new shell steps were parsed/checked locally. Before enabling the opt-in for BibleDot: reconcile against the current release candidate and stable fingerprint correction, confirm a real exact predecessor hit on hosted Actions, compare targeted and full results on the same eligible batch at both viewports, deliberately inject a wrong English surface and additional reverse owner into disposable stages, and record wall time and results. Do not schedule those tests while an existing release audit is running. No current production gate is changed until this branch is separately reviewed and integrated.
