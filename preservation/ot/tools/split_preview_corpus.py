#!/usr/bin/env python3
"""Package the unchanged compact full-corpus build into bounded, gzip JSON arrays."""
import argparse
import gzip
import hashlib
import json
from itertools import groupby
from pathlib import Path

FIELDS = ("correspondence", "verses")
PART_LIMIT = 8 * 1024 * 1024


def encode(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")


def file_hash(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def part_bytes(rows):
    return b"[" + b",".join(rows) + b"]"


def write_parts(values, destination, key):
    parts = []
    rows = []
    size = 2

    def flush():
        raw = part_bytes(rows)
        packed = gzip.compress(raw, compresslevel=6, mtime=0)
        sha = hashlib.sha256(packed).hexdigest()
        filename = f"{key}-{sha}.json.gz"
        (destination / filename).write_bytes(packed)
        parts.append(dict(file=filename, count=len(rows)))

    for value in values:
        row = encode(value)
        if len(row) + 2 > PART_LIMIT:
            raise ValueError("An individual corpus record exceeds the part limit")
        if size + len(row) + bool(rows) > PART_LIMIT:
            flush()
            rows.clear()
            size = 2
        size += len(row) + bool(rows)
        rows.append(row)
    if rows:
        flush()
    return parts


def verify(index, destination, source_hash):
    """Reconstruct the byte stream in its original key and record order."""
    digest = hashlib.sha256()
    digest.update(b"{")
    meta = index["metadata"]
    for step, key in enumerate(sorted([*meta, *FIELDS])):
        if step:
            digest.update(b",")
        digest.update(encode(key) + b":")
        if key in meta:
            digest.update(encode(meta[key]))
            continue
        digest.update(b"[")
        for ordinal, part in enumerate(index["parts"][key]):
            source = destination / part["file"]
            if file_hash(source) != source.name.removeprefix(key + "-").removesuffix(".json.gz"):
                raise ValueError(f"Preview part hash mismatch: {source.name}")
            with gzip.open(source, "rb") as stream:
                raw = stream.read(PART_LIMIT + 1)
            if len(raw) > PART_LIMIT or not raw.startswith(b"[") or not raw.endswith(b"]"):
                raise ValueError(f"Expected a bounded JSON array: {source.name}")
            if len(json.loads(raw)) != part["count"]:
                raise ValueError(f"Preview part row count mismatch: {source.name}")
            if ordinal:
                digest.update(b",")
            digest.update(raw[1:-1])
        digest.update(b"]")
    digest.update(b"}\n")
    if digest.hexdigest() != source_hash:
        raise ValueError("Preview reassembly differs from the full compiled corpus")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("corpus", type=Path, help="Compact --chapter-batch build")
    parser.add_argument("destination", type=Path, help="Directory for corpus/index.json and its parts")
    params = parser.parse_args()
    source = params.corpus
    dest = params.destination
    dest.mkdir(parents=True, exist_ok=True)
    if any(dest.iterdir()):
        raise ValueError("Use a clean corpus output directory")
    data = json.loads(source.read_bytes())
    # Keep the original order (including edition order) for exact reassembly.
    # A book may occupy multiple non-adjacent groups; all of its parts share a book key.
    verses = data.pop("verses")
    navigation = [{"id": v["id"], "native_reference": v["native_reference"]} for v in verses]
    verse_parts = []
    for book, group in groupby(verses, key=lambda v: v["id"].split("/")[2]):
        for part in write_parts(group, dest, "verses"):
            verse_parts.append({**part, "book": book})
    del verses
    index = dict(format=1, parts={
        "correspondence": write_parts(data.pop("correspondence"), dest, "correspondence"),
        "verses": verse_parts,
    }, metadata=data, navigation=navigation)
    del data
    verify(index, dest, file_hash(source))
    (dest / "index.json").write_bytes(encode(index) + b"\n")
    print(f"Verified byte-identical corpus split: {sum(len(p) for p in index['parts'].values())} parts")


if __name__ == "__main__":
    main()
