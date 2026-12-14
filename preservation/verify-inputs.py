#!/usr/bin/env python3
"""Authenticate durable input files before staging; no legacy network access."""
import hashlib
import json
from pathlib import Path
root = Path(__file__).resolve().parent
expected = json.loads((root / "input-checksums.json").read_text())
actual = {p.relative_to(root).as_posix() for d in ("reader-baseline", "ot-source-inputs") for p in (root / d).rglob("*") if p.is_file()}
if actual != set(expected):
    raise SystemExit(f"Preserved input inventory mismatch: missing {set(expected)-actual}, extra {actual-set(expected)}")
for name, digest in expected.items():
    with (root / name).open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != digest:
            raise SystemExit(f"Preserved input checksum mismatch: {name}")
print(f"Verified {len(expected)} permanent input files")
