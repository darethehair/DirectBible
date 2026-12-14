#!/usr/bin/env python3
"""Fail closed unless an exact, certified split changed only by the reviewed chapter.

The caller authenticates the predecessor index SHA against a successful exhaustive
or incremental release for its exact commit. This tool never blesses a baseline.
"""
import argparse
import gzip
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

MAX_PART = 8 * 1024 * 1024
FIELDS = {"verses": "id", "correspondence": "mapping_id"}

def require(condition, reason):
    if not condition:
        raise ValueError(reason)

def unique(items):
    result = {}
    for key, value in items:
        require(key not in result, f"duplicate JSON key: {key}")
        result[key] = value
    return result

def decode(raw):
    return json.loads(raw, object_pairs_hook=unique)

def canonical(x):
    return json.dumps(x, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()

def digest_bytes(raw):
    return hashlib.sha256(raw).hexdigest()

def filehash(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def read_index(path):
    raw = path.read_bytes()
    data = decode(raw)
    require(set(data)=={"format","parts","metadata","navigation"} and data["format"]==1,
            "unrecognized split index")
    require(set(data["parts"])==set(FIELDS), "unrecognized corpus fields")
    return data, digest_bytes(raw)

def describe(path, book, verify_files):
    index, sha = read_index(path)
    nav = index["navigation"]
    ids = set()
    for entry in nav:
        require(set(entry)=={"id","native_reference"} and isinstance(entry["native_reference"],str),
                "invalid navigation entry")
        r = entry["id"].split("/")
        require(len(r)>=5 and r[0] in {"mt","lxx"}, "invalid verse ID")
        require(entry["id"] not in ids,"duplicate navigation ID")
        ids.add(entry["id"])
    unaffected = []
    affected = []
    layout = []
    offset = 0
    for field, parts in index["parts"].items():
        for part in parts:
            require(type(part["count"]) is int and part["count"]>0, "invalid declared part count")
            require(set(part)==({"count","file","book"} if field=="verses" else {"count","file"}),
                    "unrecognized part descriptor")
            h = re.fullmatch(field+r"-([0-9a-f]{64})\.json\.gz", part["file"])
            require(h is not None, "malformed content-addressed name")
            p=path.parent/part["file"]
            affected_part=field=="correspondence" or part["book"]==book
            if verify_files or affected_part:
                require(filehash(p)==h[1], f"part file digest mismatch: {p.name}")
            if field=="verses":
                n=part["count"]
                rows=nav[offset:offset+n]
                offset+=n
                require(len(rows)==n and all(row["id"].split("/")[2]==part["book"] for row in rows),
                        "navigation/part book or count mismatch")
                if not layout or layout[-1]!=part["book"]:
                    layout.append(part["book"])
                record=(part, rows)
                (affected if affected_part else unaffected).append(record)
    require(offset==len(nav), "navigation has unaccounted records")
    return index,sha,ids,layout,unaffected,affected

def rows(index_path, parts, field):
    for part, nav in parts:
        with gzip.open(index_path.parent/part["file"],"rb") as f:
            raw=f.read(MAX_PART+1)
        require(len(raw)<=MAX_PART, "oversize decompressed part")
        data=decode(raw)
        require(isinstance(data,list) and len(data)==part["count"], "part row count mismatch")
        if field=="verses":
            digest_nav=[{"id":v["id"],"native_reference":v["native_reference"]} for v in data]
            require(digest_nav==nav,"changed verse part differs from navigation")
        yield from data

def ledger(items,field):
    identifier=FIELDS[field]
    return unique((row[identifier], digest_bytes(canonical(row))) for row in items)

def check(old_path, new_path, expected, old_sha, book, output):
    old,sha,old_ids,old_layout,old_reuse,old_parts=describe(old_path,book,False)
    require(sha==old_sha,"predecessor exact index digest mismatch: run full gate")
    new,new_sha,new_ids,new_layout,new_reuse,new_parts=describe(new_path,book,True)
    require(new["metadata"]==old["metadata"],"shared corpus metadata changed: run full gate")
    require(old_reuse==new_reuse,"non-target chapter book part or navigation changed: run full gate")
    require(old_layout==new_layout,"book order changed: run full gate")
    # The projected order of every previously certified native record is invariant.
    old_order=[row["id"] for row in old["navigation"]]
    require(old_order==[row["id"] for row in new["navigation"] if row["id"] in old_ids],
            "prior native record removed or reordered")
    new_book_rows=list(rows(new_path,new_parts,"verses"))
    maps=list(rows(new_path,[(p,None) for p in new["parts"]["correspondence"]],"correspondence"))
    new_dig={"verses":ledger(new_book_rows,"verses"),"correspondence":ledger(maps,"correspondence")}
    old_dig={
        "verses":ledger(rows(old_path,old_parts,"verses"),"verses"),
        "correspondence":ledger(rows(old_path,[(p,None) for p in old["parts"]["correspondence"]],"correspondence"),"correspondence"),
    }
    for field in FIELDS:
        require(all(new_dig[field].get(k)==v for k,v in old_dig[field].items()),
                f"previous {field} record changed: run full gate")
        actual={k:v for k,v in new_dig[field].items() if k not in old_dig[field]}
        require(bool(actual) and actual==ledger(expected[field],field),
                f"{field} delta differs from independently preflighted chapter")
    require(new_ids-old_ids=={r["id"] for r in expected["verses"]},"unexpected publication verse IDs")
    coverage=Counter()
    for m in maps:
        for field in ("mt","lxx"):
            require(all(r.startswith(field+"/") for r in m[field]),"mapping edition mismatch")
            coverage.update(m[field])
    require(coverage==Counter(new_ids),"correspondence must cover each native record once")
    chapter={
        "verses":[r for r in new_book_rows if r["id"] not in old_ids],
        "correspondence":[r for r in maps if r["mapping_id"] not in old_dig["correspondence"]],
    }
    # Run the exact shared per-record checks on these published rows, not just
    # on the preflight input. The structural audit must also consume this output.
    output.write_bytes(canonical(chapter)+b"\n")
    print(f"Bound delta to exact index {new_sha}; reused {len(new_reuse)} unchanged verse parts.")
    print(f"Verified unchanged data and exact delta: {len(chapter['verses'])} verses, {len(chapter['correspondence'])} mappings.")

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ("prior","candidate","preflight","output"):
        p.add_argument(name,type=Path)
    p.add_argument("--prior-index-sha256",required=True)
    p.add_argument("--book",required=True)
    a=p.parse_args()
    try:
        check(a.prior,a.candidate,decode(a.preflight.read_bytes()),a.prior_index_sha256,a.book,a.output)
    except (ValueError,KeyError,TypeError,AttributeError,OSError,EOFError) as err:
        p.exit(2,f"Incremental proof refused: {err}\n")

if __name__=="__main__":
    main()
