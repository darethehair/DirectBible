# DirectBible public packaging and rights

Use the signed-off exact source and exact verified artifact, not a mutable
branch, and record the workflow URL, attempt, archive hash, embedded source
revision and validated checksums. Use the full authorized verification gate.
The local generator does not start jobs, issue approval, modify the gate, or
publish. An existing published build is not evidence of permission.

## Separate the approvals

- `COMPONENT-RIGHTS.json` tracks pinned sources, license/permission, scope,
  attribution, evidence, exclusions, allowed path or remote IDs, and separate
  bundle/link/embed/export decisions. Pending and excluded uses fail closed.
  This initial register is not exhaustive and cannot clear the present public
  package. Fill unknown entries from evidence and review pending actual uses
  before release. Do not add blanket path claims to get a green check.
- The independently reviewed assembly plan uses schema 1 with exact
  `source_revision`, `assembly_evidence` (the run and assembly record),
  `files` keyed by relative path with expected `sha256`, `size`, `source`,
  and `components` (list; include third-party material in mixed files), and
  `remote_uses` keyed by stable IDs with `component`, `modes` and `evidence`.
  Record all remote dependencies and confirm the declared inventory against
  code and runtime requests. Known required remote uses cannot be omitted.
  The tool does not infer licensing or discover arbitrary network activity.
- Do not record incoming private correspondence in public Git; record its
  scope, date and evidence reference without exposing private content.
  A new use or out-of-scope dependency requires separate review. Routine
  source-controlled first-party changes and hashes of already-cleared material
  do not require asking for those same rights again.

## Reproduce the interface-only public assembly

1. Pin the retained public-site tree and confirm every path and Git blob ID
   before staging, rejecting symlinks, added files and unknown assets.
2. Verify both predecessor and candidate interface archives against GitHub's
   recorded SHA-256, then verify revision and packaged HTML checksum. Compare
   artifact HTML to its exact source blob. A source tree is not a verified
   public package.
3. If retaining compressed NT assets, obtain the exact compression helper
   from the pinned predecessor public shell. Reversing the helper in that
   shell must recover the predecessor's verified archive HTML byte for byte.
   Apply that same single, reversible helper substitution to the new verified
   HTML; reversing it must give the exact candidate bytes. Do not manually
   recreate or approximate the adapter. The integration compression script
   records the canonical adapter. Keep the existing corpus/workers and other
   assets unchanged for interface-only releases. Confirm all 260 NT chapter
   hashes after decompression against retained NT compression provenance.
   Update the versioned changelog, then compare the final public tree against
   the predecessor. Additional differences require explicit evidence and
   approval under the applicable component record.
4. Test the exact staged public package locally: shared-shell gzip use, core
   NT/OT navigation and links, native workers/clean offline reload, and
   altered user flows (for link-only manuscript exports, ensure source links
   and attribution survive actual PDF printing with no photo request or
   embedded image). This supplements, not replaces, required hosted checks.
5. Write the plan from the independently reviewed assembly record, not from
   blindly hashing unvetted files. Keep the register and plan outside the site:

   ```sh
   python3 integration/generate-public-manifest.py SITE RIGHTS.json ASSEMBLY.json > public-manifest.json
   python3 integration/public-release-gate.py SITE public-manifest.json
   ```

6. Reconfirm refs and publish only the exact gated tree. Check the deployed
   version, live smoke, and keep the retained ref as the rollback anchor.

## NT offline cache integrity check

The pinned NT concordance is 16,890,400 decoded bytes. In local Chromium,
the v0.3.6 worker and the pre-fix candidate could download the file, but
Cache Storage rejected the fetched response body during installation.
A synthetic body of the same size could be stored, ruling out a simple
size or quota ceiling in this fixture. Preserve the exact concordance:
fetch it once, verify SHA-256 on the decoded bytes, and cache a buffered
response. All remaining required entries still use the existing bulk
cache list. Do not activate a new worker or remove prior caches until
installation succeeds. Treat unverifiable production-browser behavior
and controlled localhost reproduction separately.

For the focused upgrade test, seed the prior NT cache with its retained
John 1 gzip asset and removed relief entry on the same test origin.
Register the exact newly staged worker, verify activation removes the
prior cache, then restart Chromium offline and verify the reader shell,
John 1 gzip bytes and the full concordance SHA-256. As a negative
control, intercept the concordance with a corrupt HTTP 200 body and
verify the new worker cannot activate and the prior cache is retained.
This test does not claim the unmodified predecessor worker installs
successfully in the controlled environment.

### Check the two NT assembly inputs

The hosted build copies and verifies the pinned raw reader, applies editorial
changes, then runs the manuscript and public-rights adapters. At that point
the NT chapter files are still JSON. The later compression step changes
only the chapter URLs to gzip and must retain the checksum-verified
concordance path. A public overlay can instead start with the already
compressed predecessor. Validate both paths; accepting only the already
compressed worker does not test the hosted entry point. Unknown or
ambiguous precache forms must fail closed. Run
`python3 -m unittest discover -s tests -p test_nt_offline_assembly_order.py`
before a release candidate using either path.
