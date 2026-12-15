#!/usr/bin/env python3
"""Verify an explicitly approved public artifact; never publish or modify it."""
import argparse
import hashlib
import json
from pathlib import Path

def verify(root, manifest):
    if manifest.get("schema") != 1 or manifest.get("approved") is not True:
        raise ValueError("Public release manifest is not approved")
    entries = manifest["files"]
    if not isinstance(entries, dict) or not entries:
        raise ValueError("Missing approved file inventory")
    actual = {}
    for path in root.rglob("*"):
        if path.is_symlink():
            raise ValueError(f"Symlink not allowed: {path}")
        if path.is_file():
            name = path.relative_to(root).as_posix()
            if any(p == ".git" for p in Path(name).parts):
                raise ValueError(f"Git metadata not allowed: {name}")
            actual[name] = path
    if set(actual) != set(entries):
        raise ValueError(f"Unapproved files: {sorted(set(actual)-set(entries))}; missing files: {sorted(set(entries)-set(actual))}")
    for name, path in sorted(actual.items()):
        record = entries[name]
        for field in ("component", "source", "rights", "sha256"):
            if not isinstance(record.get(field), str) or not record[field].strip():
                raise ValueError(f"{name}: missing {field}")
        if record.get("status") != "approved":
            raise ValueError(f"{name}: rights not approved")
        h = hashlib.sha256()
        with path.open("rb") as stream:
            for chunk in iter(lambda: stream.read(1024*1024), b""):
                h.update(chunk)
        if h.hexdigest() != record["sha256"] or path.stat().st_size != record.get("size"):
            raise ValueError(f"{name}: approved content differs")
    return len(actual)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("artifact", type=Path)
    parser.add_argument("manifest", type=Path)
    args = parser.parse_args()
    if not args.artifact.is_dir() or args.artifact.is_symlink():
        parser.error("Artifact must be a real directory")
    try:
        count = verify(args.artifact, json.loads(args.manifest.read_text(encoding="utf-8")))
    except (ValueError, KeyError, TypeError, AttributeError, OSError) as exc:
        parser.exit(1, f"Public release blocked: {exc}\n")
    print(f"Approved file inventory matched: {count} files. Separate dependency, permission and deployment checks still required.")

if __name__ == "__main__":
    main()
