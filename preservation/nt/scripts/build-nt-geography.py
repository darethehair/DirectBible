#!/usr/bin/env python3
"""Compile pinned OpenBible geography into a compact, offline NT candidate index."""
import argparse
import collections
import json
import math
from pathlib import Path
import re
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
PIN = "7eb18a5ee62f27b9b93bd6689ea272d76dd23b8f"
SOURCE = "https://github.com/openbibleinfo/Bible-Geocoding-Data"
RAW = f"https://raw.githubusercontent.com/openbibleinfo/Bible-Geocoding-Data/{PIN}/data/ancient.jsonl"
BOOKS = "matthew mark luke john acts romans 1corinthians 2corinthians galatians ephesians philippians colossians 1thessalonians 2thessalonians 1timothy 2timothy titus philemon hebrews james 1peter 2peter 1john 2john 3john jude revelation".split()

def source_records(path):
    with path.open(encoding="utf-8") as f:
        for line in f:
            if line.strip():
                yield json.loads(line)

def candidates(record):
    results = []
    for i, ident in enumerate(record.get("identifications", [])):
        for j, res in enumerate(ident.get("resolutions", [])):
            coords = res.get("lonlat")
            if not coords:
                continue
            xy = [float(x) for x in coords.split(",")]
            if len(xy) != 2 or not all(math.isfinite(x) for x in xy) or not (-180 <= xy[0] <= 180 and -90 <= xy[1] <= 90):
                raise ValueError(f"Invalid coordinates for {record['id']}: {coords}")
            label = re.sub(r"<[^>]*>", "", res.get("description") or ident.get("description") or record["friendly_id"])
            modern = res.get("modern_basis_id")
            association = record.get("modern_associations", {}).get(modern, {})
            score = association.get("score")
            results.append(dict(id=f"{i}.{j}", coordinates=xy,
                label=label, coordinateType=res.get("lonlat_type", "unspecified"),
                modernId=modern, score=score, type=res.get("type"),
                geometryId=res.get("geometry_id") or ident.get("geometry_id"),
                preciseGeometryId=res.get("precise_geometry_id"),
                radiusMeters=ident.get("geometry_radius_meters")))
    return sorted(results, key=lambda r: (-(r["score"] if isinstance(r["score"], (int,float)) else -1e9), r["id"]))

def verse_inventory():
    valid = set()
    for book in BOOKS:
        for path in sorted((ROOT / "data" / book).glob("[0-9][0-9].json")):
            chapter = json.loads(path.read_text(encoding="utf-8"))
            for verse in chapter["verses"]:
                valid.add(f"{book}.{chapter['chapter']}.{verse['v']}")
    if len(valid) < 7000:
        raise ValueError("NT inventory unexpectedly incomplete")
    return valid

def compile_index(records, valid):
    places = {}
    links = collections.defaultdict(list)
    unmatched = []
    for record in records:
        refs = {}
        for v in record.get("verses", []):
            sort = str(v["sort"]).zfill(8)
            if not re.fullmatch(r"\d{8}", sort):
                raise ValueError(f"Invalid canonical sort: {sort}")
            book, chapter, verse = int(sort[:2]), int(sort[2:5]), int(sort[5:])
            if not 40 <= book <= 66:
                continue
            key = f"{BOOKS[book-40]}.{chapter}.{verse}"
            if key not in valid:
                unmatched.append(dict(place=record["id"], verse=key, osis=v.get("osis")))
                continue
            refs[key] = dict(alternateVerses=v.get("alternate_verses", {}),
                             alternateRoots=v.get("alternate_roots", {}))
        if not refs:
            continue
        pid = record["id"]
        if pid in places:
            raise ValueError(f"Duplicate place {pid}")
        options = candidates(record)
        places[pid] = dict(name=record["friendly_id"], type=record.get("type"),
            urlSlug=record.get("url_slug"), candidates=options,
            special=sorted({str(r["special"]) for i in record.get("identifications", [])
                            for r in i.get("resolutions", []) if r.get("special")}))
        for key, metadata in refs.items():
            links[key].append(dict(id=pid, **metadata))
    for values in links.values():
        values.sort(key=lambda x: x["id"])
    stats = dict(places=len(places), mappedPlaces=sum(bool(p["candidates"]) for p in places.values()),
        verses=len(links), associations=sum(map(len, links.values())),
        unmatchedReferences=len(unmatched), inventoryVerses=len(valid))
    stats["unmappedPlaces"] = stats["places"] - stats["mappedPlaces"]
    return dict(schema=1, source=SOURCE, revision=PIN, license="CC BY 4.0",
        attribution="OpenBible.info Bible Geocoding Data; OpenStreetMap contributors where applicable (ODbL 1.0).",
        status="source-derived verse candidates; not Greek occurrence-verified",
        places=places, verseLinks=dict(links), unmatched=unmatched, stats=stats)

def self_test():
    a = dict(id="a123456", friendly_id="Test", verses=[dict(sort="43001044"),dict(sort="40001001"),dict(sort="01001001")],
             identifications=[dict(resolutions=[dict(lonlat="35.5,32.8",lonlat_type="point"),
                                                dict(lonlat="35.6,32.9",lonlat_type="representative point"),
                                                dict(special="unknown_place")])])
    b = dict(id="a123457", friendly_id="Unknown", verses=[dict(sort="43001044")], identifications=[])
    d = compile_index([a,b], {"john.1.44"})
    assert d["stats"]["places"] == 2 and d["stats"]["mappedPlaces"] == 1
    assert d["stats"]["unmatchedReferences"] == 1 and d["stats"]["associations"] == 2
    assert len(d["places"]["a123456"]["candidates"]) == 2
    assert d["places"]["a123457"]["candidates"] == []

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=ROOT / ".cache" / "geography" / PIN / "ancient.jsonl")
    parser.add_argument("--output", type=Path, default=ROOT / "geography" / "generated" / "nt-index.json")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    self_test()
    if args.self_test:
        print("Synthetic geography importer fixtures passed")
        return
    if not args.source.exists():
        args.source.parent.mkdir(parents=True, exist_ok=True)
        temp = args.source.with_suffix(".tmp")
        with urllib.request.urlopen(RAW, timeout=90) as response, temp.open("wb") as f:
            while chunk := response.read(1024*1024):
                f.write(chunk)
        temp.replace(args.source)
    index = compile_index(source_records(args.source), verse_inventory())
    assert index["stats"]["places"] > 100
    assert index["stats"]["verses"] > 500
    for key, pid in [("john.1.44","a91b732"),("john.6.17","af2161c")]:
        assert any(link["id"] == pid for link in index["verseLinks"][key]), (key,pid)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    temp = args.output.with_suffix(".tmp")
    temp.write_text(json.dumps(index, ensure_ascii=False, sort_keys=True, separators=(",",":"))+"\n", encoding="utf-8")
    temp.replace(args.output)
    print(json.dumps(index["stats"], indent=2))

if __name__ == "__main__":
    main()
