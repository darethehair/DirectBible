#!/usr/bin/env python3
"""Build an approved public artifact in a new directory. Never deploy."""
import argparse
import importlib.util
import json
from pathlib import Path, PurePosixPath
import shutil
import tempfile

spec = importlib.util.spec_from_file_location("public_gate", Path(__file__).with_name("public-release-gate.py"))
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)

def build(source, destination, manifest):
    source = Path(source)
    destination = Path(destination)
    if not source.is_dir() or source.is_symlink():
        raise ValueError("Source must be a real directory")
    if destination.exists() or destination.is_symlink():
        raise ValueError("Destination must not already exist")
    if destination.resolve().is_relative_to(source.resolve()):
        raise ValueError("Destination must be outside source")
    if manifest.get("schema") != 1 or manifest.get("approved") is not True:
        raise ValueError("Manifest is not approved")
    entries = manifest.get("files")
    if not isinstance(entries, dict) or not entries:
        raise ValueError("Missing file inventory")
    if "index.html" not in entries or "credits.html" not in entries:
        raise ValueError("Public entry point and credits page required")
    with tempfile.TemporaryDirectory(prefix=".public-stage-", dir=destination.parent) as tmp:
        stage = Path(tmp) / "artifact"
        stage.mkdir()
        for name in sorted(entries):
            rel = PurePosixPath(name)
            if (not name or rel.is_absolute() or rel.as_posix() != name
                    or "\\" in name or any(p in (".", "..", ".git") for p in rel.parts)):
                raise ValueError(f"Invalid inventory path: {name}")
            original = source
            for part in rel.parts:
                original = original / part
                if original.is_symlink():
                    raise ValueError(f"Symlink forbidden: {name}")
            if not original.is_file():
                raise ValueError(f"Missing source file: {name}")
            target = stage.joinpath(*rel.parts)
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(original, target)
        count = gate.verify(stage, manifest)
        if destination.exists() or destination.is_symlink():
            raise ValueError("Destination appeared during build")
        stage.rename(destination)
    return count

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("source", type=Path)
    p.add_argument("destination", type=Path)
    p.add_argument("manifest", type=Path)
    args = p.parse_args()
    try:
        count = build(args.source, args.destination, json.loads(args.manifest.read_text(encoding="utf-8")))
    except (ValueError, KeyError, TypeError, AttributeError, OSError) as exc:
        p.exit(1, f"Public package blocked: {exc}\n")
    print(f"Staged {count} approved files; no deployment performed.")

if __name__ == "__main__":
    main()
