# DirectBible release verification efficiency study

Owner-approved follow-up on December 26, 2026, after v0.3.79 was verified live. **Research/prototype only; the current admission, workflow and publication requirements remain unchanged.** No new cold audit or workflow edit is authorized by this document.

## Measured baseline

The [successful v0.3.79 run 51998706378](https://github.com/darethehair/DirectBible/actions/runs/51998706378) ran about 17m23s from runner initialization to final artifact upload (timestamps below rounded; queue and Pages deployment excluded). It used the authenticated native editorial evidence from successful run 51976756134; no cold audit ran. Job 160773590824 log timestamps delimit the following phases, including associated small artifact/initialization steps.

| Phase | Approximate duration | Scope |
|---|---:|---|
| Setup, general tests, inputs and Scripture Connections/divine-name audits | 1m03s | Source and staged native assets |
| Approved editorial overlay, staging and inline syntax | 2m20s | Native corpus, adapters and source |
| Native browser readers | 6m25s | Desktop/mobile flows including export generation |
| Exact native evidence lookup | 9s | Previously verified entire native audit |
| EPUBCheck and independent EPUB rendering | 39s | Generated EPUB outputs |
| Compress NT deployment and browser retest | 4m27s | Compressed native chapters and root interactions |
| Pinned phonemizer and actual streaming narration | 15s | Runtime audio |
| Final offline adapter, normalization and offline browser acceptance | 1m58s | Final runtime and exact data/cache integrity |
| Packaging and artifact uploads | 7s | Release output |

The largest two costs are reader verification plus compressed-reader retesting (about 10m52s combined, 63% of the run). Editorial overlay is another 2m20s. The already solved cold audit is not the remaining bottleneck. Prior [late failure 51995469687](https://github.com/darethehair/DirectBible/actions/runs/51995469687) passed everything through narration, then failed the final concordance Escape test. The successful successor changed only the final-stage word-search UI module and its browser regression. Since this module first enters the integrated tree at the final offline stage, earlier browser/EPUB/compressed-reader outputs are plausible reuse candidates **if exact dependency identity can be established**. That preceding run is not itself successful release evidence, and no earlier stage is automatically treated as reusable merely because a log said it passed.

## Proposed safety design

1. Record each expensive phase's authenticated success receipt at the end of that phase, before subsequent phases may fail. Include exact stage input and output manifests, tests and configuration digests, pinned toolchain/runner identity, source SHA, successful job/step and artifact digest, dependency closure and phase version. Do not trust a locally fabricated receipt, a log alone, a broad source-path whitelist, or a cache hit.
2. For a new candidate compare the entire staged manifest **at the boundary** instead of only changed filenames. Verify exact prior receipt and its source/job/step/artifact provenance; compare unchanged inputs and outputs and all transitive dependencies. Recompute the changed stages and their downstream dependents. Missing, invalid, failed, expired, untrusted or mismatched evidence falls back to the existing bounded gate; it never silently starts a cold audit.
3. Phase receipt reuse is not publication permission. Keep exact commit/tree, unchanged trusted workflows, owner approval, quiet queue, 20-minute limit and independent final packaging/public tree checks. If the root HTML changes, native UI/export and compressed-reader tests are conservatively affected because the root contains shared code and data. A minor HTML label correction cannot automatically bypass testing merely because it looks small; a narrowly specified text-only classifier must be separately proved by negative cases.
4. Initial prototype: apply dependency classification to actual v0.3.79 predecessor/successor file changes (native browser and compressed browser before final word-search installation), exact final package and receipt fingerprints, with synthetic mutations to native data, root HTML, EPUB code, worker, final UI, tests, environment metadata, missing receipt and corrupt output. The prototype is non-executing/advisory until validated. Compare a proposed path to a conventional verified run; no extra cold audit.
5. Future improvement: decouple interdependent portions of the monolithic HTML only if a risk/benefit analysis and existing full gate support it. Avoid rewriting native readers merely to improve CI. An aggressive 3–5-minute UI-only goal is a target, not a measured result.

## Acceptance

- A genuinely identical phase can be reused only from authentic successful evidence; a failure/unknown/new dependency forces verification.
- Fault injection demonstrates altered native data, test, toolchain, rights, output, worker and route/UI changes cannot slip through acceptance.
- Actual browser verification covers applicable NT and OT paths, both widths and offline requirements; final publication reconciles exact bytes unchanged vs changed.
- Existing cold, full, fast, main docs-only and publication safeguards stay intact until separately approved installation. No workflow modifications or cold runs during initial research.
