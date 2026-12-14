#!/usr/bin/env python3
"""Repackage only the last certified book plus correspondence; retain exact split format."""
import argparse
import os
from pathlib import Path
from prove_publication_delta import decode, filehash, read_index, require, rows, MAX_PART
from split_preview_corpus import encode, write_parts

def copy_identical(source, target, name, field, mirror=None):
    old=source/name
    if not old.is_file() and mirror is not None:
        # Shadow trial only: the exhaustive candidate holds the exact old part.
        old=mirror/name
    sha=name.removeprefix(field+"-").removesuffix(".json.gz")
    require(len(sha)==64 and all(c in "0123456789abcdef" for c in sha),"untrusted part name")
    require(filehash(old)==sha,"sealed predecessor part checksum failed")
    os.link(old,target/name)

def build(prior, chapter, destination, expected_sha, book, mirror=None):
    index,sha=read_index(prior)
    require(sha==expected_sha,"predecessor index not authenticated")
    destination.mkdir(parents=True,exist_ok=True)
    require(not any(destination.iterdir()),"use clean destination")
    prior_parts=index["parts"]["verses"]
    selected=[(p,None) for p in prior_parts if p["book"]==book]
    retained=[p for p in prior_parts if p["book"]!=book]
    require(selected and retained+[p for p,_ in selected]==prior_parts,
            "not a straight append to the current book: run full gate")
    require(chapter["verses"] and chapter["correspondence"],"empty chapter")
    added=[v["id"] for v in chapter["verses"]]
    require(len(set(added))==len(added) and all(x.split("/")[2]==book for x in added),
            "chapter has duplicate IDs or crosses books")
    for p in retained:
        copy_identical(prior.parent,destination,p["file"],"verses",mirror)
    import gzip
    def trusted_rows(parts,field):
        for p,_ in parts:
            name=p["file"]
            path=prior.parent/name
            hex_sha=name.removeprefix(field+"-").removesuffix(".json.gz")
            require(len(hex_sha)==64 and all(c in "0123456789abcdef" for c in hex_sha),
                    "untrusted changed part name")
            require(filehash(path)==hex_sha,"predecessor split payload changed")
            with gzip.open(path,"rb") as f:
                raw=f.read(MAX_PART+1)
            require(len(raw)<=MAX_PART,"oversize predecessor part")
            batch=decode(raw)
            require(isinstance(batch,list) and len(batch)==p["count"],"predecessor part count wrong")
            yield from batch
    from itertools import chain
    v=[dict(p,book=book) for p in write_parts(
        chain(trusted_rows(selected,"verses"),chapter["verses"]),destination,"verses")]
    m=write_parts(chain(trusted_rows([(p,None) for p in index["parts"]["correspondence"]],
        "correspondence"),chapter["correspondence"]),destination,"correspondence")
    nav=[{"id":x["id"],"native_reference":x["native_reference"]} for x in chapter["verses"]]
    index["navigation"].extend(nav)
    index["parts"]={"verses":retained+v,"correspondence":m}
    (destination/"index.json").write_bytes(encode(index)+b"\n")

if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__)
    for name in ("prior","preflight","destination"):
        ap.add_argument(name,type=Path)
    ap.add_argument("--prior-index-sha256",required=True)
    ap.add_argument("--book",required=True)
    ap.add_argument("--trial-unchanged-parts-from",type=Path)
    a=ap.parse_args()
    try:
        build(a.prior,decode(a.preflight.read_bytes()),a.destination,
              a.prior_index_sha256,a.book,a.trial_unchanged_parts_from)
    except (ValueError,KeyError,TypeError,AttributeError,OSError,EOFError) as err:
        ap.exit(2,f"Incremental assembly refused: {err}\n")
