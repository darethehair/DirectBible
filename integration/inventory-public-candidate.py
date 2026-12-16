#!/usr/bin/env python3
"""Inspect a verified staged release; produce an UNAPPROVED rights inventory."""
import argparse
import gzip
import hashlib
import json
import re
from pathlib import Path

INTERNAL = ("nt/baseline/", "nt/data/authoring/", "nt/data/sources/",
            "nt/scripts/", "nt/streaming-lab-src/")
CHAPTER = re.compile(r"nt/data/[^/]+/\d+\.json")
def digest(data):
    return hashlib.sha256(data).hexdigest()

def inventory(root):
    if not root.is_dir() or root.is_symlink():
        raise ValueError("Expected real staged release directory")
    proof = json.loads((root / "nt-compression-provenance.json").read_text())
    expected = proof["chapters"]
    if len(expected) != 260 or any(not CHAPTER.fullmatch(k) for k in expected):
        raise ValueError("Invalid compressed chapter provenance")
    files, excluded = {}, {}
    compressed = set()
    raw_bytes = gzip_bytes = 0
    for p in sorted(root.rglob("*")):
        name = p.relative_to(root).as_posix()
        if p.is_symlink() or ".git" in p.relative_to(root).parts:
            raise ValueError("Unexpected symlink or Git metadata: "+name)
        if not p.is_file():
            continue
        data = p.read_bytes()
        rec = {"size":len(data), "sha256":digest(data)}
        if CHAPTER.fullmatch(name):
            raise ValueError("Uncompressed chapter in release: "+name)
        if name.endswith(".gz") and CHAPTER.fullmatch(name[:-3]):
            raw = gzip.decompress(data)
            if digest(raw) != expected.get(name[:-3]):
                raise ValueError("Chapter provenance mismatch: "+name)
            compressed.add(name[:-3])
            raw_bytes += len(raw)
            gzip_bytes += len(data)
        if name.startswith(INTERNAL):
            excluded[name] = dict(rec, reason="internal candidate; dependency review required")
        else:
            files[name] = dict(rec, component=name.split("/")[0],
                               source="", rights="", status="pending")
    if compressed != set(expected):
        raise ValueError("Missing compressed chapters")
    if raw_bytes != proof["rawBytes"] or gzip_bytes != proof["gzipBytes"]:
        raise ValueError("Compression byte totals disagree")
    return {"schema":1, "approved":False, "files":files, "candidateExclusions":excluded,
            "chapterCompression":{"chapters":len(compressed), "rawBytes":raw_bytes,
                                  "gzipBytes":gzip_bytes},
            "candidateBytes":sum(x["size"] for x in files.values()),
            "excludedBytes":sum(x["size"] for x in excluded.values())}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("release", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    if args.output.resolve().is_relative_to(args.release.resolve()):
        parser.error("Inventory must be outside release tree")
    result = inventory(args.release)
    with args.output.open("x", encoding="utf-8") as f:
        json.dump(result, f, indent=2, sort_keys=True)
        f.write("\n")
    print("UNAPPROVED:",len(result["files"]),"candidate files;",
          len(result["candidateExclusions"]),"candidate exclusions;",
          result["excludedBytes"],"bytes potentially saved")

if __name__ == "__main__":
    main()
