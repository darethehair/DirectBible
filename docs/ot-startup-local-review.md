# DirectBible OT passage startup candidate

Work order 007. This is a local review patch against
`7af6691b5f002fcf46f3d4c1fc4cc652a9ac785d` (main, reader version 0.3.6).
The published 0.3.6 Pages package is
`0f95993d00a0c207c12dfbfc3b56ce700d81cd15`, not the benchmark baseline.
Do not combine this patch with the pending PR #23 mobile navigation fix
or the offline CI safeguards proposal. No workflow configuration or
preserved reader input is modified.

## What changed

- The editorial staging program derives one shard ordinal per existing
  native navigation row while it is already validating each shard.
  Filenames, order, generated editorial rows, corresponding witness IDs,
  pinned inputs and source/English data do not change. The index changes,
  and the existing editorial index digest therefore invalidates stale caches.
- The native reader resolves the same correspondence cards as before.
  It requests only missing shards for the selected native IDs in both
  traditions, including ranges, and publishes no passage after a required
  load fails. The full-corpus concordance still explicitly loads everything.
  Stubs are hydrated in place only after a shard is validated; the HTTPS
  and localhost reader also verifies the compressed content address.
  Legacy HTTP without SubtleCrypto retains the structural checks.
- The native iframe shares its parsed index with the parent reading-bar
  catalog. A first-open picker uses native metadata without hydrating the
  default Genesis passage; a direct link still starts at its target.
  Navigation records are lightweight descriptors. Verse DOM is mounted
  only when shown, and detached cards are released.
- Manuscript imports are deferred until the corresponding viewer is
  enabled. Inline and combined slots still mount synchronously; only their
  viewers load later, and late modules cannot redraw obsolete slots.
  Both modes keep their existing lookup, labels and toggles. Dictionary
  lookups retain their existing on-demand behavior.
- OT first-time offline registration waits until the first Scripture has
  rendered, then waits two animation frames. Install retains the entire
  existing OT core in batches of four. The worker reports full readiness
  only after it controls the page and can account for all core entries.
  Failed updates do not replace the active worker or delete its cache.
  As before, the OT worker is scoped to /ot/; it does not make the
  unified top-level shell restartable offline by itself. The browser may
  independently check for an update to an already-registered worker.
  The adapter does not change NT offline behavior.

## Reproduce

1. In separate disposable directories, stage main and a copy with this
   patch using the existing workflow's local staging commands: copy
   `preservation/reader-baseline/{nt,ot}`, shell, EPUB module and fonts;
   run `integration/apply-editorial.py` with an immutable pinned copy of
   the inputs and the staged output; run `verify-source-identity.py`;
   then run `inline-manuscripts.py`. This preserves all existing gates.
2. Run `node --test integration/ot-startup.test.mjs`. With the project’s
   Playwright/Chromium installed, run the unchanged native reader checks
   against the candidate via `DIRECTBIBLE_URL`. The fast unit result is not
   release certification. The final production reader gate remains required.
3. Serve both staged directories on localhost with the same server and
   compression settings. Then use:
   ```sh
   node integration/ot-startup-browser.test.mjs bench http://127.0.0.1:18661/ before.json
   node integration/ot-startup-browser.test.mjs bench http://127.0.0.1:18662/ after.json
   node integration/ot-startup-browser.test.mjs prove http://127.0.0.1:18662/ /tmp/ot-candidate
   ```
   Workload: 412×915 touch viewport, DPR 2.625, 4× CPU slowdown, 5 Mbps
   down / 1.5 Mbps up and 120 ms latency; no full service worker install
   on the throttled foreground comparisons. Prime the worker without
   artificial throttling, then throttle its controlled reload. First
   text is exact native Direct English with visible layout, not a heading
   or a pixel-paint timestamp. Compare counts and completed bytes
   separately from `transferSize` for cached responses.
4. Use `integration/ot-startup-local-server.py PATH PORT` for symmetric
   gzip behavior. The optional `offline` harness runs only in a staged
   scratch directory under /tmp. It inserts an install failure after the
   first cache batch into a synthetic replacement worker, never the
   published worker or a remote changeset. Remove the local server and
   scratch files after use.

No version is bumped in this review patch. This is reader-facing behavior:
assign the next free patch version at authorized submission, leaving
v0.3.7 to PR #23. Verify on the Pixel before setting a timing target.
