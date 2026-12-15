# Branch-to-main exact editorial evidence (shadow trial)

This trial adds a provenance check, **not a faster release gate**. The native reader, source, general, EPUB and publication checks remain unchanged. No result of the shadow lookup can bypass an existing assertion or change a job outcome. No book or verse isolation is assumed.

## Scope and eligibility

On an ordinary, full, same-repository `dot/` push, the workflow can write one short-lived evidence artifact only after the existing audit actually ran both cold viewports and passed. It hashes the staged tree and supporting audit/runner inputs before and after the browser audit; disagreement or an unsupported dependency suppresses the artifact. A same-branch cache hit cannot create cold evidence.

An ordinary full `main` push looks up an exact same-commit producer in the repository's own fixed workflow. The independent consumer verifies repository, event, workflow path and commit, completed successful run and exact attempt job, successful cold proof and artifact-upload steps, age, artifact origin/name, archive digest, bounded receipt schema, both viewport results and the supplement to the existing fingerprint. Missing, stale, ambiguous, malformed, foreign, partial or inaccessible evidence logs a miss. The download credential is not forwarded to signed object storage. No reuse on manual or publication runs.

Existing branches and private preview keep their original behavior. A positive result prints “Receipt shadow: exact cold pass verified”; it does not skip the existing audit. The browser job, existing exact-cache decision and release/publishing steps are unchanged. The existing fingerprint now also hashes the HTTP launch shell script, intentionally causing one cold baseline when introduced.

## Validation before any gate change

1. A normal full candidate on a `dot/` branch must complete both original viewport checks and produce a receipt from real staged inputs. Verify its name, attempt, SHA, repository, successful step and exact digests.
2. Compare on the identical, verified fast-forwarded main commit. Require a positive authenticated shadow lookup with independently verified evidence and an unchanged full run. Record producer and consumer IDs, both width results, elapsed times, fingerprint timing, receipt outcome and limitations. A miss is not proof of reuse.
3. Test a wrong digest, wrong SHA, wrong attempt or repository, missing or expired artifact, malformed/oversized archive, incomplete width list or failed job, and an explicit forced-cold run. These should never count as a pass. Keep this first trial shadow-only while closing any remaining system/runtime fingerprint and trust gaps.
4. Only after the positive and negative evidence is independently reviewed, consider a separate, narrowly scoped change allowing exact reuse on ordinary main. Manual and publication verification must remain cold. Reserve separate design and fault evidence for per-book reuse.

Locally exercised with `PYTHONPATH=integration python3 -m unittest discover -s integration -p 'test_*receipt*.py'` (12 tests, including mocked Actions API and storage). Tests are not proof that receipt lookup works on GitHub.
