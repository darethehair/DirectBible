# Private local preview

The prototype has no bundled Scripture yet. Do not enable public Pages until the component licensing review and full import gates are satisfied.

## Inputs
- NT candidate revision: `6c388d2280b9b4bb6b65ea8704588d548cedbdea` (verified repository tip at inventory time).
- OT candidate revision: `baf09f220da4b60f8fcd652b19c38b492c95e91b` (inventory snapshot only; replace with final reviewed revision when available).
- OT corpus must be generated from the selected revision using the source project's documented build and split commands, or obtained from a verified build artifact linked to that revision. Do not mix parts from different builds. Record the build provenance and index SHA256 before import.

## Run locally
From a clean DirectBible checkout, with Python 3.12+ and a separate clean NT checkout at its selected commit:

```sh
python3 tools/verify_import.py --nt /path/to/nt-checkout \
  --nt-revision 6c388d2280b9b4bb6b65ea8704588d548cedbdea \
  --ot /path/to/verified/ot/corpus \
  --ot-index-sha256 APPROVED_INDEX_SHA256 \
  --out snapshot
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://localhost:8000/. Localhost provides the secure context needed for Web Crypto. The snapshot directory is intentionally not committed. This is an integration prototype, not a replacement for either existing reader.

## Acceptance
Check John 1:1, Genesis 1:1 MT and LXX, Daniel 2:4 language transition, Daniel 4 lettered native references, and unavailable books. Check browser console, mobile layout, switching books during loads, and missing/corrupt files. Verify actual OT native book keys and layer shapes against compiled data. No full-corpus or browser results recorded yet.
